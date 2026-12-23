import { useState, type FormEvent } from 'react';
import { formatCents } from '../../../shared/money';
import type { CustomerSearchResult, DiscountLevel } from '../../../shared/types';
import { api, ApiError } from '../api';
import { Message } from '../Message';

export function CustomerPage({ discountLevel }: { discountLevel: DiscountLevel }) {
  const [search, setSearch] = useState('');
  const [result, setResult] = useState<CustomerSearchResult | null>(null);
  const [error, setError] = useState('');
  const [searching, setSearching] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSearching(true);
    try {
      setResult(await api<CustomerSearchResult>(`/customer/parts?search=${encodeURIComponent(search)}`));
    } catch (err) {
      setResult(null);
      setError((err as ApiError).message);
    }
    setSearching(false);
  }

  return (
    <>
      <h1>Check your trade prices</h1>
      <section className="card">
        <p>
          {/* Staff may change the level while this page is open, so prefer the latest search's level. */}
          Your discount level: <strong>{result?.discountLevel ?? discountLevel}</strong>
        </p>
        <form className="search" onSubmit={handleSubmit}>
          <label htmlFor="search">Part number or description</label>
          <div className="search-row">
            <input
              id="search"
              type="search"
              required
              maxLength={100}
              placeholder="For example: BRK-1042 or brake pads"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button type="submit" disabled={searching}>
              {searching ? 'Searching…' : 'Search'}
            </button>
          </div>
        </form>
        {error && <Message type="error">{error}</Message>}
        {result && <SearchResults result={result} />}
      </section>
    </>
  );
}

function SearchResults({ result }: { result: CustomerSearchResult }) {
  if (result.parts.length === 0) {
    return <Message type="warning">No parts match your search. Check the spelling or try fewer words.</Message>;
  }
  return (
    <>
      {result.hasMore && (
        <Message type="warning">
          Only the first {result.parts.length} matching parts are shown. Add another word to narrow your search.
        </Message>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Part number</th>
              <th>Description</th>
              <th>Your price (ex VAT)</th>
              <th>Stock</th>
            </tr>
          </thead>
          <tbody>
            {result.parts.map((part) => (
              <tr key={part.partNumber}>
                <td>{part.partNumber}</td>
                <td>{part.description}</td>
                <td>
                  <strong>{formatCents(part.yourPriceCents)}</strong>
                </td>
                <td className={part.inStock ? 'in-stock' : 'out-of-stock'}>
                  {part.inStock ? 'In stock' : 'Out of stock'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
