import { parse } from 'csv-parse/sync';
import type { DuplicateWarning, InvalidRow, Part } from '../shared/types';

const HEADERS = ['part_number', 'description', 'list_price', 'stock'];

/** The whole file was rejected. The message is shown to staff. */
export class CsvError extends Error {
  constructor(message: string, readonly invalidRows: InvalidRow[] = []) {
    super(message);
  }
}

export interface CsvResult {
  parts: Part[];
  invalidRows: InvalidRow[];
  duplicates: DuplicateWarning[];
}

interface CheckedRow {
  rowNumber: number;
  partNumber: string;
  listPrice: string;
  part: Part | null; // null when the row is invalid
}

/** Reads and checks an uploaded CSV. Does not touch the database. */
export function readPartsCsv(file: Buffer): CsvResult {
  const [header, ...rows] = splitIntoRows(decodeText(file));
  if (!header) {
    throw new CsvError('This file is empty. Choose a CSV file that contains your parts and try again.');
  }
  if (header.cells.map((cell) => cell.toLowerCase()).join() !== HEADERS.join()) {
    throw new CsvError(
      `The column headings are not right. The first row must be exactly: ${HEADERS.join(',')}. ` +
        'Correct the headings and upload the file again.',
    );
  }
  if (rows.length === 0) {
    throw new CsvError('This file has headings but no parts. Add your parts below the headings and try again.');
  }

  const checkedRows: CheckedRow[] = [];
  const invalidRows: InvalidRow[] = [];
  for (const { rowNumber, cells } of rows) {
    const { part, reasons } = checkRow(cells);
    // Upper case, so that "brk-1042" and "BRK-1042" count as the same part.
    const partNumber = (cells[0] ?? '').toUpperCase();
    checkedRows.push({ rowNumber, partNumber, listPrice: cells[2] ?? '', part });
    if (!part) invalidRows.push({ rowNumber, partNumber, reasons });
  }

  // Setting the same key again replaces the value, so the last valid row wins.
  const lastValidRows = new Map<string, CheckedRow>();
  for (const row of checkedRows) {
    if (row.part) lastValidRows.set(row.partNumber, row);
  }
  if (lastValidRows.size === 0) {
    throw new CsvError(
      'None of the rows in this file can be used, so nothing was imported. Fix the problems listed and try again.',
      invalidRows,
    );
  }

  return {
    parts: [...lastValidRows.values()].map((row) => row.part!),
    invalidRows,
    duplicates: findDuplicates(checkedRows, lastValidRows),
  };
}

function decodeText(file: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(file);
  } catch {
    throw new CsvError(
      'This file could not be read as a CSV. In Excel, choose File > Save As, pick "CSV UTF-8", and upload the new file.',
    );
  }
}

/** Splits the text into rows of trimmed cells, keeping each row's line number in the file. */
function splitIntoRows(text: string): { rowNumber: number; cells: string[] }[] {
  try {
    const records = parse(text, {
      info: true,
      trim: true,
      relax_quotes: true, // Allows an inch mark, as in: Wiper blade 24"
      relax_column_count: true, // checkRow reports a wrong number of columns.
      skip_empty_lines: true,
      skip_records_with_empty_values: true, // Excel often leaves rows like ",,," at the end.
    }) as unknown as { record: string[]; info: { lines: number } }[];
    return records.map(({ record, info }) => ({ rowNumber: info.lines, cells: record }));
  } catch {
    throw new CsvError(
      'This file could not be read as a CSV. A quotation mark (") may be missing. Check the file and upload it again.',
    );
  }
}

/** Checks one row and returns either the part or every reason it cannot be used. */
function checkRow(cells: string[]): { part: Part | null; reasons: string[] } {
  if (cells.length !== HEADERS.length) {
    const reason =
      `This row has ${cells.length} columns but should have ${HEADERS.length}. ` +
      'Check for a missing or extra comma.';
    return { part: null, reasons: [reason] };
  }

  const [partNumber, description, listPrice, stock] = cells;
  const reasons: string[] = [];

  if (!partNumber) reasons.push('Part number is missing.');
  if (!description) reasons.push('Description is missing.');

  if (!listPrice) reasons.push('List price is missing.');
  else if (listPrice.startsWith('-')) reasons.push(`List price cannot be negative (${listPrice}).`);
  else if (!/^\d{1,7}(\.\d{1,2})?$/.test(listPrice)) {
    reasons.push(`List price must be a number like 48.50, with no symbols or commas (found "${listPrice}").`);
  } else if (toCents(listPrice) === 0) reasons.push('List price must be more than 0.');

  if (!stock) reasons.push('Stock is missing.');
  else if (stock.startsWith('-')) reasons.push(`Stock cannot be negative (${stock}).`);
  else if (!/^\d{1,7}$/.test(stock)) reasons.push(`Stock must be a whole number like 12 (found "${stock}").`);

  if (reasons.length > 0) return { part: null, reasons };
  return {
    part: {
      partNumber: partNumber.toUpperCase(),
      description,
      listPriceCents: toCents(listPrice),
      stock: Number(stock),
    },
    reasons,
  };
}

/** Turns "9.5" into 950 using the text itself, so no decimal arithmetic is involved. */
function toCents(price: string): number {
  const [euro, cents = ''] = price.split('.');
  return Number(euro + cents.padEnd(2, '0'));
}

/** Lists every row of each repeated part number, and says which one will be used. */
function findDuplicates(rows: CheckedRow[], lastValidRows: Map<string, CheckedRow>): DuplicateWarning[] {
  const warnings: DuplicateWarning[] = [];
  const rowsByPart = Map.groupBy(rows, (row) => row.partNumber);
  for (const [partNumber, samePart] of rowsByPart) {
    const usedRow = lastValidRows.get(partNumber);
    // With no valid row there is nothing to choose between: they are all listed as invalid.
    if (samePart.length < 2 || !usedRow) continue;
    warnings.push({
      partNumber,
      rows: samePart.map((row) => ({
        rowNumber: row.rowNumber,
        listPrice: row.listPrice,
        outcome: row === usedRow ? 'used' : row.part ? 'ignored' : 'invalid',
      })),
    });
  }
  return warnings;
}
