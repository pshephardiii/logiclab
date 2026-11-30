import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { digest, makeReleasePlan, releaseConfig } from './practice-release-plan.mjs';
import { releasePractice } from './release-practice-sandbox.mjs';

function fixture() {
  const contents = new Map(
    [
      ['api', 'zip'],
      ['index.html', '<html>sample</html>'],
      ['favicon.svg', 'icon'],
      ['assets/app-123.js', 'script'],
    ].map(([key, value]) => [key, Buffer.from(value)]),
  );
  const api = {
    productExposure: 'practice-only',
    artifact: `practice-api-${digest(contents.get('api'))}.zip`,
    sha256: digest(contents.get('api')),
    bytes: 3,
  };
  const files = ['index.html', 'favicon.svg', 'assets/app-123.js'].map((file) => ({
    path: file,
    sha256: digest(contents.get(file)),
    bytes: contents.get(file).length,
    contentType: file.endsWith('.js') ? 'text/javascript' : 'text/plain',
    cacheControl: file.startsWith('assets/')
      ? 'public,max-age=31536000,immutable'
      : 'no-cache,no-store,must-revalidate',
  }));
  const web = {
    productExposure: 'practice-only',
    apiBase: '',
    releaseId: digest(JSON.stringify(files)),
    files,
  };
  const plan = makeReleasePlan(api, web, 'a'.repeat(40));
  const config = {
    apiStack: 'sandbox-api',
    siteStack: 'sandbox-site',
    artifactBucket: 'sandbox-artifacts',
  };
  const apiStack = {
    StackStatus: 'UPDATE_COMPLETE',
    Parameters: [
      { ParameterKey: 'ArtifactBucket', ParameterValue: config.artifactBucket },
      { ParameterKey: 'ArtifactKey', ParameterValue: 'practice-api-' + '0'.repeat(64) + '.zip' },
      { ParameterKey: 'ResourcePrefix', ParameterValue: 'sandbox' },
    ],
    Outputs: [
      { OutputKey: 'ApiOrigin', OutputValue: 'https://abc.execute-api.us-east-1.amazonaws.com' },
      { OutputKey: 'FunctionName', OutputValue: 'sandbox-function' },
      { OutputKey: 'ExecutionRoleArn', OutputValue: 'arn:aws:iam::123456789012:role/runtime' },
    ],
  };
  const siteStack = {
    StackStatus: 'CREATE_COMPLETE',
    Parameters: [{ ParameterKey: 'ApiOrigin', ParameterValue: apiStack.Outputs[0].OutputValue }],
    Outputs: [
      { OutputKey: 'FrontendBucket', OutputValue: 'sandbox-site-bucket' },
      { OutputKey: 'CloudFrontUrl', OutputValue: 'https://abc.cloudfront.net' },
    ],
  };
  const current = {
    Runtime: 'nodejs24.x',
    Handler: 'index.handler',
    Role: apiStack.Outputs[2].OutputValue,
    Environment: { Variables: { NODE_ENV: 'production', PRODUCT_EXPOSURE: 'practice-only' } },
    State: 'Active',
    LastUpdateStatus: 'Successful',
    RevisionId: 'revision-1',
    CodeSha256: Buffer.alloc(32).toString('base64'),
  };
  const calls = [];
  const options = {
    plan,
    config,
    report: {},
    readBytes: async (kind, file) => contents.get(kind === 'api' ? 'api' : file),
    smoke: async () => calls.push(['smoke']),
    aws: async (args, bytes) => {
      calls.push(args);
      if (args[0] === 'cloudformation' && args[1] === 'describe-stacks')
        return { Stacks: [args.includes(config.apiStack) ? apiStack : siteStack] };
      if (args[1] === 'get-function-configuration') return structuredClone(current);
      if (args[1] === 'update-function-code')
        current.CodeSha256 = Buffer.from(plan.api.sha256, 'hex').toString('base64');
      if (args[1] === 'head-object')
        return { VersionId: 'previous-index', ChecksumSHA256: current.CodeSha256 };
      if (args[1] === 'put-object')
        return { VersionId: args.includes('index.html') ? 'new-index' : 'object-version' };
      return {};
    },
  };
  return { options, apiStack, siteStack, calls, contents, current };
}

test('publishes verified artifacts, waits for API, then assets/root files and HTML last', async () => {
  const { options, calls } = fixture();
  const report = await releasePractice(options);
  const uploads = calls.filter((call) => call[1] === 'put-object');
  assert.deepEqual(
    uploads.slice(2).map((call) => call[call.indexOf('--key') + 1]),
    ['assets/app-123.js', 'favicon.svg', 'index.html'],
  );
  assert(
    calls.findIndex((call) => call[1] === 'wait') <
      calls.findIndex((call) => call.includes('assets/app-123.js')),
  );
  assert.equal(calls.at(-1)[0], 'smoke');
  const update = calls.find((call) => call[1] === 'update-function-code');
  assert.equal(update[update.indexOf('--revision-id') + 1], 'revision-1');
  assert.equal(update[update.indexOf('--s3-key') + 1], options.plan.api.artifact);
  assert(!calls.some((call) => call[0] === 'cloudformation' && call[1] !== 'describe-stacks'));
  assert(uploads[0].includes('--if-none-match'));
  assert(uploads[1].includes('--if-none-match'));
  assert(!uploads.at(-1).includes('--if-none-match'));
  assert.equal(report.previousIndexVersion, 'previous-index');
  assert.equal(report.indexVersion, 'new-index');
  assert.equal(report.status, 'passed');
});

test('same API artifact skips a redundant code update', async () => {
  const { options, current, calls } = fixture();
  current.CodeSha256 = Buffer.from(options.plan.api.sha256, 'hex').toString('base64');
  await releasePractice(options);
  assert(!calls.some((call) => call[1] === 'update-function-code' || call[1] === 'wait'));
});

for (const kind of ['api', 'web'])
  test(`corrupt ${kind} bytes stop before any write`, async () => {
    const { options, calls } = fixture();
    const read = options.readBytes;
    options.readBytes = async (type, file) =>
      type === kind ? Buffer.from('corrupt') : read(type, file);
    await assert.rejects(releasePractice(options));
    assert(!calls.some((call) => call[1] === 'put-object' || call[1] === 'update-function-code'));
  });

for (const change of [
  'wrong-mode',
  'busy',
  'unexpected-parameter',
  'wrong-bucket',
  'wrong-origin',
  'unsafe-url',
])
  test(`preflight refuses ${change} before writes`, async () => {
    const { options, apiStack, siteStack, calls, current } = fixture();
    if (change === 'wrong-mode') current.Environment.Variables.PRODUCT_EXPOSURE = 'full';
    if (change === 'busy') apiStack.StackStatus = 'UPDATE_IN_PROGRESS';
    if (change === 'unexpected-parameter')
      apiStack.Parameters.push({ ParameterKey: 'Extra', ParameterValue: 'x' });
    if (change === 'wrong-bucket') apiStack.Parameters[0].ParameterValue = 'other-bucket';
    if (change === 'wrong-origin')
      siteStack.Parameters[0].ParameterValue = 'https://other.example.com';
    if (change === 'unsafe-url') siteStack.Outputs[1].OutputValue = 'http://localhost/';
    await assert.rejects(releasePractice(options));
    assert(!calls.some((call) => call[1] === 'put-object' || call[1] === 'update-function-code'));
  });

test('initial absent index is allowed; denied access is not mistaken for absence', async () => {
  for (const message of ['404 NotFound', 'AccessDenied']) {
    const { options, calls } = fixture();
    const aws = options.aws;
    options.aws = async (args, bytes) => {
      if (args[1] === 'head-object' && args.includes('index.html')) throw new Error(message);
      return aws(args, bytes);
    };
    if (message.startsWith('404')) assert.equal((await releasePractice(options)).status, 'passed');
    else {
      await assert.rejects(releasePractice(options));
      assert(!calls.some((call) => call[1] === 'put-object'));
    }
  }
});

test('immutable retry accepts matching checksum/metadata and rejects mismatched objects', async () => {
  for (const matches of [true, false]) {
    const { options } = fixture();
    const aws = options.aws;
    options.aws = async (args, bytes) => {
      if (args[1] === 'put-object' && args.includes(options.plan.api.artifact))
        throw new Error('PreconditionFailed');
      if (args[1] === 'head-object' && args.includes(options.plan.api.artifact))
        return {
          ChecksumSHA256: matches
            ? Buffer.from(options.plan.api.sha256, 'hex').toString('base64')
            : 'wrong',
          ContentType: 'application/zip',
        };
      return aws(args, bytes);
    };
    if (matches) assert.equal((await releasePractice(options)).status, 'passed');
    else await assert.rejects(releasePractice(options));
  }
});

test('failed API update prevents frontend writes and retains rollback key', async () => {
  const { options, calls } = fixture();
  const aws = options.aws;
  options.aws = async (args, bytes) => {
    if (args[1] === 'wait') throw new Error('Stack rollback');
    return aws(args, bytes);
  };
  await assert.rejects(releasePractice(options));
  assert(options.report.previousApiArtifact);
  assert.equal(options.report.apiUpdateAttempted, true);
  assert(!calls.some((call) => call.includes('sandbox-site-bucket') && call[1] === 'put-object'));
});

test('a racing API revision and a mismatched published hash stop frontend publication', async () => {
  for (const failure of ['revision', 'hash']) {
    const { options, calls } = fixture();
    const aws = options.aws;
    let updating = false;
    options.aws = async (args, bytes) => {
      if (args[1] === 'update-function-code') {
        updating = true;
        if (failure === 'revision') throw new Error('PreconditionFailed: changed revision');
      }
      const result = await aws(args, bytes);
      if (updating && failure === 'hash' && args[1] === 'get-function-configuration')
        result.CodeSha256 = Buffer.alloc(32).toString('base64');
      return result;
    };
    await assert.rejects(releasePractice(options));
    assert(!calls.some((call) => call[1] === 'put-object' && call.includes('sandbox-site-bucket')));
    assert.equal(options.report.apiUpdateAttempted, true);
    assert.notEqual(options.report.frontendUpdated, true);
  }
});

test('untracked current API code is refused before uploading a replacement', async () => {
  const { options, calls } = fixture();
  const aws = options.aws;
  options.aws = async (args, bytes) => {
    const result = await aws(args, bytes);
    if (args[1] === 'head-object' && args.includes(options.config.artifactBucket))
      result.ChecksumSHA256 = 'different';
    return result;
  };
  await assert.rejects(releasePractice(options));
  assert(!calls.some((call) => call[1] === 'put-object' || call[1] === 'update-function-code'));
});

test('failed hosted check retains API/HTML publication evidence without claiming rollback', async () => {
  const { options } = fixture();
  options.smoke = async () => {
    throw new Error('Hosted smoke failed');
  };
  await assert.rejects(releasePractice(options));
  assert.equal(options.report.apiUpdated, true);
  assert.equal(options.report.frontendUpdated, true);
  assert.equal(options.report.indexVersion, 'new-index');
  assert.notEqual(options.report.status, 'passed');
});

test('release manifests reject traversal, duplicate paths, missing HTML and wrong exposure', () => {
  const { options } = fixture();
  for (const mutate of [
    (web) => {
      web.productExposure = 'full';
    },
    (web) => {
      web.apiBase = 'https://other.example';
    },
    (web) => {
      web.files[0].path = '../index.html';
    },
    (web) => {
      web.files.push(web.files[0]);
    },
    (web) => {
      web.files = web.files.filter((f) => f.path !== 'index.html');
    },
  ]) {
    const web = structuredClone(options.plan.web);
    mutate(web);
    web.releaseId = digest(JSON.stringify(web.files));
    assert.throws(() => makeReleasePlan(options.plan.api, web, options.plan.commit));
  }
  assert.throws(() => makeReleasePlan(options.plan.api, options.plan.web, 'main; unsafe'));
});

test('GitHub config requires explicit matching account/role and separate stack names', () => {
  const env = {
    SANDBOX_API_STACK: 'sandbox-api',
    SANDBOX_SITE_STACK: 'sandbox-site',
    SANDBOX_ARTIFACT_BUCKET: 'sandbox-artifacts',
    SANDBOX_AWS_ACCOUNT_ID: '123456789012',
    SANDBOX_RELEASE_ROLE_ARN: 'arn:aws:iam::123456789012:role/release',
  };
  assert.equal(releaseConfig(env).accountId, '123456789012');
  assert.throws(() => releaseConfig({ ...env, SANDBOX_AWS_ACCOUNT_ID: '' }));
  assert.throws(() =>
    releaseConfig({ ...env, SANDBOX_RELEASE_ROLE_ARN: 'arn:aws:iam::999999999999:role/release' }),
  );
  assert.throws(() => releaseConfig({ ...env, SANDBOX_SITE_STACK: env.SANDBOX_API_STACK }));
});

test('AWS trust and permissions stay limited to the exact environment and existing application', async () => {
  const template = JSON.parse(
    await readFile(
      new URL('../infra/practice-sandbox/github-release.json', import.meta.url),
      'utf8',
    ),
  );
  const role = template.Resources.ReleaseRole.Properties;
  const trust = role.AssumeRolePolicyDocument.Statement[0];
  assert.equal(trust.Action, 'sts:AssumeRoleWithWebIdentity');
  assert.equal(
    trust.Condition.StringEquals['token.actions.githubusercontent.com:aud'],
    'sts.amazonaws.com',
  );
  assert.deepEqual(trust.Condition.StringEquals['token.actions.githubusercontent.com:sub'], {
    Ref: 'GitHubSubject',
  });
  assert.equal(trust.Condition.StringLike, undefined);
  const statements = role.Policies.flatMap((policy) => policy.PolicyDocument.Statement);
  const actions = statements.flatMap((statement) => [statement.Action].flat());
  for (const prohibited of [
    'iam:PassRole',
    'iam:PutRolePolicy',
    'cloudformation:CreateStack',
    'cloudformation:UpdateStack',
    'lambda:UpdateFunctionConfiguration',
    's3:DeleteObject',
    'cloudfront:UpdateDistribution',
    'route53:ChangeResourceRecordSets',
  ])
    assert(!actions.includes(prohibited));
  assert(!actions.some((action) => action.includes('*')));
  assert(statements.every((statement) => statement.Resource !== '*'));
  const bootstrap = JSON.parse(
    await readFile(new URL('../infra/practice-sandbox/bootstrap.json', import.meta.url), 'utf8'),
  );
  assert.equal(bootstrap.Resources.ArtifactBucket.DeletionPolicy, 'Retain');
  const conditional = bootstrap.Resources.ArtifactPolicy.Properties.PolicyDocument.Statement.find(
    (s) => s.Action === 's3:PutObject',
  );
  assert.equal(conditional.Effect, 'Deny');
  assert.equal(conditional.Condition.StringNotEquals['s3:if-none-match'], '*');
});
