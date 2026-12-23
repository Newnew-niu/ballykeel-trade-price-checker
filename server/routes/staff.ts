import { Router } from 'express';
import { requireRole } from '../auth';

export function staffRoutes(): Router {
  const router = Router();
  // Applies to every route added below, so a new staff route cannot be left unprotected.
  router.use(requireRole('staff'));

  // Stage 2 adds CSV import and customer management here.

  return router;
}
