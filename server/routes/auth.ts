import bcrypt from 'bcryptjs';
import { Router } from 'express';
import type { CurrentUser } from '../../shared/types';
import type { SessionUser } from '../auth';
import type { Db } from '../db';
import { SESSION_COOKIE_NAME } from '../session';

// Checked when a username does not exist, so that login takes about the same time
// either way and the response time does not reveal which usernames are real.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 10);

/** Picks the fields that are safe to send to the browser. */
function toCurrentUser(user: SessionUser): CurrentUser {
  return {
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    discountLevel: user.discountLevel,
  };
}

export function authRoutes(db: Db): Router {
  const router = Router();
  const findUser = db.prepare<[string], SessionUser & { passwordHash: string }>(`
    SELECT id, username, display_name AS displayName, role,
           discount_level AS discountLevel, password_hash AS passwordHash
    FROM users WHERE username = ?
  `);

  router.post('/login', async (req, res, next) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      res.status(400).json({ error: 'Please enter both your username and your password.' });
      return;
    }

    const user = findUser.get(username.trim());
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordMatches) {
      res.status(401).json({ error: 'The username or password is incorrect. Please check both and try again.' });
      return;
    }

    // Start a new session ID at login so an ID known beforehand cannot be reused (session fixation).
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.userId = user.id;
      res.json(toCurrentUser(user));
    });
  });

  router.post('/logout', (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie(SESSION_COOKIE_NAME);
      res.sendStatus(204);
    });
  });

  router.get('/me', (_req, res) => {
    const user = res.locals.user;
    if (!user) {
      res.status(401).json({ error: 'You are not logged in.' });
      return;
    }
    res.json(toCurrentUser(user));
  });

  return router;
}
