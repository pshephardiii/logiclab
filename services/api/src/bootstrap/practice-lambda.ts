import awsLambdaFastify from '@fastify/aws-lambda';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ProductExposure } from '@logiclab/contracts/product-exposure';
import { createHttpApp, registerPracticeRoutes } from './http-app';
import { readProductExposureConfig } from '../config/product-exposure';

/** Build only the stateless practice API; full-product dependency factories never run here. */
export function createPracticeLambdaHandler(env: NodeJS.ProcessEnv) {
  const exposure = readProductExposureConfig(env);

  // This entry point must stay restricted even if an operator supplies full-mode configuration.
  if (exposure !== ProductExposure.PracticeOnly)
    throw new Error('Sandbox Lambda requires PRODUCT_EXPOSURE=practice-only.');

  const app = createHttpApp(env.NODE_ENV !== 'test');
  registerPracticeRoutes(app, exposure);

  // The adapter dispatches through Fastify injection, without opening a listening socket.
  return awsLambdaFastify<APIGatewayProxyEventV2>(app, {
    decorateRequest: false,
    serializeLambdaArguments: false,
    parseCommaSeparatedQueryParams: false,
  });
}
