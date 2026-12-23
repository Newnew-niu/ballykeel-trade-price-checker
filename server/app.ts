import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import { loadUser } from './auth';
import type { Db } from './db';
import { authRoutes } from './routes/auth';
import { customerRoutes } from './routes/customer';
import { staffRoutes } from './routes/staff';
import { sessionMiddleware } from './session';

/** Builds the Express app. Taking the database as a parameter lets tests use their own. */
export function createApp(db: Db) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.COOKIE_SECURE === 'true') app.set('trust proxy', 1);

  app.use('/api', (_req, res, next) => {
    // Prices and account details are personal, so browsers and proxies must not keep copies.
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', express.json(), sessionMiddleware(db), loadUser(db));

  app.use('/api', authRoutes(db));
  app.use('/api/staff', staffRoutes(db));
  app.use('/api/customer', customerRoutes(db));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'That page or action does not exist.' });
  });

  // After "npm run build", Express also serves the React app.
  const clientFolder = resolve('dist');
  if (existsSync(clientFolder)) {
    app.use(express.static(clientFolder));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: clientFolder }));
  }

  app.use(handleError);
  return app;
}

/** Logs unexpected errors on the server and sends the user a message without technical details. */
const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ error: 'The request could not be read. Please refresh the page and try again.' });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again in a moment.' });
};
