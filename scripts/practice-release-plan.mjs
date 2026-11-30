import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** Validate the build manifests before deriving upload paths or changing any hosted state. */
export function makeReleasePlan(api, web, commit) {
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.equal(api.productExposure, 'practice-only');
  assert.equal(web.productExposure, 'practice-only');
  assert.equal(web.apiBase, '');
  assert.match(api.sha256, /^[a-f0-9]{64}$/);
  assert.equal(api.artifact, `practice-api-${api.sha256}.zip`);
  assert.equal(web.releaseId, digest(JSON.stringify(web.files)));
  const paths = new Set();

  for (const file of web.files) {
    assert.match(file.path, /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/);
    assert(!file.path.split('/').some((part) => part === '..' || part === '.' || !part));
    assert(!paths.has(file.path), 'Duplicate upload path.');
    paths.add(file.path);
    assert.match(file.sha256, /^[a-f0-9]{64}$/);
    assert(Number.isSafeInteger(file.bytes) && file.bytes >= 0);
    assert.equal(
      file.cacheControl,
      file.path.startsWith('assets/')
        ? 'public,max-age=31536000,immutable'
        : 'no-cache,no-store,must-revalidate',
    );
    assert.equal(typeof file.contentType, 'string');
    assert(!/[\r\n]/.test(file.contentType));
  }

  assert(paths.has('index.html'));
  const files = [...web.files].sort((a, b) => {
    const priority = (file) =>
      file.path === 'index.html' ? 2 : file.path.startsWith('assets/') ? 0 : 1;
    return priority(a) - priority(b) || a.path.localeCompare(b.path);
  });
  return {
    commit,
    api,
    web,
    files,
    manifestKey: `releases/${commit}/${api.sha256}/${web.releaseId}.json`,
  };
}

export function releaseConfig(env) {
  const config = {
    apiStack: env.SANDBOX_API_STACK,
    siteStack: env.SANDBOX_SITE_STACK,
    artifactBucket: env.SANDBOX_ARTIFACT_BUCKET,
    accountId: env.SANDBOX_AWS_ACCOUNT_ID,
    roleArn: env.SANDBOX_RELEASE_ROLE_ARN,
  };
  for (const name of [config.apiStack, config.siteStack])
    assert.match(name ?? '', /^[a-zA-Z][a-zA-Z0-9-]{0,127}$/);
  assert.match(config.artifactBucket ?? '', /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/);
  assert.notEqual(config.apiStack, config.siteStack);
  assert.match(config.accountId ?? '', /^[0-9]{12}$/);
  assert.match(
    config.roleArn ?? '',
    new RegExp(`^arn:aws:iam::${config.accountId}:role/[a-zA-Z0-9+=,.@_/-]+$`),
  );
  return config;
}
