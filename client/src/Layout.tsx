import type { ReactNode } from 'react';
import type { CurrentUser } from '../../shared/types';
import { Message } from './Message';

interface Props {
  user: CurrentUser;
  onLogOut: () => void;
  error: string;
  children: ReactNode;
}

/** The header and page frame shared by both dashboards. */
export function Layout({ user, onLogOut, error, children }: Props) {
  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <div>
            <strong className="brand">Ballykeel Motor Factors</strong>
            <span className="brand-sub">Trade Price Checker</span>
          </div>
          <div className="account">
            <span>{user.displayName}</span>
            <button type="button" className="button-header" onClick={onLogOut}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="page">
        {error && <Message type="error">{error}</Message>}
        {children}
      </main>
    </>
  );
}
