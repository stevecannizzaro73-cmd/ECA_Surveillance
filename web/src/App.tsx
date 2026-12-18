import { useEffect, useState } from 'react';
import { Board } from './ui/Board';
import { ComparePage } from './ui/ComparePage';
import type { DesignId } from './ui/TeamCard';

// Navigation par ancre simple (#comparer, #app-b) : fonctionne aussi en fichier local (file://).
type Route = { view: 'compare' } | { view: 'app'; design: DesignId };

const parse = (): Route => {
  const h = window.location.hash.replace('#', '');
  const m = h.match(/^app-([abc])$/i);
  if (m) return { view: 'app', design: m[1].toUpperCase() as DesignId };
  if (h === 'app') return { view: 'app', design: 'B' };
  return { view: 'compare' };
};

export const App = () => {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (h: string) => { window.location.hash = h; };

  if (route.view === 'compare') return <ComparePage onOpen={(d) => go(`app-${d.toLowerCase()}`)} />;
  return (
    <div className="fullscreen">
      <Board key="live" live design={route.design} onDesignChange={(d) => go(`app-${d.toLowerCase()}`)} onOpenCompare={() => go('comparer')} />
    </div>
  );
};
