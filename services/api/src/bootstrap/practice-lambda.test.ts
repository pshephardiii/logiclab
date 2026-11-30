import type { APIGatewayProxyEventV2, Context } from 'aws-lambda';
import {
  truthTableCheckResponseSchema,
  truthTableExerciseResponseSchema,
  truthTableSolutionResponseSchema,
} from '@logiclab/contracts';
import { createPracticeLambdaHandler } from './practice-lambda';
import { handler as lambdaHandler } from '../lambda';

const context: Context = {
  callbackWaitsForEmptyEventLoop: true,
  functionName: 'logiclab-practice-test',
  functionVersion: '$LATEST',
  invokedFunctionArn: 'arn:aws:lambda:us-east-1:000000000000:function:logiclab-practice-test',
  memoryLimitInMB: '256',
  awsRequestId: 'test-request',
  logGroupName: 'test',
  logStreamName: 'test',
  getRemainingTimeInMillis: () => 10000,
  done: () => {},
  fail: () => {},
  succeed: () => {},
};

function event(path: string, payload?: unknown): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: '$default',
    rawPath: path,
    rawQueryString: '',
    headers: { host: 'sandbox.example.com', 'content-type': 'application/json' },
    requestContext: {
      accountId: '000000000000',
      apiId: 'test',
      domainName: 'sandbox.example.com',
      domainPrefix: 'sandbox',
      http: {
        method: payload === undefined ? 'GET' : 'POST',
        path,
        protocol: 'HTTP/1.1',
        sourceIp: '192.0.2.1',
        userAgent: 'lambda-test',
      },
      requestId: 'test',
      routeKey: '$default',
      stage: '$default',
      time: '25/Nov/2026:00:00:00 +0000',
      timeEpoch: 1795564800000,
    },
    ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    isBase64Encoded: false,
  };
}

const createHandler = () =>
  createPracticeLambdaHandler({ NODE_ENV: 'test', PRODUCT_EXPOSURE: 'practice-only' });

test('exported entry refuses a bad cold start and then serves successive warm requests', async () => {
  const previous = process.env;
  process.env = { NODE_ENV: 'test' };

  try {
    expect(() => lambdaHandler(event('/api/health'), context)).toThrow(
      'Sandbox Lambda requires PRODUCT_EXPOSURE=practice-only.',
    );
    process.env.PRODUCT_EXPOSURE = 'practice-only';
    expect((await lambdaHandler(event('/api/health'), context)).statusCode).toBe(200);
    const response = await lambdaHandler(event('/api/product-exposure'), context);
    expect(JSON.parse(response.body)).toEqual({ productExposure: 'practice-only' });
  } finally {
    process.env = previous;
  }
});

test.each([
  {},
  { NODE_ENV: 'production' },
  { PRODUCT_EXPOSURE: 'full' },
  { NODE_ENV: 'production', PRODUCT_EXPOSURE: 'full' },
  { PRODUCT_EXPOSURE: 'invalid-secret-value' },
  { NODE_ENV: 'invalid-secret-value', PRODUCT_EXPOSURE: 'practice-only' },
])('refuses missing, full or invalid sandbox exposure without echoing values: %j', (env) => {
  expect(() => createPracticeLambdaHandler(env)).toThrow();
  try {
    createPracticeLambdaHandler(env);
  } catch (error) {
    expect((error as Error).message).not.toContain('invalid-secret-value');
  }
});

test('serves health and strict uncached exposure metadata across warm invocations', async () => {
  const handler = createHandler();
  const metadata = await handler(event('/api/product-exposure'), context);
  expect(metadata.statusCode).toBe(200);
  expect(JSON.parse(metadata.body)).toEqual({ productExposure: 'practice-only' });
  expect(metadata.headers['cache-control']).toBe('no-store');
  expect((await handler(event('/api/health'), context)).statusCode).toBe(200);
});

test('preserves real table generation, solution and checking through HTTP API v2 events', async () => {
  const handler = createHandler();
  const formula = '(P & Q) -> P';
  const exercise = await handler(event('/api/truth-tables/exercise', { formula }), context);
  expect(exercise.statusCode).toBe(200);
  const table = truthTableExerciseResponseSchema.parse(JSON.parse(exercise.body));
  const solution = await handler(event('/api/truth-tables/solution', { formula }), context);
  expect(solution.statusCode).toBe(200);
  const solved = truthTableSolutionResponseSchema.parse(JSON.parse(solution.body));
  expect(solved.columns).toEqual(table.columns);
  const answers = solved.rows.flatMap((row) =>
    solved.columns
      .filter((column) => column.kind === 'answer')
      .map((column) => ({ rowId: row.id, columnId: column.id, value: row.values[column.id] })),
  );

  const checked = await handler(event('/api/truth-tables/check', { formula, answers }), context);
  expect(checked.statusCode).toBe(200);
  expect(truthTableCheckResponseSchema.parse(JSON.parse(checked.body)).summary).toEqual({
    correct: 8,
    incorrect: 0,
    unanswered: 0,
    total: 8,
  });
});

test('decodes base64 bodies and retains actionable formula and malformed JSON errors', async () => {
  const handler = createHandler();
  const encoded = event('/api/truth-tables/exercise', { formula: 'P' });
  encoded.body = Buffer.from(encoded.body!).toString('base64');
  encoded.isBase64Encoded = true;
  expect((await handler(encoded, context)).statusCode).toBe(200);

  const invalid = await handler(event('/api/truth-tables/exercise', { formula: 'P &' }), context);
  expect(invalid.statusCode).toBe(400);
  expect(JSON.parse(invalid.body).error.code).toBeDefined();
  const malformed = event('/api/truth-tables/exercise', {});
  malformed.body = '{';
  const response = await handler(malformed, context);
  expect(response.statusCode).toBe(400);
  expect(JSON.parse(response.body).error.code).toBe('INVALID_REQUEST');
});

test.each([
  '/api/auth/me',
  '/api/demo',
  '/api/classes',
  '/api/problems',
  '/api/assignments',
  '/api/billing',
])('private path %s stays unavailable with supplied credentials', async (path) => {
  const request = event(path);
  request.headers.authorization = 'Bearer fake';
  request.cookies = ['session=fake'];
  const response = await createHandler()(request, context);
  expect(response.statusCode).toBe(404);
  expect(response.cookies).toBeUndefined();
  expect(response.headers['set-cookie']).toBeUndefined();
});
