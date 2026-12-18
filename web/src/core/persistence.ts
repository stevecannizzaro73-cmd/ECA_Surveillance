// Persistance locale du prototype (localStorage, écriture synchrone à chaque action).
// Phase 2 : IndexedDB transactionnel. Android : Room (voir docs/architecture.md).
import type { Session } from './types';

const KEY = 'eca-surveillance-proto-v1';

export const loadSession = (): Session | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (!(s && s.version === 1 && Array.isArray(s.teams))) return null;
    // Ancien champ « mission » → canal radio
    // Fonction « retrait » supprimée (Steve, 18.12.2026) : une équipe en retrait reste engagée.
    s.teams = s.teams.map((t) => ({ ...t, phase: (t.phase as string) === 'retreat' ? 'engaged' : t.phase, radioChannel: t.radioChannel ?? (t as unknown as { mission?: string }).mission ?? '' }));
    return s;
  } catch {
    return null;
  }
};

export const saveSession = (s: Session): boolean => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
};

export const clearSession = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* rien */
  }
};
