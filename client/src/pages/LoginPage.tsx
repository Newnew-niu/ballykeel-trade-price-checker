import { useState, type FormEvent } from 'react';
import type { CurrentUser } from '../../../shared/types';
import { api, ApiError } from '../api';
import { Message } from '../Message';

interface Props {
  onLogin: (user: CurrentUser) => void;
  initialError: string;
}

export function LoginPage({ onLogin, initialError }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      onLogin(await api<CurrentUser>('/login', { method: 'POST', body: { username, password } }));
    } catch (err) {
      setError((err as ApiError).message);
      setSubmitting(false);
    }
  }

  return (
    <main className="login">
      <form className="card login-card" onSubmit={handleSubmit}>
        <p className="login-brand">Ballykeel Motor Factors</p>
        <h1>Trade Price Checker</h1>
        {error && <Message type="error">{error}</Message>}
        <label htmlFor="username">Username</label>
        <input
          id="username"
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </main>
  );
}
