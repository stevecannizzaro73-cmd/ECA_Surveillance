type HeaderProps = {
  title: string;
  subtitle?: string;
  showBack?: boolean;
};

function BackIcon() {
  return (
    <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 24 24" fill="none">
      <path
        d="M15 19l-7-7 7-7"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 0 1-4 0v-.05a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 0 1 0-4h.05A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.05a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 0 1 0 4h-.05A1.7 1.7 0 0 0 19.4 15Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function LogoMark() {
  return (
    <svg viewBox="0 0 96 78" className="h-11 w-12 shrink-0 sm:h-12 sm:w-14" aria-hidden="true">
      <path
        d="M48 6 90 72H6L48 6Z"
        fill="none"
        stroke="#4b4b51"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      <path d="M48 29 67 62H29L48 29Z" fill="#e2001a" />
    </svg>
  );
}

export default function Header({ title, subtitle, showBack = false }: HeaderProps) {
  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
  };

  return (
    <header className="border-b border-slate-200 bg-white/95 text-slate-950 shadow-panel">
      <div className="mx-auto flex min-h-[82px] w-full max-w-6xl items-center gap-3 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:min-h-[92px] sm:px-6 sm:pb-4 sm:pt-[calc(env(safe-area-inset-top)+1rem)] lg:px-8">
        {showBack ? (
          <button
            type="button"
            aria-label="Retour"
            onClick={handleBack}
            className="icon-action"
          >
            <BackIcon />
          </button>
        ) : null}

        <LogoMark />

        <div className="min-w-0 flex-1">
          <h1 className="text-[1.35rem] font-black leading-tight tracking-normal text-slate-950 sm:text-3xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 text-sm font-bold leading-relaxed text-slate-600">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex h-12 w-12 items-center justify-center text-operation-accent" aria-hidden="true">
          <SettingsIcon />
        </div>
      </div>
    </header>
  );
}
