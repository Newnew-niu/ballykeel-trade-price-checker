import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '../server/db';
import { createTestApp, logInAs } from './helpers';

const HEADER = 'part_number,description,list_price,stock\n';
const FIRST_FILE = `${HEADER}A-1,Pads,10.00,5\nA-2,Filter,20.00,6\n`;
const SECOND_FILE = `${HEADER}A-1,Pads,12.50,5\nA-3,Clutch,30.00,7\n`;

let app: ReturnType<typeof createTestApp>['app'];
let db: Db;
let mary: Awaited<ReturnType<typeof logInAs>>;

beforeEach(async () => {
  ({ app, db } = createTestApp());
  mary = await logInAs(app, 'mary');
});

const upload = (csv: string | Buffer, name = 'parts.csv') =>
  mary.post('/api/staff/import/preview').attach('file', Buffer.from(csv as string), name);
const confirm = (previewId: string) => mary.post('/api/staff/import/confirm').send({ previewId });
const undo = () => mary.post('/api/staff/import/undo');
const lastImport = async () => (await mary.get('/api/staff/import/last').expect(200)).body;

async function importFile(csv: string, name?: string) {
  const preview = await upload(csv, name).expect(200);
  await confirm(preview.body.previewId).expect(200);
}

/** The parts table as { partNumber: cents }. */
function prices() {
  const rows = db.prepare('SELECT part_number, list_price_cents FROM parts ORDER BY part_number').raw().all();
  return Object.fromEntries(rows as [string, number][]);
}

describe('preview', () => {
  it('shows new, updated and unchanged parts with old and new prices, without changing anything', async () => {
    await importFile(FIRST_FILE);
    const before = prices();

    const { body } = await upload(`${SECOND_FILE}A-2,Filter,20.00,6\n`).expect(200);

    expect(body.newParts.map((p: { partNumber: string }) => p.partNumber)).toEqual(['A-3']);
    expect(body.updatedParts).toHaveLength(1);
    expect(body.updatedParts[0].before.listPriceCents).toBe(1000);
    expect(body.updatedParts[0].after.listPriceCents).toBe(1250);
    expect(body.unchangedCount).toBe(1);
    expect(prices()).toEqual(before);
  });

  it('handles the sample file: one invalid row and one duplicate', async () => {
    const { body } = await upload(readFileSync('sample-data/parts.csv')).expect(200);
    expect(body.newParts).toHaveLength(5);
    expect(body.invalidRows).toEqual([{ rowNumber: 7, partNumber: 'EXH-7710', reasons: ['List price is missing.'] }]);
    expect(body.duplicates[0].rows).toEqual([
      { rowNumber: 2, listPrice: '48.50', outcome: 'ignored' },
      { rowNumber: 8, listPrice: '52.00', outcome: 'used' },
    ]);
  });

  it('rejects other file types, oversized files and missing files with a helpful message', async () => {
    expect((await upload(FIRST_FILE, 'parts.xlsx').expect(400)).body.error).toContain('not a CSV');
    expect((await upload('x'.repeat(2 * 1024 * 1024 + 1)).expect(400)).body.error).toContain('too big');
    expect((await mary.post('/api/staff/import/preview').expect(400)).body.error).toContain('No file');
  });

  it('rejects a file with no valid rows, lists why, and changes nothing', async () => {
    await importFile(FIRST_FILE);
    const { body } = await upload(`${HEADER}A-1,Pads,-1,5\n`).expect(400);
    expect(body.invalidRows).toHaveLength(1);
    expect(prices()).toEqual({ 'A-1': 1000, 'A-2': 2000 });
  });

  it('offers nothing to confirm when the file changes nothing, so the undo backup is kept', async () => {
    await importFile(FIRST_FILE);
    const { body } = await upload(FIRST_FILE).expect(200);
    expect(body.previewId).toBeNull();
    await confirm(body.previewId).expect(409);
    await undo().expect(204);
    expect(prices()).toEqual({});
  });
});

describe('confirm and cancel', () => {
  it('saves new and changed parts and keeps parts that are not in the file', async () => {
    await importFile(FIRST_FILE);
    await importFile(SECOND_FILE);
    expect(prices()).toEqual({ 'A-1': 1250, 'A-2': 2000, 'A-3': 3000 });
  });

  it('ignores rows and prices sent by the browser', async () => {
    const { body } = await upload(FIRST_FILE).expect(200);
    await mary
      .post('/api/staff/import/confirm')
      .send({
        previewId: body.previewId,
        parts: [{ partNumber: 'HACK', description: 'x', listPriceCents: 1, stock: 1 }],
        newParts: [{ partNumber: 'A-1', description: 'Pads', listPriceCents: 1, stock: 5 }],
      })
      .expect(200);
    expect(prices()).toEqual({ 'A-1': 1000, 'A-2': 2000 });
  });

  it('cannot be confirmed after Cancel', async () => {
    const { body } = await upload(FIRST_FILE).expect(200);
    await mary.post('/api/staff/import/cancel').expect(204);
    await confirm(body.previewId).expect(409);
    expect(prices()).toEqual({});
  });

  it('cannot be confirmed twice', async () => {
    const { body } = await upload(FIRST_FILE).expect(200);
    await confirm(body.previewId).expect(200);
    await confirm(body.previewId).expect(409);
  });

  it('only confirms the preview on screen, not an older or a missing one', async () => {
    const older = await upload(FIRST_FILE).expect(200);
    await upload(SECOND_FILE).expect(200);
    await confirm(older.body.previewId).expect(409);
    await mary.post('/api/staff/import/confirm').expect(409);
    expect(prices()).toEqual({});
  });

  it("refuses a preview made before someone else's import, and another user's preview", async () => {
    db.exec(`INSERT INTO users (username, password_hash, display_name, role)
             SELECT 'tom', password_hash, 'Tom', 'staff' FROM users WHERE username = 'mary'`);
    const tom = (await import('supertest')).default.agent(app);
    await tom.post('/api/login').send({ username: 'tom', password: 'Mary-Staff-2026' }).expect(200);

    const marysPreview = await upload(FIRST_FILE).expect(200);
    await tom.post('/api/staff/import/confirm').send({ previewId: marysPreview.body.previewId }).expect(409);

    const tomsPreview = await tom.post('/api/staff/import/preview').attach('file', Buffer.from(SECOND_FILE), 't.csv');
    await tom.post('/api/staff/import/confirm').send({ previewId: tomsPreview.body.previewId }).expect(200);
    await confirm(marysPreview.body.previewId).expect(409);
    expect(prices()).toEqual({ 'A-1': 1250, 'A-3': 3000 });
  });

  it('saves nothing at all if one part fails halfway through', async () => {
    await importFile(FIRST_FILE, 'first.csv');
    db.exec(`CREATE TRIGGER fail_on_a3 BEFORE INSERT ON parts WHEN NEW.part_number = 'A-3'
             BEGIN SELECT RAISE(ABORT, 'test failure'); END`);
    const { body } = await upload(`${HEADER}A-1,Pads,99.00,5\nA-3,Clutch,30.00,7\n`).expect(200);

    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await confirm(body.previewId).expect(500);
    log.mockRestore();

    expect(response.body.error).not.toContain('test failure');
    expect(prices()).toEqual({ 'A-1': 1000, 'A-2': 2000 });
    expect((await lastImport()).fileName).toBe('first.csv');
    await undo().expect(204); // The earlier backup is still intact.
    expect(prices()).toEqual({});
  });
});

describe('undo', () => {
  it('restores the parts from before the last import, including removing new parts', async () => {
    await importFile(FIRST_FILE);
    const before = db.prepare('SELECT * FROM parts ORDER BY part_number').all();
    await importFile(SECOND_FILE);
    await undo().expect(204);
    expect(db.prepare('SELECT * FROM parts ORDER BY part_number').all()).toEqual(before);
  });

  it('works once, then is unavailable until another import succeeds', async () => {
    await undo().expect(409);
    await importFile(FIRST_FILE);
    await importFile(SECOND_FILE, 'second.csv');
    expect((await lastImport()).fileName).toBe('second.csv');

    await undo().expect(204);
    expect(await lastImport()).toBeNull();
    await undo().expect(409); // Does not go back a second step.
    expect(prices()).toEqual({ 'A-1': 1000, 'A-2': 2000 });

    await importFile(SECOND_FILE);
    expect(await lastImport()).not.toBeNull();
    await undo().expect(204);
  });

  it('does not affect customer discount levels', async () => {
    await importFile(FIRST_FILE);
    const garageA = db.prepare("SELECT id FROM users WHERE username = 'garage-a'").pluck().get();
    await mary.patch(`/api/staff/customers/${garageA}`).send({ discountLevel: 'Gold' }).expect(204);
    await undo().expect(204);
    const level = db.prepare('SELECT discount_level FROM users WHERE id = ?').pluck().get(garageA);
    expect(level).toBe('Gold');
  });
});

describe('current price list', () => {
  const list = async () => (await mary.get('/api/staff/parts').expect(200)).body;

  it('shows saved parts only, and follows each import and undo', async () => {
    const { body } = await upload(FIRST_FILE).expect(200);
    expect(await list()).toEqual([]); // A preview is not saved.

    await confirm(body.previewId).expect(200);
    expect(await list()).toEqual([
      { partNumber: 'A-1', description: 'Pads', listPriceCents: 1000, stock: 5 },
      { partNumber: 'A-2', description: 'Filter', listPriceCents: 2000, stock: 6 },
    ]);

    await undo().expect(204);
    expect(await list()).toEqual([]);
  });
});

describe('customer management', () => {
  const idOf = (username: string) => db.prepare('SELECT id FROM users WHERE username = ?').pluck().get(username);

  it('lists customers only, without password hashes', async () => {
    const { body } = await mary.get('/api/staff/customers').expect(200);
    expect(body.map((c: { displayName: string }) => c.displayName)).toEqual(['Garage A', 'Garage B', 'Garage C']);
    expect(JSON.stringify(body)).not.toContain('$2');
  });

  it('changes a level, which applies to a customer who is already logged in', async () => {
    const garage = await logInAs(app, 'garage-a');
    await mary.patch(`/api/staff/customers/${idOf('garage-a')}`).send({ discountLevel: 'Silver' }).expect(204);
    expect((await garage.get('/api/me')).body.discountLevel).toBe('Silver');
  });

  it('rejects unknown levels, unknown customers and staff accounts', async () => {
    await mary.patch(`/api/staff/customers/${idOf('garage-a')}`).send({ discountLevel: 'Platinum' }).expect(400);
    await mary.patch('/api/staff/customers/999').send({ discountLevel: 'Gold' }).expect(404);
    await mary.patch(`/api/staff/customers/${idOf('mary')}`).send({ discountLevel: 'Gold' }).expect(404);
  });

  it('does not let a customer change their own level', async () => {
    const garage = await logInAs(app, 'garage-a');
    await garage.patch(`/api/staff/customers/${idOf('garage-a')}`).send({ discountLevel: 'Gold' }).expect(403);
    expect((await garage.get('/api/me')).body.discountLevel).toBe('Bronze');
  });
});
