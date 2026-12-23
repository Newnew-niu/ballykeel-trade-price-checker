import type { ReactNode } from 'react';

interface Props {
  type: 'error' | 'warning' | 'success';
  children: ReactNode;
}

/** Red, amber or green feedback box. Screen readers announce it when it appears. */
export function Message({ type, children }: Props) {
  return (
    <div className={`message message-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
