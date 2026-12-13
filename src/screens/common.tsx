import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BackIcon, CheckIcon } from '../components/Icons';
import { actions } from '../progress/store';

export function PageHead({ title, sub, back }: { title: string; sub?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <header className="page-head">
      {back && <Link className="back" to={back.to}><BackIcon width={18} height={18} /> {back.label}</Link>}
      <h1>{title}</h1>
      {sub && <p className="muted">{sub}</p>}
    </header>
  );
}

export function StatusDot({ state }: { state: 'done' | 'progress' | 'todo' }) {
  return (
    <span className={`status-dot ${state === 'done' ? 'done' : state === 'progress' ? 'progress' : ''}`} aria-hidden="true">
      {state === 'done' && <CheckIcon />}
    </span>
  );
}

/** Remember where the learner was, for Home's "last practised". */
export function useTrackActivity(label: string): void {
  const { pathname } = useLocation();
  useEffect(() => {
    actions.setLastActivity(label, pathname);
  }, [label, pathname]);
}

export const formatMinutes = (sec: number): string => {
  if (sec > 0 && sec < 60) return '<1 min';
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
