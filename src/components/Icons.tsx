import type { SVGProps } from 'react';

const base = (props: SVGProps<SVGSVGElement>) => ({
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  'aria-hidden': true, ...props,
});

export const HomeIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" /></svg>;
export const LearnIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z" /><path d="M12 6v13.5" /></svg>;
export const SongsIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>;
export const PracticeIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>;
export const ProgressIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 20h16M7 16v-4M12 16V8M17 16v-7" /></svg>;
export const SettingsIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>;
export const BackIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="m15 18-6-6 6-6" /></svg>;
export const ChevronIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="m9 18 6-6-6-6" /></svg>;
export const CheckIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)} strokeWidth={2.6}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
export const SpeakerIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>;
export const TunerIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 16a8 8 0 0 1 16 0" /><path d="m12 16 3.5-5" /><circle cx="12" cy="16" r="1" /></svg>;
export const ChordIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9.7 3v18M14.3 3v18M5 9h14M5 15h14" /></svg>;
export const SwitchIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 8h13l-3-3M20 16H7l3 3" /></svg>;
export const StrumIcon = (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M7 4v14l-3-3M7 18l3-3M17 20V6l-3 3M17 6l3 3" /></svg>;

export const BrandMark = () => (
  <svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="var(--ink)" />
    <ellipse cx="27" cy="40" rx="14" ry="13" fill="var(--accent)" />
    <ellipse cx="27" cy="27" rx="10" ry="9" fill="var(--accent)" />
    <circle cx="27" cy="36" r="4.5" fill="var(--ink)" />
    <rect x="33" y="12" width="5" height="22" rx="2" transform="rotate(35 35 23)" fill="var(--paper)" />
  </svg>
);
