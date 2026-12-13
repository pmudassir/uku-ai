import type { ReactNode } from 'react';
import { useMicStatus } from '../audio/hooks';
import { PracticeIcon } from './Icons';
import './components.css';

const COPY: Record<string, { title: string; body: string; action?: string }> = {
  idle: { title: 'Let me listen', body: 'I’ll use your microphone to hear your ukulele. Sound is analysed on this device and never recorded or uploaded.', action: 'Start listening' },
  starting: { title: 'Starting the microphone…', body: 'If your browser asks, choose “Allow”.' },
  denied: {
    title: 'Microphone is blocked',
    body: 'I can’t hear your ukulele without the microphone. Click the lock or mic icon in the address bar, allow the microphone for this site, then try again.',
    action: 'Try again',
  },
  'no-device': { title: 'No microphone found', body: 'Connect a microphone or use a device with a built-in one (most phones and laptops have one), then try again.', action: 'Try again' },
  busy: { title: 'Your microphone is busy', body: 'Another app (a call, a recorder or another tab) may be using it. Close that, then try again.', action: 'Try again' },
  insecure: { title: 'This page needs a secure connection', body: 'Browsers only allow the microphone on https:// pages (or localhost). Open UkuCoach through its https address.' },
  unsupported: { title: 'This browser can’t listen live', body: 'Your browser or device doesn’t allow audio capture here. Please use a recent version of Chrome, Edge, Firefox or Safari.' },
  error: { title: 'The microphone stopped', body: '', action: 'Try again' },
};

/** Renders children only while the mic is live; otherwise explains what's needed, kindly. */
export function MicGate({ children }: { children: ReactNode }) {
  const { status, error, start } = useMicStatus();
  if (status === 'running') return <>{children}</>;
  const c = COPY[status]!;
  return (
    <div className="panel mic-gate">
      <div className="icon-wrap"><PracticeIcon /></div>
      <h2>{c.title}</h2>
      <p className="muted" style={{ marginTop: 6 }}>{status === 'error' && error ? error : c.body}</p>
      {c.action && (
        <button type="button" className="btn primary" style={{ marginTop: 16 }} onClick={() => void start()}>
          {c.action}
        </button>
      )}
    </div>
  );
}
