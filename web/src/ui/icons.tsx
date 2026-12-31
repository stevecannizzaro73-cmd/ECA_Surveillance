import type { TeamStatus } from '../core/types';

type P = { size?: number };
const svg = (size: number, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export const IconAvailable = ({ size = 24 }: P) => svg(size, <circle cx="12" cy="12" r="8" />);
export const IconPreparation = ({ size = 24 }: P) => svg(size, <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></>);
export const IconEngaged = ({ size = 24 }: P) => svg(size, <path d="M7 4l13 8-13 8z" fill="currentColor" />);
export const IconControl = ({ size = 24 }: P) => svg(size, <><circle cx="12" cy="13" r="8" /><path d="M12 13l3-3M9 2h6" /></>);
export const IconAlarm = ({ size = 24 }: P) => svg(size, <><path d="M12 3l10 18H2z" fill="currentColor" stroke="none" /><path d="M12 10v5M12 18v.5" stroke="var(--icon-cut, #fff)" /></>);
export const IconExited = ({ size = 24 }: P) => svg(size, <path d="M4 12l5 5L20 6" />);
export const IconPlus = ({ size = 24 }: P) => svg(size, <path d="M12 5v14M5 12h14" />);
export const IconBell = ({ size = 24 }: P) => svg(size, <><path d="M6 16V11a6 6 0 0112 0v5l2 2H4z" /><path d="M10 21h4" /></>);
export const IconList = ({ size = 24 }: P) => svg(size, <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />);
export const IconGear = ({ size = 24 }: P) => svg(size, <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></>);
export const IconClose = ({ size = 24 }: P) => svg(size, <path d="M6 6l12 12M18 6L6 18" />);
export const IconDocument = ({ size = 24 }: P) => svg(size, <><path d="M6 3h8l4 4v14H6z" /><path d="M9 12h6M9 16h6" /></>);
export const IconMinus = ({ size = 24 }: P) => svg(size, <><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></>);
export const IconSpeaker = ({ size = 24 }: P) => svg(size, <><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M17 8a5 5 0 010 8" /></>);
export const IconVibrate = ({ size = 24 }: P) => svg(size, <><rect x="8" y="3" width="8" height="18" rx="2" /><path d="M4 8v8M20 8v8" /></>);
export const IconFlash = ({ size = 24 }: P) => svg(size, <path d="M13 2L5 14h6l-1 8 8-12h-6z" />);
export const IconBattery = ({ size = 24 }: P) => svg(size, <><rect x="2" y="7" width="18" height="10" rx="2" /><path d="M22 11v2" /></>);

export const StatusIcon = ({ status, size = 24 }: { status: TeamStatus; size?: number }) => {
  switch (status) {
    case 'available': return <IconAvailable size={size} />;
    case 'preparation': return <IconPreparation size={size} />;
    case 'engaged': return <IconEngaged size={size} />;
    case 'control': return <IconControl size={size} />;
    case 'alarm': return <IconAlarm size={size} />;
    case 'exited': return <IconExited size={size} />;
  }
};
