import { useEffect, useState } from 'react';
import type { Customer, DiscountLevel } from '../../../shared/types';
import { api, ApiError } from '../api';
import { Message } from '../Message';
import { filterCustomers } from './filterCustomers';

/** Lists the trade customers, with a search box, and lets staff change their discount level. */
export function CustomerSection() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api<Customer[]>('/staff/customers')
      .then(setCustomers)
      .catch((err: ApiError) => setError(err.message));
  }, []);

  async function changeLevel(customer: Customer, discountLevel: DiscountLevel) {
    setSuccess('');
    setError('');
    try {
      await api(`/staff/customers/${customer.id}`, { method: 'PATCH', body: { discountLevel } });
      setCustomers((current) => current.map((c) => (c.id === customer.id ? { ...c, discountLevel } : c)));
      setSuccess(`${customer.displayName} is now on ${discountLevel}.`);
    } catch (err) {
      setError((err as ApiError).message);
    }
  }

  const matches = filterCustomers(customers, search);

  return (
    <section className="card">
      <h2>Customer discount levels</h2>
      {success && <Message type="success">{success}</Message>}
      {error && <Message type="error">{error}</Message>}
      <label htmlFor="customer-search">Search by name, username or discount level</label>
      <input
        id="customer-search"
        type="search"
        autoComplete="off"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {customers.length > 0 && matches.length === 0 && <p role="status">No customers match your search</p>}
      <div className="table-wrap" hidden={matches.length === 0}>
        <table>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Username</th>
              <th>Discount level</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((customer) => (
              <tr key={customer.id}>
                <td>{customer.displayName}</td>
                <td>{customer.username}</td>
                <td>
                  <select
                    aria-label={`Discount level for ${customer.displayName}`}
                    value={customer.discountLevel}
                    onChange={(event) => changeLevel(customer, event.target.value as DiscountLevel)}
                  >
                    <option value="Bronze">Bronze (10% off)</option>
                    <option value="Silver">Silver (15% off)</option>
                    <option value="Gold">Gold (20% off)</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
