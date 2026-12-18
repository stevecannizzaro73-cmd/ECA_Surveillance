import type { Profile, Threshold } from './types';

// Seuils documentés par Dräger pour le REGIS 500 (fiche produit 9041428) :
// alarmes à 1/3 et 2/3 (signalées via le répétiteur), alarme supplémentaire
// à mi-temps et à 10, 5 et 0 minutes restantes. Signal continu à la fin.
// NON VALIDÉ pour la doctrine vaudoise : à confirmer (questions Q-05, Q-06).
export const regis500Thresholds: Threshold[] = [
  { id: 't13', kind: 'fraction', value: 1 / 3, level: 'intermediate', label: '1/3 du temps écoulé' },
  { id: 't12', kind: 'fraction', value: 1 / 2, level: 'intermediate', label: 'Mi-temps' },
  { id: 't23', kind: 'fraction', value: 2 / 3, level: 'intermediate', label: '2/3 du temps écoulé' },
  { id: 'r10', kind: 'remaining', value: 10, level: 'intermediate', label: '10 min restantes' },
  { id: 'r5', kind: 'remaining', value: 5, level: 'intermediate', label: '5 min restantes' },
  { id: 'r0', kind: 'remaining', value: 0, level: 'critical', label: 'Fin du temps de surveillance' }
];

export const profiles: Profile[] = [
  {
    id: 'std25',
    name: 'Standard / courte durée',
    shortName: '25 min',
    apparatus: 'APR circuit ouvert (fiche rouge)',
    durationMin: 25,
    thresholds: regis500Thresholds,
    source: 'Fiche de codage rouge REGIS 500 (R 54 996), valeur fabricant',
    validated: false
  },
  {
    id: 'long120',
    name: 'Longue durée / circuit fermé',
    shortName: '120 min',
    apparatus: 'APR longue durée ou circuit fermé (fiche bleue)',
    durationMin: 120,
    thresholds: regis500Thresholds,
    source: 'Fiche de codage bleue REGIS 500 (R 54 997), valeur fabricant',
    validated: false
  }
];

export const profileById = (id: string): Profile => profiles.find((p) => p.id === id) ?? profiles[0];

/** Temps écoulé (ms) auquel un seuil se déclenche. */
export const thresholdAtMs = (t: Threshold, durationMs: number): number =>
  t.kind === 'fraction' ? Math.round(durationMs * t.value) : durationMs - t.value * 60_000;
