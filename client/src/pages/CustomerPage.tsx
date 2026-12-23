import type { CurrentUser } from '../../../shared/types';

export function CustomerPage({ user }: { user: CurrentUser }) {
  return (
    <>
      <h1>Check your trade prices</h1>
      <section className="card">
        <p>
          Your discount level: <strong>{user.discountLevel}</strong>
        </p>
        <p>Part search will appear here in Stage 3.</p>
      </section>
    </>
  );
}
