import type { AlarmSignal, Profile, Threshold } from './types';

/**
 * Rythme des alarmes, en secondes RÉELLES même en mode démo (Steve, 31.12.2026, D-37).
 * Même texte et mêmes règles que l'app iPhone (AlarmSignal, ios/ECASurveillance/Core/Modele.swift).
 */
export const signalRules: Record<AlarmSignal, { periodMs: number; rule: string; ending: string }> = {
  first: { periodMs: 4000, rule: 'Sonne toutes les 4 secondes', ending: 'jusqu’à l’acquittement, puis contrôle des pressions.' },
  second: { periodMs: 2000, rule: 'Sonne toutes les 2 secondes', ending: 'jusqu’à l’acquittement, puis contrôle des pressions.' },
  critical: { periodMs: 850, rule: 'Sonne en continu', ending: 'jusqu’à l’acquittement, puis rappel toutes les 2 minutes tant que l’équipe n’est pas libérée.' }
};

// Seuils documentés par Dräger pour le REGIS 500 (fiche produit 9041428) :
// alarmes à 1/3 et 2/3 (signalées via le répétiteur), alarme supplémentaire
// à mi-temps et à 10, 5 et 0 minutes restantes. Signal continu à la fin.
// NON VALIDÉ pour la doctrine vaudoise : à confirmer (questions Q-05, Q-06).
export const regis500Thresholds: Threshold[] = [
  { id: 't13', kind: 'fraction', value: 1 / 3, level: 'intermediate', signal: 'first', label: '1/3 du temps écoulé' },
  { id: 't12', kind: 'fraction', value: 1 / 2, level: 'intermediate', signal: 'first', label: 'Mi-temps' },
  { id: 't23', kind: 'fraction', value: 2 / 3, level: 'intermediate', signal: 'first', label: '2/3 du temps écoulé' },
  { id: 'r10', kind: 'remaining', value: 10, level: 'intermediate', signal: 'first', label: '10 min restantes' },
  { id: 'r5', kind: 'remaining', value: 5, level: 'intermediate', signal: 'first', label: '5 min restantes' },
  { id: 'r0', kind: 'remaining', value: 0, level: 'critical', signal: 'critical', label: 'Fin du temps de surveillance' }
];

// Profil Standard fourni par Steve (18.12.2026) : alarmes à 10, 20 et 30 minutes.
// Lecture retenue : 10' et 20' = alarmes intermédiaires (contrôle), 30' = fin du temps de
// surveillance (alarme critique, décompte négatif ensuite). À confirmer (Q-06).
export const standardThresholds: Threshold[] = [
  { id: 'e10', kind: 'elapsed', value: 10, level: 'intermediate', signal: 'first', label: '10 min écoulées' },
  { id: 'e20', kind: 'elapsed', value: 20, level: 'intermediate', signal: 'second', label: '20 min écoulées' },
  { id: 'r0', kind: 'remaining', value: 0, level: 'critical', signal: 'critical', label: 'Fin du temps de surveillance (30 min)' }
];

export const profiles: Profile[] = [
  {
    id: 'std30',
    name: 'Standard',
    shortName: '30 min',
    apparatus: 'APR circuit ouvert',
    durationMin: 30,
    thresholds: standardThresholds,
    source: 'Temps fournis par Steve le 18.12.2026 (10, 20, 30 min) — validation formelle à confirmer',
    validated: false
  }
  // Profil longue durée (120 min) retiré : non utilisé (Steve, 18.12.2026).
  // Seuils REGIS 500 (regis500Thresholds) conservés pour la comparaison documentaire.
];

/** Un identifiant inconnu (ex. ancien profil enregistré) retombe sur le profil Standard. */
export const profileById = (id: string): Profile => profiles.find((p) => p.id === id) ?? profiles[0];

/** Temps écoulé (ms) auquel un seuil se déclenche. */
export const thresholdAtMs = (t: Threshold, durationMs: number): number =>
  t.kind === 'elapsed'
    ? t.value * 60_000
    : t.kind === 'fraction'
      ? Math.round(durationMs * t.value)
      : durationMs - t.value * 60_000;
