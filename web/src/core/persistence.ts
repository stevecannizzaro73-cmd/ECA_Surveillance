// Persistance locale (localStorage, écriture synchrone à chaque action).
// Android natif (phase 3) : Room (voir docs/architecture.md).
import { acceptance, acceptedAt } from './declarationJuridique';
import type { Session } from './types';

/** Mode normal et mode démo sont enregistrés séparément : les données fictives ne se mélangent jamais aux autres (D-35). */
const key = (demo: boolean) => (demo ? 'eca-surveillance-demo-v1' : 'eca-surveillance-proto-v1');
const DEMO_FLAG = 'eca-mode-demo';

/** Repères d'horloge au moment de l'enregistrement (APK Android) : détection d'une incohérence au retour. */
export type ClockRef = { mono: number; offset: number };
export type Loaded = { session: Session | null; clock: ClockRef | null; unreadable: boolean };

/** Vrai si l'heure a changé app fermée, ou si l'appareil a redémarré : la durée affichée est alors incertaine. */
export const clockChanged = (saved: ClockRef, current: ClockRef) =>
  current.mono < saved.mono || Math.abs(current.offset - saved.offset) > 5000;

export const loadSession = (demo: boolean): Loaded => {
  const none: Loaded = { session: null, clock: null, unreadable: false };
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key(demo));
    if (!raw) return none;
    const { clock, ...s } = JSON.parse(raw) as Session & { clock?: ClockRef };
    if (s.version !== 1 || !Array.isArray(s.teams)) throw new Error('format inconnu');
    // Ancien champ « mission » → canal radio
    // Fonction « retrait » supprimée (Steve, 18.12.2026) : une équipe en retrait reste engagée.
    s.teams = s.teams.map((t) => ({ ...t, phase: (t.phase as string) === 'retreat' ? 'engaged' : t.phase, radioChannel: t.radioChannel ?? (t as unknown as { mission?: string }).mission ?? '' }));
    return { session: s, clock: clock ?? null, unreadable: false };
  } catch {
    if (raw === null) return none;
    // Jamais de perte silencieuse : les données illisibles sont mises de côté et signalées.
    try { localStorage.setItem(`${key(demo)}-illisible-${Date.now()}`, raw); localStorage.removeItem(key(demo)); } catch { /* signalé de toute façon */ }
    return { ...none, unreadable: true };
  }
};

export const saveSession = (s: Session, demo: boolean, clock: ClockRef | null = null): boolean => {
  try {
    localStorage.setItem(key(demo), JSON.stringify(clock ? { ...s, clock } : s));
    return true;
  } catch {
    return false;
  }
};

export const loadDemoMode = (): boolean => {
  try { return localStorage.getItem(DEMO_FLAG) === '1'; } catch { return false; }
};
export const saveDemoMode = (on: boolean) => {
  try { localStorage.setItem(DEMO_FLAG, on ? '1' : '0'); } catch { /* le mode sera à réactiver */ }
};

/**
 * Jusqu'à la V0.0.8, des chronomètres accélérés étaient enregistrés avec les données normales :
 * ils passent en mode démo. Renvoie vrai si les données étaient illisibles.
 */
export const moveAcceleratedSession = (): boolean => {
  const { session, clock, unreadable } = loadSession(false);
  if (session && session.speed !== 1 && saveSession(session, true, clock)) {
    try { localStorage.removeItem(key(false)); } catch { /* rien */ }
    if (session.teams.some((t) => t.phase === 'engaged')) saveDemoMode(true);
  }
  return unreadable;
};

/**
 * Essais que seul l'utilisateur peut constater, confirmés sur CET appareil (D-42).
 * L'identifiant de l'appareil est enregistré avec la date : des données copiées ailleurs ne valent pas essai.
 */
export type Trial = 'silencieux' | 'ecran-verrouille';
export const loadTrial = (t: Trial, device: string): number | null => {
  try {
    const [d, at] = (localStorage.getItem(`eca-essai-${t}`) ?? '').split('|');
    return device && d === device && Number(at) > 0 ? Number(at) : null;
  } catch { return null; }
};
export const saveTrial = (t: Trial, device: string, at: number | null) => {
  try {
    if (at === null || !device) localStorage.removeItem(`eca-essai-${t}`);
    else localStorage.setItem(`eca-essai-${t}`, `${device}|${at}`);
  } catch { /* reste « À vérifier » */ }
};

/** Accord sur la déclaration juridique (D-47), hors des données de session : effacer les équipes le conserve. */
const ACCEPTED_KEY = 'eca-declaration-acceptee';
export const loadAcceptance = (): number | null => {
  try { return acceptedAt(localStorage.getItem(ACCEPTED_KEY)); } catch { return null; }
};
export const saveAcceptance = (at: number) => {
  try { localStorage.setItem(ACCEPTED_KEY, acceptance(at)); } catch { /* sera redemandé au prochain lancement */ }
};

/** Réglages activés par défaut (flash, vibreur : demande de Steve, D-36). */
export const loadSwitch = (name: 'flash' | 'vibreur'): boolean => {
  try { return localStorage.getItem(`eca-${name}`) !== '0'; } catch { return true; }
};
export const saveSwitch = (name: 'flash' | 'vibreur', on: boolean) => {
  try { localStorage.setItem(`eca-${name}`, on ? '1' : '0'); } catch { /* rien */ }
};
