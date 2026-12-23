import { beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../server/db';
import { createTestApp, logInAs } from './helpers';

let app: ReturnType<typeof createTestApp>['app'];
let db: Db;

const addPart = (partNumber: string, description: string, cents: number, stock: number) =>
  db.prepare('INSERT INTO parts VALUES (?, ?, ?, ?)').run(partNumber, description, cents, stock);

beforeEach(() => {
  ({ app, db } = createTestApp());
  addPart('BRK-1042', 'Front brake pads Ford Focus 2015-2018', 5200, 22);
  addPart('FLT-0310', 'Oil filter VW 1.6 TDI', 995, 140);
  addPart('WPR-2400', 'Wiper blade 24 inch', 1420, 0);
});

type Agent = Awaited<ReturnType<typeof logInAs>>;
const searchFor = async (agent: Agent, search: string) =>
  (await agent.get('/api/customer/parts').query({ search }).expect(200)).body;

describe('customer price isolation', () => {
  it.each([
    ['garage-a', 'Bronze', 4680, 896],
    ['garage-b', 'Silver', 4420, 846],
    ['garage-c', 'Gold', 4160, 796],
  ])('%s sees only their %s prices', async (username, level, brakePads, oilFilter) => {
    const garage = await logInAs(app, username);
    const brakes = await searchFor(garage, 'BRK-1042');
    // toEqual checks the whole response: no list price, stock count or other customer's data.
    expect(brakes).toEqual({
      discountLevel: level,
      hasMore: false,
      parts: [
        {
          partNumber: 'BRK-1042',
          description: 'Front brake pads Ford Focus 2015-2018',
          yourPriceCents: brakePads,
          inStock: true,
        },
      ],
    });
    expect((await searchFor(garage, 'FLT-0310')).parts[0].yourPriceCents).toBe(oilFilter);
  });

  it('ignores a customer ID, role or discount level sent by the browser', async () => {
    const garageA = await logInAs(app, 'garage-a');
    const { body } = await garageA
      .get('/api/customer/parts')
      .query({ search: 'BRK', discountLevel: 'Gold', level: 'Gold', role: 'staff', id: 4, userId: 4, username: 'garage-c' })
      .set('X-User-Id', '4')
      .set('X-Discount-Level', 'Gold')
      .expect(200);
    expect(body.discountLevel).toBe('Bronze');
    expect(body.parts[0].yourPriceCents).toBe(4680);
  });

  it('keeps two customers separate when they search at the same time', async () => {
    const [bronze, gold] = await Promise.all([logInAs(app, 'garage-a'), logInAs(app, 'garage-c')]);
    const results = await Promise.all([bronze, gold, bronze, gold].map((agent) => searchFor(agent, 'BRK')));
    expect(results.map((result) => result.parts[0].yourPriceCents)).toEqual([4680, 4160, 4680, 4160]);
  });

  it('uses a level changed by staff at the next search', async () => {
    const garageA = await logInAs(app, 'garage-a');
    const garageB = await logInAs(app, 'garage-b');
    const mary = await logInAs(app, 'mary');
    await mary.patch('/api/staff/customers/2').send({ discountLevel: 'Gold' }).expect(204);

    const result = await searchFor(garageA, 'BRK');
    expect(result.discountLevel).toBe('Gold');
    expect(result.parts[0].yourPriceCents).toBe(4160);
    expect((await searchFor(garageB, 'BRK')).parts[0].yourPriceCents).toBe(4420); // Not affected.
  });

  it('tells browsers and proxies not to store prices', async () => {
    const garage = await logInAs(app, 'garage-a');
    const response = await garage.get('/api/customer/parts?search=brake');
    expect(response.headers['cache-control']).toBe('no-store');
  });
});

describe('part search', () => {
  let garage: Agent;
  const found = async (search: string) =>
    (await searchFor(garage, search)).parts.map((part: { partNumber: string }) => part.partNumber);

  beforeEach(async () => {
    garage = await logInAs(app, 'garage-a');
  });

  it.each([
    ['a part number', 'BRK-1042', ['BRK-1042']],
    ['part of a part number in lower case', 'brk', ['BRK-1042']],
    ['a word in the description', 'filter', ['FLT-0310']],
    ['several words in any order', ' focus  BRAKE ', ['BRK-1042']],
    ['words where only one matches', 'brake filter', []],
    ['wildcard characters, treated as plain text', '%', []],
    ['an attempt at SQL injection', "' OR 1=1 --", []],
  ])('finds parts by %s', async (_name, search, expected) => {
    expect(await found(search)).toEqual(expected);
  });

  it('shows in stock or out of stock', async () => {
    expect((await searchFor(garage, 'WPR-2400')).parts[0].inStock).toBe(false);
    expect((await searchFor(garage, 'FLT-0310')).parts[0].inStock).toBe(true);
  });

  it('asks for a search when it is missing, blank, repeated or too long', async () => {
    const bad = ['', '?search=', '?search=%20', '?search=a&search=b', `?search=${'a'.repeat(101)}`];
    for (const query of bad) await garage.get(`/api/customer/parts${query}`).expect(400);
  });

  it('returns 50 parts at most and says when there are more', async () => {
    for (let i = 0; i < 50; i++) addPart(`BLB-${i}`, 'Headlight bulb', 100, 1);
    expect(await searchFor(garage, 'bulb')).toMatchObject({ hasMore: false });
    addPart('BLB-50', 'Headlight bulb', 100, 1);
    const result = await searchFor(garage, 'bulb');
    expect(result.hasMore).toBe(true);
    expect(result.parts).toHaveLength(50);
  });
});
