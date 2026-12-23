import type { RequestHandler } from 'express';
import type { CurrentUser, Role } from '../shared/types';
import type { Db } from './db';

/** The current user plus their database ID, which stays on the server. */
export interface SessionUser extends CurrentUser {
  id: number;
}

// Tell TypeScript about the extra fields we add to Express objects.
declare module 'express-session' {
  interface SessionData {
    userId: number;
  }
}
declare global {
  namespace Express {
    interface Locals {
      user?: SessionUser;
    }
  }
}

/**
 * Looks up the logged-in user on every request.
 * The session holds only the user ID. Role and discount level always come from the
 * database, so nothing the browser sends can change them and staff updates apply at once.
 */
export function loadUser(db: Db): RequestHandler {
  const findUser = db.prepare<[number], SessionUser>(`
    SELECT id, username, display_name AS displayName, role, discount_level AS discountLevel
    FROM users WHERE id = ?
  `);
  return (req, res, next) => {
    if (req.session.userId !== undefined) {
      res.locals.user = findUser.get(req.session.userId);
    }
    next();
  };
}

/** Blocks the request unless the logged-in user has the given role. */
export function requireRole(role: Role): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user;
    if (!user) {
      res.status(401).json({ error: 'You are not logged in. Please log in and try again.' });
    } else if (user.role !== role) {
      res.status(403).json({ error: 'Your account does not have access to this page.' });
    } else {
      next();
    }
  };
}
