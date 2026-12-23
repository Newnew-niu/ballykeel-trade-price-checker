import { randomBytes } from 'node:crypto';
import createStore from 'better-sqlite3-session-store';
import session from 'express-session';
import type { Db } from './db';

export const SESSION_COOKIE_NAME = 'ballykeel.sid';
const EIGHT_HOURS = 8 * 60 * 60 * 1000;

/** Sessions are kept in SQLite. The browser only gets a signed, random session ID. */
export function sessionMiddleware(db: Db) {
  const SqliteStore = createStore(session);
  return session({
    name: SESSION_COOKIE_NAME,
    secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
    store: new SqliteStore({ client: db }),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true, // JavaScript in the page cannot read the cookie.
      sameSite: 'strict', // Other websites cannot make requests as the user (CSRF).
      secure: process.env.COOKIE_SECURE === 'true', // HTTPS only, when enabled.
      maxAge: EIGHT_HOURS,
    },
  });
}
