import request from 'supertest';
import { createApp } from '../server/app';
import { openDatabase } from '../server/db';
import { seedUsers, TEST_ACCOUNTS } from '../server/seed';

/** A fresh app with its own in-memory database, so tests cannot affect each other. */
export function createTestApp() {
  const db = openDatabase(':memory:');
  seedUsers(db, 4);
  return { app: createApp(db), db };
}

type TestApp = ReturnType<typeof createTestApp>['app'];

/** Logs in as a test account and returns an agent that keeps the session cookie. */
export async function logInAs(app: TestApp, username: string) {
  const account = TEST_ACCOUNTS.find((a) => a.username === username)!;
  const agent = request.agent(app);
  await agent.post('/api/login').send({ username, password: account.password }).expect(200);
  return agent;
}
