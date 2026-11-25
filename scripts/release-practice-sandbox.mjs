import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, makeReleasePlan, releaseConfig } from './practice-release-plan.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Deploy only code/content to existing reviewed stacks; infrastructure changes stay manual. */
export async function releasePractice({ plan, config, aws, readBytes, smoke, report = {} }) {
  const api = (await aws(['cloudformation', 'describe-stacks', '--stack-name', config.apiStack]))
    .Stacks[0];
  const site = (await aws(['cloudformation', 'describe-stacks', '--stack-name', config.siteStack]))
    .Stacks[0];
  for (const stack of [api, site])
    assert(
      ['CREATE_COMPLETE', 'UPDATE_COMPLETE', 'UPDATE_ROLLBACK_COMPLETE'].includes(
        stack.StackStatus,
      ),
      'Stack is not ready for release.',
    );

  const parameters = Object.fromEntries(
    api.Parameters.map((p) => [p.ParameterKey, p.ParameterValue]),
  );
  assert.deepEqual(Object.keys(parameters).sort(), [
    'ArtifactBucket',
    'ArtifactKey',
    'ResourcePrefix',
  ]);
  assert.equal(parameters.ArtifactBucket, config.artifactBucket);
  const outputs = Object.fromEntries(site.Outputs.map((o) => [o.OutputKey, o.OutputValue]));
  assert.match(outputs.FrontendBucket, /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/);
  assert.match(outputs.CloudFrontUrl, /^https:\/\/[a-z0-9]+\.cloudfront\.net$/);
  const siteParameters = Object.fromEntries(
    site.Parameters.map((p) => [p.ParameterKey, p.ParameterValue]),
  );
  const apiOrigin = api.Outputs.find((o) => o.OutputKey === 'ApiOrigin')?.OutputValue;
  assert.equal(
    siteParameters.ApiOrigin,
    apiOrigin,
    'Website is connected to a different API stack.',
  );
  assert(apiOrigin, 'API origin output is missing.');
  const apiOutputs = Object.fromEntries(api.Outputs.map((o) => [o.OutputKey, o.OutputValue]));
  assert.match(apiOutputs.FunctionName, /^[a-zA-Z0-9_-]{1,64}$/);
  const current = await aws([
    'lambda',
    'get-function-configuration',
    '--function-name',
    apiOutputs.FunctionName,
  ]);
  assert.equal(current.Runtime, 'nodejs24.x');
  assert.equal(current.Handler, 'index.handler');
  assert.equal(current.Environment?.Variables?.PRODUCT_EXPOSURE, 'practice-only');
  assert.equal(current.Environment?.Variables?.NODE_ENV, 'production');
  assert.equal(current.Role, apiOutputs.ExecutionRoleArn);
  assert.equal(current.State, 'Active');
  assert.equal(current.LastUpdateStatus, 'Successful');
  assert.match(current.CodeSha256, /^[A-Za-z0-9+/]{43}=$/);
  assert(current.RevisionId);
  const previousHash = Buffer.from(current.CodeSha256, 'base64').toString('hex');
  report.previousApiArtifact = `practice-api-${previousHash}.zip`;
  const previousObject = await aws([
    's3api',
    'head-object',
    '--bucket',
    config.artifactBucket,
    '--key',
    report.previousApiArtifact,
    '--checksum-mode',
    'ENABLED',
  ]);
  assert.equal(
    previousObject.ChecksumSHA256,
    current.CodeSha256,
    'Current API code must have a retained, matching release artifact.',
  );
  report.cloudFrontUrl = outputs.CloudFrontUrl;
  try {
    report.previousIndexVersion = (
      await aws(['s3api', 'head-object', '--bucket', outputs.FrontendBucket, '--key', 'index.html'])
    ).VersionId;
  } catch (error) {
    if (!/404|NotFound|NoSuchKey/.test(String(error.message))) throw error;
  }

  // Validate every byte before the first write, including files uploaded later in the release.
  const zip = await readBytes('api', plan.api.artifact);
  assert.equal(digest(zip), plan.api.sha256);
  const contents = new Map();
  for (const file of plan.files) {
    const bytes = await readBytes('web', file.path);
    assert.equal(digest(bytes), file.sha256);
    assert.equal(bytes.length, file.bytes);
    contents.set(file.path, bytes);
  }

  const put = async (bucket, key, bytes, headers = {}, immutable = false) => {
    const checksum = Buffer.from(digest(bytes), 'hex').toString('base64');
    try {
      return await aws(
        [
          's3api',
          'put-object',
          '--bucket',
          bucket,
          '--key',
          key,
          '--checksum-algorithm',
          'SHA256',
          '--checksum-sha256',
          checksum,
          ...(immutable ? ['--if-none-match', '*'] : []),
          ...Object.entries(headers).flatMap(([name, value]) => [name, value]),
        ],
        bytes,
      );
    } catch (error) {
      if (!immutable || !String(error.message).includes('PreconditionFailed')) throw error;
      const existing = await aws([
        's3api',
        'head-object',
        '--bucket',
        bucket,
        '--key',
        key,
        '--checksum-mode',
        'ENABLED',
      ]);
      assert.equal(
        existing.ChecksumSHA256,
        checksum,
        'Existing release object has different bytes.',
      );
      if (headers['--content-type']) assert.equal(existing.ContentType, headers['--content-type']);
      if (headers['--cache-control'])
        assert.equal(existing.CacheControl, headers['--cache-control']);
      return existing;
    }
  };

  await put(
    config.artifactBucket,
    plan.api.artifact,
    zip,
    { '--content-type': 'application/zip' },
    true,
  );
  const record = Buffer.from(
    JSON.stringify({ commit: plan.commit, api: plan.api, web: plan.web }, null, 2) + '\n',
  );
  await put(
    config.artifactBucket,
    plan.manifestKey,
    record,
    { '--content-type': 'application/json' },
    true,
  );
  report.releaseManifest = plan.manifestKey;

  if (previousHash !== plan.api.sha256) {
    report.apiUpdateAttempted = true;
    await aws([
      'lambda',
      'update-function-code',
      '--function-name',
      apiOutputs.FunctionName,
      '--s3-bucket',
      config.artifactBucket,
      '--s3-key',
      plan.api.artifact,
      '--revision-id',
      current.RevisionId,
    ]);
    await aws(['lambda', 'wait', 'function-updated', '--function-name', apiOutputs.FunctionName]);
    const updated = await aws([
      'lambda',
      'get-function-configuration',
      '--function-name',
      apiOutputs.FunctionName,
    ]);
    assert.equal(updated.CodeSha256, Buffer.from(plan.api.sha256, 'hex').toString('base64'));
  }
  report.apiUpdated = true;

  // Preserve old hashed assets for open tabs and rollback. Publish HTML only after its assets/API.
  report.frontendPublicationAttempted = true;
  for (const file of plan.files) {
    if (file.path === 'index.html') report.indexPublicationAttempted = true;
    const result = await put(
      outputs.FrontendBucket,
      file.path,
      contents.get(file.path),
      {
        '--content-type': file.contentType,
        '--cache-control': file.cacheControl,
      },
      file.path.startsWith('assets/'),
    );
    if (file.path === 'index.html') report.indexVersion = result.VersionId;
  }
  report.frontendUpdated = true;
  await smoke(outputs.CloudFrontUrl, plan);
  report.status = 'passed';
  return report;
}

async function hostedSmoke(origin, plan) {
  const metadata = await fetch(origin + '/api/product-exposure', {
    signal: AbortSignal.timeout(15000),
  });
  assert(metadata.ok, 'Hosted exposure check failed.');
  assert.deepEqual(await metadata.json(), { productExposure: 'practice-only' });
  const index = await fetch(origin + '/', { signal: AbortSignal.timeout(15000) });
  assert(index.ok, 'Hosted HTML check failed.');
  assert.equal(
    digest(Buffer.from(await index.arrayBuffer())),
    plan.files.find((f) => f.path === 'index.html').sha256,
    'Hosted HTML is not the selected release.',
  );
  const exercise = await fetch(origin + '/api/truth-tables/exercise', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ formula: 'P' }),
    signal: AbortSignal.timeout(15000),
  });
  assert(exercise.ok, 'Hosted table generation failed.');
  assert.equal(
    (await fetch(origin + '/api/assignments', { signal: AbortSignal.timeout(15000) })).status,
    404,
    'Private API path unexpectedly available.',
  );
}

async function main() {
  const api = JSON.parse(
    await readFile(path.join(root, 'dist/practice-api/manifest.json'), 'utf8'),
  );
  const web = JSON.parse(
    await readFile(path.join(root, 'dist/practice-web/manifest.json'), 'utf8'),
  );
  const commit =
    process.env.GITHUB_SHA ??
    execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const plan = makeReleasePlan(api, web, commit);
  // Fail before requesting OIDC credentials if required GitHub variables are inconsistent.
  const config = process.env.GITHUB_ACTIONS === 'true' ? releaseConfig(process.env) : null;
  if (!process.argv.includes('--apply')) {
    console.log(
      JSON.stringify(
        {
          preview: true,
          commit,
          apiArtifact: api.artifact,
          webRelease: web.releaseId,
          uploadCount: plan.files.length,
          manifestKey: plan.manifestKey,
        },
        null,
        2,
      ),
    );
    return;
  }

  assert.equal(
    process.env.GITHUB_ACTIONS,
    'true',
    'Apply is reserved for the reviewed GitHub workflow.',
  );
  assert.equal(process.env.GITHUB_REF, 'refs/heads/deployment');
  assert(config);
  const temporary = path.join(root, 'dist/practice-release-body');
  const aws = async (args, bytes) => {
    if (bytes !== undefined) await writeFile(temporary, bytes);
    const result = execFileSync(
      'aws',
      [
        ...args,
        ...(bytes !== undefined ? ['--body', temporary] : []),
        '--region',
        'us-east-1',
        '--output',
        'json',
        '--no-cli-pager',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    return result.trim() ? JSON.parse(result) : {};
  };
  const report = {
    commit,
    apiArtifact: api.artifact,
    webRelease: web.releaseId,
    status: 'started',
  };
  try {
    await releasePractice({
      plan,
      config,
      aws,
      report,
      smoke: hostedSmoke,
      readBytes: (kind, file) =>
        readFile(
          path.join(root, kind === 'api' ? 'dist/practice-api' : 'dist/practice-web/site', file),
        ),
    });
  } catch (error) {
    report.status = 'failed';
    throw error;
  } finally {
    const summary =
      '\n### Practice sandbox release\n\n```json\n' + JSON.stringify(report, null, 2) + '\n```\n';
    console.log(summary);
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
