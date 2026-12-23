import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import type { Customer } from '../../shared/types';
import { requireRole } from '../auth';
import { CsvError, readPartsCsv } from '../csv';
import type { Db } from '../db';
import { cancelPreview, confirmImport, createPreview, getLastImport, listParts, undoLastImport } from '../inventory';

// Uploads stay in memory and are never written to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  defParamCharset: 'utf8',
}).single('file');

/** Runs the upload and turns its errors into plain English. */
const receiveFile: RequestHandler = (req, res, next) => {
  upload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const message =
        error.code === 'LIMIT_FILE_SIZE'
          ? 'This file is too big. The limit is 2 MB. Split it into smaller files and upload them one at a time.'
          : 'The file could not be uploaded. Choose one CSV file and try again.';
      res.status(400).json({ error: message });
      return;
    }
    next(error);
  });
};

export function staffRoutes(db: Db): Router {
  const router = Router();
  // Applies to every route added below, so a new staff route cannot be left unprotected.
  router.use(requireRole('staff'));

  router.get('/parts', (_req, res) => {
    res.json(listParts(db));
  });

  // --- CSV import ---

  router.get('/import/last', (_req, res) => {
    res.json(getLastImport(db));
  });

  router.post('/import/preview', receiveFile, (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No file was received. Choose a CSV file and try again.' });
      return;
    }
    const fileName = req.file.originalname;
    if (!fileName.toLowerCase().endsWith('.csv')) {
      res.status(400).json({
        error: 'This is not a CSV file. In Excel, choose File > Save As, pick "CSV UTF-8", and upload the new file.',
      });
      return;
    }
    try {
      res.json(createPreview(db, res.locals.user!.id, fileName, readPartsCsv(req.file.buffer)));
    } catch (error) {
      if (!(error instanceof CsvError)) throw error;
      res.status(400).json({ error: error.message, invalidRows: error.invalidRows });
    }
  });

  // Only the preview ID is read from the request. The parts come from the stored preview.
  router.post('/import/confirm', (req, res) => {
    const lastImport = confirmImport(db, res.locals.user!.id, String(req.body?.previewId));
    if (!lastImport) {
      res.status(409).json({
        error: 'This preview is out of date, so nothing was imported. Upload the file again to see the latest changes.',
      });
      return;
    }
    res.json(lastImport);
  });

  router.post('/import/cancel', (_req, res) => {
    cancelPreview(db, res.locals.user!.id);
    res.sendStatus(204);
  });

  router.post('/import/undo', (_req, res) => {
    if (!undoLastImport(db)) {
      res.status(409).json({ error: 'There is no import to undo. Only the most recent import can be undone, and only once.' });
      return;
    }
    res.sendStatus(204);
  });

  // --- Customers ---

  router.get('/customers', (_req, res) => {
    const customers = db
      .prepare<[], Customer>(
        `SELECT id, username, display_name AS displayName, discount_level AS discountLevel
         FROM users WHERE role = 'customer' ORDER BY display_name`,
      )
      .all();
    res.json(customers);
  });

  router.patch('/customers/:id', (req, res) => {
    const discountLevel: unknown = req.body?.discountLevel;
    if (discountLevel !== 'Bronze' && discountLevel !== 'Silver' && discountLevel !== 'Gold') {
      res.status(400).json({ error: 'Choose Bronze, Silver or Gold as the discount level.' });
      return;
    }
    const result = db
      .prepare("UPDATE users SET discount_level = ? WHERE id = ? AND role = 'customer'")
      .run(discountLevel, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'That customer could not be found. Refresh the page and try again.' });
      return;
    }
    res.sendStatus(204);
  });

  return router;
}
