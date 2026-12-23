import { describe, expect, it } from 'vitest';
import { CsvError, readPartsCsv } from '../server/csv';

const HEADER = 'part_number,description,list_price,stock';
const read = (...rows: string[]) => readPartsCsv(Buffer.from([HEADER, ...rows].join('\n')));

/** Runs the reader on a file that should be rejected and returns the error. */
function rejection(text: string | Buffer): CsvError {
  try {
    readPartsCsv(Buffer.from(text as string));
  } catch (error) {
    return error as CsvError;
  }
  throw new Error('Expected the file to be rejected');
}

describe('files that are rejected', () => {
  it.each([
    ['an empty file', '', 'empty'],
    ['headings with no rows', HEADER, 'no parts'],
    ['wrong headings', 'sku,name,price,qty\nA,B,1,1', 'headings'],
    ['a missing column', 'part_number,description,list_price\nA,B,1', 'headings'],
    ['semicolons instead of commas', 'part_number;description;list_price;stock\nA;B;1;1', 'headings'],
    ['an unclosed quotation mark', `${HEADER}\nA-1,"Brake pads,1.00,1`, 'quotation mark'],
  ])('%s', (_name, text, expected) => {
    const error = rejection(text);
    expect(error).toBeInstanceOf(CsvError);
    expect(error.message).toContain(expected);
  });

  it('a file that is not text, such as a renamed spreadsheet', () => {
    expect(rejection(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0xff, 0xfe])).message).toContain('Save As');
  });

  it('a file where every row is invalid, and lists the reasons', () => {
    const error = rejection(`${HEADER}\nA-1,Pads,-1,1\nA-2,,5,1`);
    expect(error.message).toContain('None of the rows');
    expect(error.invalidRows).toHaveLength(2);
  });
});

describe('invalid rows', () => {
  it.each([
    [',Pads,1.00,1', 'Part number is missing.'],
    ['A-1,,1.00,1', 'Description is missing.'],
    ['A-1,Pads,,1', 'List price is missing.'],
    ['A-1,Pads,1.00,', 'Stock is missing.'],
    ['A-1,Pads,-5.00,1', 'List price cannot be negative'],
    ['A-1,Pads,0,1', 'more than 0'],
    ['A-1,Pads,abc,1', 'must be a number'],
    ['A-1,Pads,€5.00,1', 'must be a number'],
    ['A-1,Pads,5.999,1', 'must be a number'],
    ['A-1,Pads,1e5,1', 'must be a number'],
    ['A-1,Pads,1.00,-3', 'Stock cannot be negative'],
    ['A-1,Pads,1.00,2.5', 'whole number'],
    ['A-1,Pads,1,250.00,3', '5 columns'],
  ])('skips "%s"', (row, reason) => {
    const result = read('OK-1,Good part,1.00,1', row);
    expect(result.parts.map((part) => part.partNumber)).toEqual(['OK-1']);
    expect(result.invalidRows).toHaveLength(1);
    expect(result.invalidRows[0].rowNumber).toBe(3);
    expect(result.invalidRows[0].reasons.join(' ')).toContain(reason);
  });

  it('lists every problem in a row and keeps line numbers right after a blank line', () => {
    const result = read('OK-1,Good part,1.00,1', '', 'A-1,,-1,x', ',,,');
    expect(result.invalidRows).toHaveLength(1);
    expect(result.invalidRows[0]).toMatchObject({ rowNumber: 4, partNumber: 'A-1' });
    expect(result.invalidRows[0].reasons).toHaveLength(3);
  });
});

describe('valid rows', () => {
  it('stores prices as whole cents', () => {
    const result = read('A-1,a,9.95,1', 'A-2,b,9.5,1', 'A-3,c,9,1', 'A-4,d,1.10,1');
    expect(result.parts.map((part) => part.listPriceCents)).toEqual([995, 950, 900, 110]);
  });

  it('copes with Excel files: BOM, Windows line endings, spaces and quoted commas', () => {
    const text = `\uFEFF${HEADER}\r\n a-1 ,"Pads, front",9.95, 4 \r\nA-2,Wiper blade 24",5,1\r\n`;
    const { parts, invalidRows } = readPartsCsv(Buffer.from(text));
    expect(invalidRows).toEqual([]);
    expect(parts[0]).toEqual({ partNumber: 'A-1', description: 'Pads, front', listPriceCents: 995, stock: 4 });
    expect(parts[1].description).toBe('Wiper blade 24"');
  });
});

describe('duplicate part numbers', () => {
  it('uses the last row and shows the price from each', () => {
    const result = read('BRK-1,Pads,48.50,22', 'X-1,Other,1.00,1', 'brk-1,Pads,52.00,22');
    expect(result.parts.find((part) => part.partNumber === 'BRK-1')?.listPriceCents).toBe(5200);
    expect(result.duplicates).toEqual([
      {
        partNumber: 'BRK-1',
        rows: [
          { rowNumber: 2, listPrice: '48.50', outcome: 'ignored' },
          { rowNumber: 4, listPrice: '52.00', outcome: 'used' },
        ],
      },
    ]);
  });

  it('uses the last VALID row when a later one is invalid', () => {
    const result = read('BRK-1,Pads,48.50,22', 'BRK-1,Pads,-52.00,22');
    expect(result.parts[0].listPriceCents).toBe(4850);
    expect(result.duplicates[0].rows.map((row) => row.outcome)).toEqual(['used', 'invalid']);
  });
});
