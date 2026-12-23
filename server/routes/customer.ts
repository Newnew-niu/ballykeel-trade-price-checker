import { Router } from 'express';
import { requireRole } from '../auth';

export function customerRoutes(): Router {
  const router = Router();
  // Applies to every route added below.
  router.use(requireRole('customer'));

  // Stage 3 adds part search here.

  return router;
}
