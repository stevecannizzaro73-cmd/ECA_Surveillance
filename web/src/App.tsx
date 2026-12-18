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
  if (h === 'comparer') return { view: 'compare' };
  return { view: 'app', design: 'A' };
};

let lastDesign: DesignId = 'A'; // design retenu (D-15)

export const App = () => {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (h: string) => { window.location.hash = h; };

  // L'instance principale reste montée en permanence : le moteur, la persistance et les
  // alarmes continuent pendant la consultation de la page de comparaison.
  const compare = route.view === 'compare';
  const design = route.view === 'app' ? route.design : lastDesign;
  if (route.view === 'app') lastDesign = route.design;
  return (
    <>
      {compare && <ComparePage onOpen={(d) => go(`app-${d.toLowerCase()}`)} onBack={() => go(`app-${design.toLowerCase()}`)} />}
      <div className="fullscreen" hidden={compare}>
        <Board key="live" live design={design} onDesignChange={(d) => go(`app-${d.toLowerCase()}`)} onOpenCompare={() => go('comparer')} onLiveAlarm={compare ? () => go(`app-${design.toLowerCase()}`) : undefined} />
      </div>
    </>
  );
};
