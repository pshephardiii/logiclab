import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist/practice-web');
const manifest = JSON.parse(await readFile(path.join(output, 'manifest.json'), 'utf8'));
const template = JSON.parse(
  await readFile(path.join(root, 'infra/practice-sandbox/site.json'), 'utf8'),
);
const resources = template.Resources;
const distribution = resources.Distribution.Properties.DistributionConfig;
const [separator, lines] = resources.SpaRequest.Properties.FunctionCode['Fn::Join'];
const rewrite = vm.runInNewContext(lines.join(separator) + '; handler');

test('site manifest identifies unchanged upload bytes and safe cache/content metadata', async () => {
  assert.equal(manifest.productExposure, 'practice-only');
  assert.equal(manifest.apiBase, '');
  assert.equal(
    manifest.releaseId,
    createHash('sha256').update(JSON.stringify(manifest.files)).digest('hex'),
  );
  assert(manifest.files.some((file) => file.path === 'index.html'));
  const html = await readFile(path.join(output, 'site/index.html'), 'utf8');
  const favicon = html.match(/rel="icon"[^>]+href="([^"]+)"/);
  assert(
    favicon,
    'The site should reference an available favicon rather than requesting favicon.ico.',
  );
  assert(manifest.files.some((file) => '/' + file.path === favicon[1]));
  for (const file of manifest.files) {
    assert(!path.isAbsolute(file.path));
    assert(!file.path.split('/').includes('..'));
    assert(!/(?:^|\/)\.env|\.(?:map|pem|key|p12)$/.test(file.path));
    const bytes = await readFile(path.join(output, 'site', file.path));
    assert.equal(file.sha256, createHash('sha256').update(bytes).digest('hex'));
    assert.equal(file.bytes, bytes.length);
    if (file.path.endsWith('.js')) {
      assert.match(file.contentType, /^text\/javascript/);
      assert(!bytes.toString().includes('must-not-be-used.example'));
    }
    if (file.path.startsWith('assets/'))
      assert.equal(file.cacheControl, 'public,max-age=31536000,immutable');
    else assert.equal(file.cacheControl, 'no-cache,no-store,must-revalidate');
  }
});

test('the actual edge function rewrites UI deep links but preserves methods, queries and asset/API errors', () => {
  for (const method of ['GET', 'HEAD']) {
    for (const uri of [
      '/',
      '/practice/proofs',
      '/practice/truth-trees',
      '/account',
      '/demo/classes',
    ]) {
      const request = { method, uri, querystring: { sample: { value: 'yes' } }, headers: {} };
      const response = rewrite({ request });
      assert.equal(response, request);
      assert.equal(response.uri, '/index.html');
      assert.equal(response.querystring.sample.value, 'yes');
    }
    for (const uri of [
      '/api',
      '/api/health',
      '/api/unknown',
      '/assets/missing.js',
      '/assets/no-extension',
      '/favicon.svg',
      '/index.html',
    ]) {
      assert.equal(rewrite({ request: { method, uri } }).uri, uri);
    }
  }
  for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS'])
    assert.equal(rewrite({ request: { method, uri: '/practice/proofs' } }).uri, '/practice/proofs');
});

test('CDN policies prevent HTML substitution or caching of API responses', () => {
  assert.equal(distribution.CustomErrorResponses, undefined);
  assert.equal(distribution.DefaultCacheBehavior.TargetOriginId, 'Site');
  assert.equal(
    distribution.DefaultCacheBehavior.CachePolicyId,
    '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
  );
  const api = distribution.CacheBehaviors.filter((behavior) => behavior.TargetOriginId === 'Api');
  assert.deepEqual(api.map((behavior) => behavior.PathPattern).sort(), ['/api', '/api/*']);
  for (const behavior of api) {
    assert.equal(behavior.CachePolicyId, '4135ea2d-6df8-44a3-9df3-4b5a84be39ad');
    assert.equal(behavior.OriginRequestPolicyId, 'b689b0a8-53d0-40ab-baf2-68738e2966ac');
    assert.equal(behavior.FunctionAssociations, undefined);
    assert(behavior.AllowedMethods.includes('POST'));
    assert.equal(behavior.ViewerProtocolPolicy, 'https-only');
  }
  const apiOrigin = distribution.Origins.find((origin) => origin.Id === 'Api');
  assert.equal(apiOrigin.CustomOriginConfig.OriginProtocolPolicy, 'https-only');
  assert.equal(apiOrigin.OriginPath, undefined);
});

test('frontend storage is private and readable only through its signed distribution', () => {
  const bucket = resources.FrontendBucket.Properties;
  assert(Object.values(bucket.PublicAccessBlockConfiguration).every((value) => value === true));
  assert.equal(bucket.WebsiteConfiguration, undefined);
  assert.equal(bucket.OwnershipControls.Rules[0].ObjectOwnership, 'BucketOwnerEnforced');
  assert.equal(bucket.VersioningConfiguration.Status, 'Enabled');
  assert.equal(resources.FrontendBucket.DeletionPolicy, 'Retain');
  const oac = resources.OriginAccess.Properties.OriginAccessControlConfig;
  assert.equal(oac.SigningBehavior, 'always');
  assert.equal(oac.SigningProtocol, 'sigv4');
  const statements = resources.FrontendPolicy.Properties.PolicyDocument.Statement;
  const allow = statements.find((statement) => statement.Effect === 'Allow');
  assert.deepEqual(allow.Principal, { Service: 'cloudfront.amazonaws.com' });
  assert.equal(allow.Action, 's3:GetObject');
  assert.match(
    allow.Condition.StringEquals['AWS:SourceArn']['Fn::Sub'],
    /distribution\/\$\{Distribution\}$/,
  );
  assert(
    statements.some(
      (statement) =>
        statement.Effect === 'Deny' && statement.Condition.Bool['aws:SecureTransport'] === 'false',
    ),
  );
});

// Evaluate only the condition operators used by this template's optional-domain rule.
function evaluate(expression, parameters) {
  if (typeof expression !== 'object') return expression;
  if ('Ref' in expression) return parameters[expression.Ref];
  const [operator, operands] = Object.entries(expression)[0];
  const values = operands.map((operand) => evaluate(operand, parameters));
  if (operator === 'Fn::Equals') return values[0] === values[1];
  if (operator === 'Fn::Not') return !values[0];
  if (operator === 'Fn::And') return values.every(Boolean);
  if (operator === 'Fn::Or') return values.some(Boolean);
  throw new Error(`Unexpected condition: ${operator}`);
}

test('custom domain/certificate must be paired; the default needs neither DNS nor ACM', () => {
  const rule = template.Rules.DomainAndCertificateTogether.Assertions[0].Assert;
  const certificate =
    'arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012';
  for (const [domain, arn, valid] of [
    ['', '', true],
    ['logiclab.example.com', '', false],
    ['', certificate, false],
    ['logiclab.example.com', certificate, true],
  ]) {
    const parameters = { CustomDomainName: domain, CertificateArn: arn };
    assert.equal(evaluate(rule, parameters), valid);
    assert.equal(evaluate(template.Conditions.HasCustomDomain, parameters), Boolean(domain && arn));
  }
  const certificatePattern = new RegExp(template.Parameters.CertificateArn.AllowedPattern);
  assert(certificatePattern.test(certificate));
  assert(!certificatePattern.test(certificate.replace('us-east-1', 'us-west-2')));
  const viewer = distribution.ViewerCertificate['Fn::If'];
  assert.deepEqual(viewer[2], { CloudFrontDefaultCertificate: true });
  assert.equal(viewer[1].SslSupportMethod, 'sni-only');
  assert.equal(viewer[1].MinimumProtocolVersion, 'TLSv1.2_2021');
  assert(
    !Object.values(resources).some((resource) =>
      /Route53|CertificateManager|WAF|PricingPlanManager/.test(resource.Type),
    ),
  );
});
