import Fastify, { type FastifyInstance } from 'fastify';
import type { ProductExposure } from '@logiclab/contracts/product-exposure';
import { healthRoute } from '../routes/health/route';
import { truthTableRoutes } from '../routes/truthTable';
import { productExposureRoute } from '../routes/productExposure/route';

/** Shared HTTP/logging setup, without importing account or persistence workflows. */
export function createHttpApp(logger = false) {
  return Fastify({
    logger: logger
      ? {
          redact: [
            'req.headers.cookie',
            'req.headers.authorization',
            'req.headers["x-logiclab-signature"]',
            'req.body',
            'res.headers["set-cookie"]',
          ],
        }
      : false,
  });
}

/** Public routes are shared by full local startup and the restricted Lambda entry. */
export function registerPracticeRoutes(app: FastifyInstance, productExposure: ProductExposure) {
  app.register(truthTableRoutes);
  app.register(healthRoute);
  app.register(productExposureRoute, { productExposure });
}
