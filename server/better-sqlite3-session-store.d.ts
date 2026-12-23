// This package has no types of its own, so we describe the part we use.
declare module 'better-sqlite3-session-store' {
  import type { Database } from 'better-sqlite3';
  import type session from 'express-session';

  export default function createStore(
    expressSession: typeof session,
  ): new (options: { client: Database }) => session.Store;
}
