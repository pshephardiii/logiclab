import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist/practice-api');
const manifest = JSON.parse(await readFile(path.join(output, 'manifest.json'), 'utf8'));
const archive = path.join(output, manifest.artifact);

test('release archive has its advertised digest and only the standalone handler', async () => {
  const bytes = await readFile(archive);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.sha256);
  assert.equal(bytes.length, manifest.bytes);
  assert.equal(manifest.artifact, `practice-api-${manifest.sha256}.zip`);
  assert.equal(execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim(), 'index.js');
});

test('unpacked production artifact serves practice outside the repo without node_modules', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'logiclab-practice-artifact-'));

  try {
    execFileSync('unzip', ['-q', archive, '-d', directory]);
    assert.deepEqual(await readdir(directory), ['index.js']);
    const smoke = spawnSync(process.execPath, ['--input-type=commonjs'], {
      cwd: directory,
      encoding: 'utf8',
      timeout: 15000,
      env: {
        NODE_ENV: 'production',
        PRODUCT_EXPOSURE: 'practice-only',
        DATABASE_URL: 'not-a-database-url',
        AUTH_ENABLED: 'true',
        DEMO_ENABLED: 'true',
      },
      input: `
        const assert = require('node:assert/strict');
        const {handler} = require('./index.js');
        const context = {awsRequestId:'packaged-smoke'};
        const event = (path, body) => ({
          version:'2.0', rawPath:path, rawQueryString:'',
          headers:{host:'sandbox.example.com','content-type':'application/json',authorization:'Bearer private-test-token'},
          cookies:['session=private-test-cookie'],
          requestContext:{http:{method:body===undefined?'GET':'POST',path,sourceIp:'192.0.2.1'},stage:'$default'},
          ...(body===undefined?{}:{body:JSON.stringify(body)}), isBase64Encoded:false
        });
        (async()=>{
          const metadata=await handler(event('/api/product-exposure'),context);
          assert.equal(metadata.statusCode,200);
          assert.deepEqual(JSON.parse(metadata.body),{productExposure:'practice-only'});
          assert.equal(metadata.headers['cache-control'],'no-store');
          assert.equal((await handler(event('/api/health'),context)).statusCode,200);
          const formula='(P & Q) -> P';
          const exercise=await handler(event('/api/truth-tables/exercise',{formula}),context);
          assert.equal(exercise.statusCode,200);
          const solution=await handler(event('/api/truth-tables/solution',{formula}),context);
          assert.equal(solution.statusCode,200);
          const solved=JSON.parse(solution.body);
          assert.deepEqual(JSON.parse(exercise.body).columns,solved.columns);
          const answers=solved.rows.flatMap(row=>solved.columns.filter(c=>c.kind==='answer').map(c=>({rowId:row.id,columnId:c.id,value:row.values[c.id]})));
          const checked=await handler(event('/api/truth-tables/check',{formula,answers}),context);
          assert.equal(checked.statusCode,200);
          assert.equal(JSON.parse(checked.body).summary.correct,8);
          assert.equal((await handler(event('/api/truth-tables/exercise',{formula:'P &'}),context)).statusCode,400);
          const malformed=event('/api/truth-tables/exercise',{});malformed.body='{';
          assert.equal((await handler(malformed,context)).statusCode,400);
          for(const path of ['/api/auth/me','/api/demo','/api/classes','/api/problems','/api/assignments','/api/billing']){
            const denied=await handler(event(path),context);
            assert.equal(denied.statusCode,404);
            assert.equal(denied.cookies,undefined);
          }
          console.log('PACKAGED_SMOKE_PASSED');
        })().catch(error=>{console.error(error);process.exitCode=1;});
      `,
    });
    assert.ifError(smoke.error);
    assert.equal(smoke.status, 0, smoke.stderr || smoke.stdout);
    assert.match(smoke.stdout, /PACKAGED_SMOKE_PASSED/);
    assert.doesNotMatch(smoke.stdout + smoke.stderr, /private-test-token|private-test-cookie/);

    // Each cold process must refuse a missing or wider exposure configuration.
    for (const productExposure of [undefined, 'full', 'invalid-private-value']) {
      const refused = spawnSync(
        process.execPath,
        ['--input-type=commonjs', '-e', "require('./index.js').handler({}, {})"],
        {
          cwd: directory,
          encoding: 'utf8',
          timeout: 5000,
          env: {
            NODE_ENV: 'production',
            ...(productExposure ? { PRODUCT_EXPOSURE: productExposure } : {}),
          },
        },
      );
      assert.ifError(refused.error);
      assert.notEqual(refused.status, 0);
      assert.doesNotMatch(refused.stderr, /invalid-private-value/);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('infrastructure keeps exposure fixed, permissions scoped and idle resources bounded', async () => {
  const template = JSON.parse(
    await readFile(path.join(root, 'infra/practice-sandbox/api.json'), 'utf8'),
  );
  const resources = template.Resources;
  const lambda = resources.PracticeFunction.Properties;
  assert.equal(lambda.Environment.Variables.PRODUCT_EXPOSURE, manifest.productExposure);
  assert.equal(lambda.Runtime, manifest.runtime);
  assert.equal(lambda.Handler, manifest.handler);
  assert.equal(lambda.ReservedConcurrentExecutions, 2);
  assert.equal(lambda.Timeout, 10);
  assert.equal(lambda.VpcConfig, undefined);
  assert.equal(lambda.ProvisionedConcurrencyConfig, undefined);
  assert.equal(resources.FunctionLogs.Properties.RetentionInDays, 7);
  assert.equal(resources.ApiLogs.Properties.RetentionInDays, 7);
  assert.equal(resources.LambdaIntegration.Properties.PayloadFormatVersion, '2.0');
  assert.equal(resources.PracticeRoute.Properties.RouteKey, 'ANY /api/{proxy+}');
  assert.deepEqual(resources.DefaultStage.Properties.DefaultRouteSettings, {
    ThrottlingBurstLimit: 5,
    ThrottlingRateLimit: 2,
  });
  const permission = resources.ApiInvokePermission.Properties;
  assert.equal(permission.Principal, 'apigateway.amazonaws.com');
  assert.deepEqual(permission.SourceAccount, { Ref: 'AWS::AccountId' });
  assert.match(permission.SourceArn['Fn::Sub'], /\$\{PracticeApi\}\/\*\/\*\/api\/\*$/);
  const statements = resources.ExecutionRole.Properties.Policies.flatMap(
    (p) => p.PolicyDocument.Statement,
  );
  assert.deepEqual(
    statements.flatMap((s) => s.Action),
    ['logs:CreateLogStream', 'logs:PutLogEvents'],
  );
  assert.deepEqual(statements[0].Resource, { 'Fn::GetAtt': ['FunctionLogs', 'Arn'] });
  assert(
    !Object.values(resources).some((r) => /^AWS::(?:RDS|EC2|Cognito|CloudFront)::/.test(r.Type)),
  );
  assert(
    new RegExp(`^(?:${template.Parameters.ArtifactKey.AllowedPattern})$`).test(manifest.artifact),
  );
});
