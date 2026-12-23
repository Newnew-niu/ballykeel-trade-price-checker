import { formatCents } from '../../../shared/money';
import type { DuplicateRow, ImportPreview, InvalidRow } from '../../../shared/types';
import { Message } from '../Message';

const OUTCOME_TEXT: Record<DuplicateRow['outcome'], string> = {
  used: '✓ Will be used',
  ignored: 'Not used',
  invalid: 'Not used (invalid row)',
};

/** Shows everything an import would do, before it is confirmed. */
export function PreviewDetails({ preview }: { preview: ImportPreview }) {
  const { newParts, updatedParts, unchangedCount, invalidRows, duplicates } = preview;
  const priceChanges = updatedParts.filter((p) => p.before.listPriceCents !== p.after.listPriceCents).length;

  return (
    <>
      <p>
        Preview of <strong>{preview.fileName}</strong>. Nothing has been saved yet.
        {preview.previewId && ' Check the details, then press Confirm import at the bottom to save them.'}
      </p>
      <ul>
        <li>New parts: {newParts.length}</li>
        <li>
          Updated parts: {updatedParts.length} ({priceChanges} with a price change)
        </li>
        <li>Unchanged parts: {unchangedCount}</li>
        <li>Invalid rows that will be skipped: {invalidRows.length}</li>
      </ul>
      {!preview.previewId && (
        <Message type="warning">This file would not change anything, so there is nothing to confirm.</Message>
      )}

      {invalidRows.length > 0 && <InvalidRowsTable rows={invalidRows} />}

      {duplicates.length > 0 && (
        <>
          <Message type="warning">
            Some part numbers appear more than once. The last valid row will be used for each. Check that it has the
            right price.
          </Message>
          <div className="table-wrap">
            <table>
              <caption>Duplicate part numbers</caption>
              <thead>
                <tr>
                  <th>Part number</th>
                  <th>Row in file</th>
                  <th>List price in that row</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {duplicates.flatMap((duplicate) =>
                  duplicate.rows.map((row) => (
                    <tr key={row.rowNumber} className={row.outcome === 'used' ? 'row-used' : 'row-unused'}>
                      <td>{duplicate.partNumber}</td>
                      <td>{row.rowNumber}</td>
                      <td>{row.listPrice || '(missing)'}</td>
                      <td>{OUTCOME_TEXT[row.outcome]}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {updatedParts.length > 0 && (
        <div className="table-wrap">
          <table>
            <caption>Updated parts (list prices ex VAT)</caption>
            <thead>
              <tr>
                <th>Part number</th>
                <th>Description</th>
                <th>Current price</th>
                <th>New price</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {updatedParts.map(({ before, after }) => (
                <tr key={after.partNumber}>
                  <td>{after.partNumber}</td>
                  <td>
                    <Change before={before.description} after={after.description} />
                  </td>
                  <td>{formatCents(before.listPriceCents)}</td>
                  <td className={before.listPriceCents === after.listPriceCents ? '' : 'changed'}>
                    {formatCents(after.listPriceCents)}
                  </td>
                  <td>
                    <Change before={String(before.stock)} after={String(after.stock)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {newParts.length > 0 && (
        <div className="table-wrap">
          <table>
            <caption>New parts (list prices ex VAT)</caption>
            <thead>
              <tr>
                <th>Part number</th>
                <th>Description</th>
                <th>List price</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {newParts.map((part) => (
                <tr key={part.partNumber}>
                  <td>{part.partNumber}</td>
                  <td>{part.description}</td>
                  <td>{formatCents(part.listPriceCents)}</td>
                  <td>{part.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** Shows one value, or "old → new" if it changed. */
function Change({ before, after }: { before: string; after: string }) {
  if (before === after) return after;
  return (
    <>
      {before} → <span className="changed">{after}</span>
    </>
  );
}

export function InvalidRowsTable({ rows }: { rows: InvalidRow[] }) {
  return (
    <div className="table-wrap table-error">
      <table>
        <caption>Invalid rows</caption>
        <thead>
          <tr>
            <th>Row in file</th>
            <th>Part number</th>
            <th>What is wrong</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.rowNumber}>
              <td>{row.rowNumber}</td>
              <td>{row.partNumber || '(missing)'}</td>
              <td>{row.reasons.join(' ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
