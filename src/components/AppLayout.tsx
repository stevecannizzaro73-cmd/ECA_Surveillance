import type { PropsWithChildren } from 'react';
import { appInfo } from '../data/appInfo';
import Header from './Header';

type AppLayoutProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  showBack?: boolean;
}>;

export default function AppLayout({ title, subtitle, showBack, children }: AppLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-operation-surface text-slate-950">
      <Header title={title} subtitle={subtitle} showBack={showBack} />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6">
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 text-center text-xs font-black text-slate-500">
        {appInfo.version}
      </footer>
    </div>
  );
}
