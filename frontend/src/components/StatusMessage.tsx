import type { ReactNode } from 'react';
import './StatusMessage.css';

interface StatusMessageProps {
  children: ReactNode;
  tone?: 'info' | 'error' | 'success' | 'loading';
}
export default function StatusMessage({ children, tone = 'info' }: StatusMessageProps) {
  return <div className={`status-message status-message--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
    <span className={`status-message-icon${tone === 'loading' ? ' status-message-spinner' : ''}`} aria-hidden="true">{tone === 'loading' ? '' : tone === 'error' ? '!' : tone === 'success' ? '✓' : 'i'}</span>
    <div>{children}</div>
  </div>;
}
