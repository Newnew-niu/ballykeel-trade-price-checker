import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { CurrentUser } from '../../shared/types';
import { api, ApiError } from './api';
import { Layout } from './Layout';
import { CustomerPage } from './pages/CustomerPage';
import { LoginPage } from './pages/LoginPage';
import { StaffPage } from './pages/StaffPage';

/**
 * Shows the right page for the logged-in user's role.
 * This is for convenience only: the real access control is on the server.
 */
export function App() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // On page load, ask the server whether we already have a session.
  useEffect(() => {
    api<CurrentUser>('/me')
      .then(setUser)
      .catch((err: ApiError) => {
        if (err.status !== 401) setError(err.message); // 401 just means "not logged in".
      })
      .finally(() => setLoading(false));
  }, []);

  async function logOut() {
    try {
      await api('/logout', { method: 'POST' });
      setUser(null);
      setError('');
    } catch (err) {
      setError((err as ApiError).message);
    }
  }

  if (loading) return <p className="loading">Loading…</p>;

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage onLogin={setUser} initialError={error} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const homePath = user.role === 'staff' ? '/staff' : '/customer';
  return (
    <Layout user={user} onLogOut={logOut} error={error}>
      <Routes>
        {user.role === 'staff' && <Route path="/staff" element={<StaffPage />} />}
        {user.role === 'customer' && <Route path="/customer" element={<CustomerPage discountLevel={user.discountLevel!} />} />}
        <Route path="*" element={<Navigate to={homePath} replace />} />
      </Routes>
    </Layout>
  );
}
