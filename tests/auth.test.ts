import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type Db } from '../server/db';
import { seedUsers } from '../server/seed';
import { createTestApp, logInAs } from './helpers';

let app: ReturnType<typeof createTestApp>['app'];
let db: Db;

beforeEach(() => {
  ({ app, db } = createTestApp());
});

describe('login', () => {
  it.each([
    ['mary', 'staff', null],
    ['garage-a', 'customer', 'Bronze'],
    ['garage-b', 'customer', 'Silver'],
    ['garage-c', 'customer', 'Gold'],
  ])('logs in %s as %s with level %s', async (username, role, discountLevel) => {
    const agent = await logInAs(app, username);
    const response = await agent.get('/api/me').expect(200);
    expect(response.body).toMatchObject({ username, role, discountLevel });
  });

  it('gives the same error for a wrong password and an unknown username', async () => {
    const wrongPassword = await request(app).post('/api/login').send({ username: 'mary', password: 'wrong' }).expect(401);
    const unknownUser = await request(app).post('/api/login').send({ username: 'nobody', password: 'wrong' }).expect(401);
    expect(wrongPassword.body.error).toContain('incorrect');
    expect(unknownUser.body).toEqual(wrongPassword.body);
    expect(wrongPassword.headers['set-cookie']).toBeUndefined();
  });

  it.each([{}, { username: 'mary' }, { username: { $ne: '' }, password: ['x'] }])(
    'rejects incomplete or malformed details: %j',
    async (body) => {
      await request(app).post('/api/login').send(body).expect(400);
    },
  );

  it('never sends the user ID or password hash to the browser', async () => {
    const agent = await logInAs(app, 'garage-a');
    const response = await agent.get('/api/me');
    expect(Object.keys(response.body).sort()).toEqual(['discountLevel', 'displayName', 'role', 'username']);
  });
});

describe('passwords and sessions', () => {
  it('stores passwords as bcrypt hashes at full strength', () => {
    const realDb = openDatabase(':memory:');
    seedUsers(realDb);
    const rows = realDb.prepare('SELECT password_hash FROM users').all() as { password_hash: string }[];
    expect(rows).toHaveLength(4);
    for (const row of rows) expect(row.password_hash).toMatch(/^\$2[aby]\$10\$/);
  });

  it('uses an HttpOnly, SameSite=Strict cookie', async () => {
    const response = await request(app).post('/api/login').send({ username: 'mary', password: 'Mary-Staff-2026' });
    const cookie = response.headers['set-cookie'][0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
  });

  it('issues a new session ID at each login', async () => {
    const agent = await logInAs(app, 'garage-a');
    const response = await agent.post('/api/login').send({ username: 'mary', password: 'Mary-Staff-2026' }).expect(200);
    expect(response.headers['set-cookie']).toBeDefined();
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM sessions').get() as { count: number };
    expect(count).toBe(1); // The old session was removed.
  });

  it('ends the session on the server at logout, so a copied cookie stops working', async () => {
    const login = await request(app).post('/api/login').send({ username: 'mary', password: 'Mary-Staff-2026' });
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    await request(app).get('/api/me').set('Cookie', cookie).expect(200);
    await request(app).post('/api/logout').set('Cookie', cookie).expect(204);
    await request(app).get('/api/me').set('Cookie', cookie).expect(401);
  });

  it('rejects a made-up session cookie', async () => {
    await request(app).get('/api/me').set('Cookie', 'ballykeel.sid=s%3Afake.fake').expect(401);
  });
});

describe('role-based access', () => {
  // These paths do not exist, so a 404 means the role check let the request through.
  it.each(['/api/staff/anything', '/api/customer/anything'])('blocks %s when logged out', async (path) => {
    await request(app).get(path).expect(401);
  });

  it('lets staff into the staff area only', async () => {
    const mary = await logInAs(app, 'mary');
    await mary.get('/api/staff/anything').expect(404);
    await mary.get('/api/customer/anything').expect(403);
  });

  it('lets customers into the customer area only', async () => {
    const garage = await logInAs(app, 'garage-a');
    await garage.get('/api/customer/anything').expect(404);
    await garage.get('/api/staff/anything').expect(403);
  });

  it('ignores a role sent by the browser', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/login')
      .send({ username: 'garage-a', password: 'GarageA-Bronze-2026', role: 'staff', discountLevel: 'Gold' })
      .expect(200);
    const response = await agent.get('/api/me');
    expect(response.body).toMatchObject({ role: 'customer', discountLevel: 'Bronze' });
    await agent.get('/api/staff/anything?role=staff').set('X-Role', 'staff').expect(403);
  });
});

describe('staff endpoints', () => {
  const endpoints = [
    ['get', '/api/staff/parts'],
    ['get', '/api/staff/import/last'],
    ['post', '/api/staff/import/preview'],
    ['post', '/api/staff/import/confirm'],
    ['post', '/api/staff/import/cancel'],
    ['post', '/api/staff/import/undo'],
    ['get', '/api/staff/customers'],
    ['patch', '/api/staff/customers/2'],
  ] as const;

  it.each(endpoints)('%s %s refuses visitors and customers', async (method, path) => {
    await request(app)[method](path).expect(401);
    const garage = await logInAs(app, 'garage-a');
    await garage[method](path).expect(403);
  });
});

describe('customer endpoint', () => {
  it('refuses visitors and staff', async () => {
    await request(app).get('/api/customer/parts?search=brake').expect(401);
    const mary = await logInAs(app, 'mary');
    await mary.get('/api/customer/parts?search=brake').expect(403);
  });
});

describe('error handling', () => {
  it('answers malformed JSON with a plain message and no technical details', async () => {
    const response = await request(app).post('/api/login').set('Content-Type', 'application/json').send('{bad').expect(400);
    expect(response.body.error).toContain('could not be read');
    expect(JSON.stringify(response.body)).not.toContain('SyntaxError');
  });
});
