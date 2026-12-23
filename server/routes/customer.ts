import { Router } from 'express';
import type { CustomerPart, CustomerSearchResult } from '../../shared/types';
import { requireRole } from '../auth';
import type { Db } from '../db';
import { searchParts } from '../inventory';
import { discountedPriceCents } from '../pricing';

const MAX_RESULTS = 50;

export function customerRoutes(db: Db): Router {
  const router = Router();
  // Applies to every route added below.
  router.use(requireRole('customer'));

  // The search text is the only thing read from the request. The customer comes from the
  // session and their discount level from the database (see loadUser in auth.ts).
  router.get('/parts', (req, res) => {
    const search = req.query.search;
    if (typeof search !== 'string' || !search.trim()) {
      res.status(400).json({ error: 'Enter a part number or description to search for.' });
      return;
    }
    if (search.length > 100) {
      res.status(400).json({ error: 'That search is too long. Try a part number or a few words.' });
      return;
    }

    const discountLevel = res.locals.user!.discountLevel!; // Customers always have a level (see db.ts).
    const found = searchParts(db, search, MAX_RESULTS + 1); // One extra shows whether there are more.
    const parts = found.slice(0, MAX_RESULTS).map(
      // Fields are listed one by one so the list price and stock count cannot slip through.
      (part): CustomerPart => ({
        partNumber: part.partNumber,
        description: part.description,
        yourPriceCents: discountedPriceCents(part.listPriceCents, discountLevel),
        inStock: part.stock > 0,
      }),
    );
    const result: CustomerSearchResult = { discountLevel, parts, hasMore: found.length > MAX_RESULTS };
    res.json(result);
  });

  return router;
}
