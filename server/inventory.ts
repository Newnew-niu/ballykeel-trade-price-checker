import { randomUUID } from 'node:crypto';
import type { ImportPreview, LastImport, Part, UpdatedPart } from '../shared/types';
import type { CsvResult } from './csv';
import type { Db } from './db';

/** Compares the checked file with the current parts and stores it until Confirm or Cancel. */
export function createPreview(db: Db, userId: number, fileName: string, csv: CsvResult): ImportPreview {
  const findPart = db.prepare<[string], Part>(`
    SELECT part_number AS partNumber, description, list_price_cents AS listPriceCents, stock
    FROM parts WHERE part_number = ?
  `);

  const newParts: Part[] = [];
  const updatedParts: UpdatedPart[] = [];
  for (const after of csv.parts) {
    const before = findPart.get(after.partNumber);
    if (!before) newParts.push(after);
    else if (!isSamePart(before, after)) updatedParts.push({ before, after });
  }

  // A new upload replaces this user's earlier preview.
  cancelPreview(db, userId);
  const changes = [...newParts, ...updatedParts.map((part) => part.after)];
  let previewId: string | null = null;
  if (changes.length > 0) {
    previewId = randomUUID();
    db.prepare('INSERT INTO pending_imports (user_id, preview_id, file_name, parts_json) VALUES (?, ?, ?, ?)').run(
      userId,
      previewId,
      fileName,
      JSON.stringify(changes),
    );
  }

  return {
    previewId,
    fileName,
    newParts,
    updatedParts,
    unchangedCount: csv.parts.length - changes.length,
    invalidRows: csv.invalidRows,
    duplicates: csv.duplicates,
  };
}

function isSamePart(a: Part, b: Part): boolean {
  return a.description === b.description && a.listPriceCents === b.listPriceCents && a.stock === b.stock;
}

export function cancelPreview(db: Db, userId: number): void {
  db.prepare('DELETE FROM pending_imports WHERE user_id = ?').run(userId);
}

/**
 * Backs up the parts, then saves the stored preview. Returns null if the preview no longer exists.
 * Everything runs in one transaction: if any step fails, none of it is saved.
 */
export function confirmImport(db: Db, userId: number, previewId: string): LastImport | null {
  return db.transaction(() => {
    const pending = db
      .prepare<[number, string], { fileName: string; partsJson: string }>(
        `SELECT file_name AS fileName, parts_json AS partsJson
         FROM pending_imports WHERE user_id = ? AND preview_id = ?`,
      )
      .get(userId, previewId);
    if (!pending) return null;

    db.exec('DELETE FROM parts_backup; INSERT INTO parts_backup SELECT * FROM parts;');

    // Parts that are not in the file are not touched.
    const savePart = db.prepare(`
      INSERT INTO parts (part_number, description, list_price_cents, stock)
      VALUES (@partNumber, @description, @listPriceCents, @stock)
      ON CONFLICT (part_number) DO UPDATE SET
        description = excluded.description,
        list_price_cents = excluded.list_price_cents,
        stock = excluded.stock
    `);
    for (const part of JSON.parse(pending.partsJson) as Part[]) savePart.run(part);

    const lastImport = { fileName: pending.fileName, importedAt: new Date().toISOString() };
    db.prepare('INSERT OR REPLACE INTO last_import (id, file_name, imported_at) VALUES (1, @fileName, @importedAt)').run(
      lastImport,
    );
    deleteAllPreviews(db);
    return lastImport;
  })();
}

/** Puts the parts back as they were before the last import. Returns false if there is nothing to undo. */
export function undoLastImport(db: Db): boolean {
  return db.transaction(() => {
    if (!getLastImport(db)) return false;
    db.exec(`
      DELETE FROM parts;
      INSERT INTO parts SELECT * FROM parts_backup;
      DELETE FROM parts_backup;
      DELETE FROM last_import;
    `);
    deleteAllPreviews(db);
    return true;
  })();
}

export function listParts(db: Db): Part[] {
  return db
    .prepare<[], Part>(
      `SELECT part_number AS partNumber, description, list_price_cents AS listPriceCents, stock
       FROM parts ORDER BY part_number`,
    )
    .all();
}

export function getLastImport(db: Db): LastImport | null {
  const row = db
    .prepare<[], LastImport>('SELECT file_name AS fileName, imported_at AS importedAt FROM last_import')
    .get();
  return row ?? null;
}

/** Once the parts change, the "before" prices in anyone's open preview are out of date. */
function deleteAllPreviews(db: Db): void {
  db.exec('DELETE FROM pending_imports');
}

/** Finds parts where every search word appears in the part number or description, in any order. */
export function searchParts(db: Db, search: string, limit: number): Part[] {
  const words = search.trim().split(/\s+/);
  // Only the number of conditions depends on the search. The words themselves are passed as
  // parameters, so they cannot change the SQL (SQL injection).
  const conditions = words.map(() => "instr(lower(part_number || ' ' || description), lower(?)) > 0").join(' AND ');
  return db
    .prepare<unknown[], Part>(
      `SELECT part_number AS partNumber, description, list_price_cents AS listPriceCents, stock
       FROM parts WHERE ${conditions} ORDER BY part_number LIMIT ?`,
    )
    .all(...words, limit);
}
