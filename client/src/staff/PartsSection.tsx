import { useEffect, useState } from 'react';
import { formatCents } from '../../../shared/money';
import type { Part } from '../../../shared/types';
import { api, ApiError } from '../api';
import { Message } from '../Message';

/** Shows the saved parts. Loads them again whenever refreshKey changes. */
export function PartsSection({ refreshKey }: { refreshKey: number }) {
  const [parts, setParts] = useState<Part[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Part[]>('/staff/parts')
      .then((loaded) => {
        setParts(loaded);
        setError('');
      })
      .catch((err: ApiError) => setError(err.message));
  }, [refreshKey]);

  return (
    <section className="card">
      <h2>Current price list{parts && ` (${parts.length} parts)`}</h2>
      {error && <Message type="error">{error}</Message>}
      {parts?.length === 0 && <p>No parts are saved yet. Upload a CSV file above, then press Confirm import.</p>}
      {parts && parts.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Part number</th>
                <th>Description</th>
                <th>List price (ex VAT)</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((part) => (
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
    </section>
  );
}
