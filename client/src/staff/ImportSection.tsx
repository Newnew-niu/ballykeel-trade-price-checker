import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ImportPreview, InvalidRow, LastImport } from '../../../shared/types';
import { api, ApiError } from '../api';
import { Message } from '../Message';
import { InvalidRowsTable, PreviewDetails } from './PreviewDetails';

interface Props {
  /** Called after an import or undo, so the price list on the page can refresh. */
  onPartsChanged: () => void;
}

/** Upload, preview, confirm or cancel, and undo. */
export function ImportSection({ onPartsChanged }: Props) {
  const section = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [lastImport, setLastImport] = useState<LastImport | null>(null);
  const [askingToUndo, setAskingToUndo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [rejectedRows, setRejectedRows] = useState<InvalidRow[]>([]);

  useEffect(() => {
    api<LastImport | null>('/staff/import/last')
      .then(setLastImport)
      .catch((err: ApiError) => setError(err.message));
  }, []);

  /** Clears old messages, runs one action, and shows its error if it fails. */
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setSuccess('');
    setError('');
    setRejectedRows([]);
    try {
      await action();
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.message);
      setRejectedRows((apiError.data as { invalidRows?: InvalidRow[] } | null)?.invalidRows ?? []);
    }
    setBusy(false);
    section.current?.scrollIntoView(); // The result appears at the top, which may be off screen.
  }

  function upload(event: FormEvent) {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) return;
    run(async () => {
      const form = new FormData();
      form.append('file', file);
      setPreview(await api<ImportPreview>('/staff/import/preview', { method: 'POST', body: form }));
      setAskingToUndo(false);
    });
  }

  function confirm() {
    run(async () => {
      const previewId = preview?.previewId;
      setPreview(null); // A failed preview cannot be confirmed again; staff must upload again.
      setLastImport(await api<LastImport>('/staff/import/confirm', { method: 'POST', body: { previewId } }));
      onPartsChanged();
      setSuccess('Import complete. You can see the updated parts under "Current price list" below.');
    });
  }

  function cancel() {
    run(async () => {
      await api('/staff/import/cancel', { method: 'POST' });
      setPreview(null);
      setSuccess('Import cancelled. Nothing was changed.');
    });
  }

  function undo() {
    run(async () => {
      setAskingToUndo(false);
      await api('/staff/import/undo', { method: 'POST' });
      setLastImport(null);
      onPartsChanged();
      setSuccess('Import undone. The price list is back to how it was before that import.');
    });
  }

  return (
    <section className="card" ref={section}>
      <h2>Import price list</h2>
      {success && <Message type="success">{success}</Message>}
      {error && <Message type="error">{error}</Message>}
      {rejectedRows.length > 0 && <InvalidRowsTable rows={rejectedRows} />}

      {preview ? (
        <>
          <PreviewDetails preview={preview} />
          <div className="actions">
            <button type="button" onClick={confirm} disabled={busy || !preview.previewId}>
              Confirm import
            </button>
            <button type="button" className="button-secondary" onClick={cancel} disabled={busy}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <form onSubmit={upload}>
            <label htmlFor="csv-file">CSV file</label>
            <input id="csv-file" type="file" accept=".csv" ref={fileInput} required aria-describedby="csv-help" />
            <p id="csv-help" className="hint">
              The first row must be: part_number,description,list_price,stock. You will see a preview before anything
              changes.
            </p>
            <button type="submit" disabled={busy}>
              {busy ? 'Please wait…' : 'Upload and preview'}
            </button>
          </form>

          <div className="undo">
            <p>
              {lastImport
                ? `Last import: ${lastImport.fileName}, ${new Date(lastImport.importedAt).toLocaleString('en-IE')}`
                : 'There is no import to undo.'}
            </p>
            {askingToUndo && lastImport ? (
              <Message type="warning">
                <p>
                  Undo the import of <strong>{lastImport.fileName}</strong>? All parts, prices and stock will go back to
                  how they were before it. Customer discount levels will not change.
                </p>
                <div className="actions">
                  <button type="button" onClick={undo} disabled={busy}>
                    Yes, undo it
                  </button>
                  <button type="button" className="button-secondary" onClick={() => setAskingToUndo(false)}>
                    No, keep it
                  </button>
                </div>
              </Message>
            ) : (
              <button
                type="button"
                className="button-secondary"
                onClick={() => setAskingToUndo(true)}
                disabled={busy || !lastImport}
              >
                Undo last import
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
