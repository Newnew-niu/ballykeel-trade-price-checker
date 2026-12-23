import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CsvError, readPartsCsv } from '../server/csv';
import { createTestApp, logInAs } from './helpers';

const read = (name: string) => readPartsCsv(readFileSync(`sample-data/${name}`));

/** Reads a file that should be rejected and returns the error. */
function rejection(name: string): CsvError {
  try {
    read(name);
  } catch (error) {
    if (error instanceof CsvError) return error;
    throw error;
  }
  throw new Error(`${name} should have been rejected`);
}

describe('sample files', () => {
  it('wrong-headers.csv is rejected', () => {
    expect(rejection('wrong-headers.csv').message).toContain('column headings are not right');
  });

  it('headers-only.csv is rejected', () => {
    expect(rejection('headers-only.csv').message).toContain('no parts');
  });

  it('all-invalid.csv is rejected with a reason for every row', () => {
    const error = rejection('all-invalid.csv');
    expect(error.message).toContain('None of the rows');
    expect(error.invalidRows.map((row) => row.rowNumber)).toEqual([2, 3, 4, 5]);
  });

  it('missing-values.csv skips the four bad rows', () => {
    const { parts, invalidRows } = read('missing-values.csv');
    expect(parts.map((part) => part.partNumber)).toEqual(['BRK-2051', 'OIL-0530']);
    expect(invalidRows.map((row) => row.reasons)).toEqual([
      ['Part number is missing.'],
      ['Description is missing.'],
      ['List price is missing.'],
      ['Stock is missing.'],
    ]);
  });

  it('invalid-values.csv skips the four bad rows', () => {
    const { parts, invalidRows } = read('invalid-values.csv');
    expect(parts.map((part) => part.partNumber)).toEqual(['BRK-2051', 'OIL-0530']);
    expect(invalidRows.map((row) => row.reasons)).toEqual([
      ['List price cannot be negative (-16.75).'],
      ['Stock cannot be negative (-6).'],
      ['List price must be a number like 48.50, with no symbols or commas (found "call for price").'],
      ['List price must be more than 0.'],
    ]);
  });

  it('duplicate-parts.csv uses the last price', () => {
    const { parts, duplicates } = read('duplicate-parts.csv');
    expect(parts.find((part) => part.partNumber === 'ALT-6120')?.listPriceCents).toBe(19200);
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].rows.map((row) => [row.listPrice, row.outcome])).toEqual([
      ['185.00', 'ignored'],
      ['179.50', 'ignored'],
      ['192.00', 'used'],
    ]);
  });

  it('price-changes.csv shows old and new prices after parts.csv is imported', async () => {
    const mary = await logInAs(createTestApp().app, 'mary');
    const preview = async (name: string) =>
      (await mary.post('/api/staff/import/preview').attach('file', `sample-data/${name}`).expect(200)).body;

    const { previewId } = await preview('parts.csv');
    await mary.post('/api/staff/import/confirm').send({ previewId }).expect(200);

    const { newParts, updatedParts, invalidRows } = await preview('price-changes.csv');
    type Update = { before: { listPriceCents: number }; after: { listPriceCents: number } };
    expect(updatedParts.map((p: Update) => [p.before.listPriceCents, p.after.listPriceCents])).toEqual([
      [5200, 5450],
      [995, 1045],
      [11200, 11800],
      [26500, 24900],
    ]);
    expect(newParts.map((part: { partNumber: string }) => part.partNumber)).toEqual(['RAD-8204']);
    expect(invalidRows).toEqual([]);
  });
});
