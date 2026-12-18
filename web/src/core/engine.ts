// Moteur de surveillance : fonctions pures, sans dépendance à l'interface.
// La même logique (et les mêmes jeux de tests) sera reproduite en Kotlin.
import { profileById, thresholdAtMs } from './profiles';
import type { Alarm, JournalEvent, Session, Team, TeamStatus, Wearer } from './types';

/** Capacité provisoire. À confirmer par des essais ergonomiques (REGIS 500 : 3 équipes). */
export const MAX_TEAMS = 6;
export const MAX_WEARERS = 3;
export const DEFAULT_WEARERS = 2;
/** Équipes affichées au démarrage (Steve, 18.12.2026 : une seule suffit). */
export const DEFAULT_TEAMS = 1;

let seq = 0;
export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}_${(seq++).toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export const makeWearer = (name = ''): Wearer => ({ id: uid('w'), name, pressures: [], exitedAt: null });

export const makeTeam = (number: number): Team => ({
  id: uid('team'),
  number,
  label: `Équipe ${number}`,
  wearers: Array.from({ length: DEFAULT_WEARERS }, () => makeWearer()),
  profileId: 'std30',
  radioChannel: '',
  sector: '',
  phase: 'idle',
  engagedAt: null,
  elapsedBaseMs: 0,
  runningSince: null,
  firedThresholds: [],
  alarms: [],
  exitedAt: null
});

export const createSession = (): Session => ({
  version: 1,
  teams: Array.from({ length: DEFAULT_TEAMS }, (_, i) => makeTeam(i + 1)),
  journal: [],
  directory: [],
  speed: 1,
  timeAnomaly: false
});

const log = (s: Session, at: number, team: Team | null, type: JournalEvent['type'], text: string): Session => ({
  ...s,
  journal: [...s.journal, { id: uid('ev'), at, teamLabel: team?.label ?? '—', type, text }]
});

const mapTeam = (s: Session, teamId: string, fn: (t: Team) => Team): Session => ({
  ...s,
  teams: s.teams.map((t) => (t.id === teamId ? fn(t) : t))
});

export const findTeam = (s: Session, teamId: string) => s.teams.find((t) => t.id === teamId);

// ---------------------------------------------------------------- temps

export const isRunning = (t: Team) => t.phase === 'engaged' || t.phase === 'retreat';

export const elapsedMs = (t: Team, now: number, speed: number): number =>
  t.elapsedBaseMs + (t.runningSince !== null ? Math.max(0, now - t.runningSince) * speed : 0);

export const durationMs = (t: Team) => profileById(t.profileId).durationMin * 60_000;

/** Négatif après l'échéance : le décompte continue (comme le REGIS 300). */
export const remainingMs = (t: Team, now: number, speed: number) => durationMs(t) - elapsedMs(t, now, speed);

export const formatClock = (ms: number): string => {
  const neg = ms < 0;
  const total = Math.floor(Math.abs(ms) / 1000);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${neg ? '+' : ''}${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

export const formatTimeOfDay = (epoch: number | null) =>
  epoch === null ? '--:--' : new Date(epoch).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' });

/** Prochaine échéance non encore atteinte. */
export const nextThreshold = (t: Team, now: number, speed: number) => {
  const p = profileById(t.profileId);
  const d = durationMs(t);
  const el = elapsedMs(t, now, speed);
  const upcoming = p.thresholds
    .map((th) => ({ th, at: thresholdAtMs(th, d) }))
    .filter((x) => x.at > el)
    .sort((a, b) => a.at - b.at)[0];
  return upcoming ? { label: upcoming.th.label, inMs: upcoming.at - el } : null;
};

// ---------------------------------------------------------------- états

export const namedWearers = (t: Team) => t.wearers.filter((w) => w.name.trim());
/** Porteurs suivis : avant engagement, les porteurs nommés ; après, tous les porteurs de l'équipe. */
export const listedWearers = (t: Team) => (t.phase === 'idle' ? namedWearers(t) : t.wearers);
/** Porteurs encore engagés (non sortis). */
export const activeWearers = (t: Team) => listedWearers(t).filter((w) => w.exitedAt === null);
/** Nom affiché : le nom saisi, sinon « Porteur N » (engagement possible sans nom, Steve 18.12.2026). */
export const wearerLabel = (t: Team, w: Wearer) => w.name.trim() || `Porteur ${t.wearers.indexOf(w) + 1}`;

/** Pression de départ par défaut (Steve, 18.12.2026), modifiable avant le démarrage. */
export const DEFAULT_START_PRESSURE = 300;
/** En dessous de cette pression de départ, un message annonce la pression (Steve, 18.12.2026). */
export const LOW_START_PRESSURE = 270;
export const isLowStart = (v: number | null | undefined) => v !== null && v !== undefined && v < LOW_START_PRESSURE;
export const lastPressure = (w: Wearer) => w.pressures[w.pressures.length - 1] ?? null;
export const initialPressure = (w: Wearer) => w.pressures.find((p) => p.kind === 'initial') ?? null;

export const openAlarms = (t: Team) => t.alarms.filter((a) => a.resolvedAt === null);
export const unackedAlarms = (t: Team) => t.alarms.filter((a) => a.acknowledgedAt === null && a.resolvedAt === null);

export const teamStatus = (t: Team): TeamStatus => {
  if (t.phase === 'exited') return 'exited';
  if (t.phase === 'idle') return namedWearers(t).length ? 'preparation' : 'available';
  if (unackedAlarms(t).length) return 'alarm';
  if (openAlarms(t).some((a) => a.level === 'critical')) return 'alarm';
  if (t.phase === 'retreat') return 'retreat';
  if (openAlarms(t).length) return 'control';
  return 'engaged';
};

/** Niveau d'alarme le plus élevé encore ouvert (acquitté ou non). */
export const teamAlarmLevel = (t: Team) => {
  const open = openAlarms(t);
  if (open.some((a) => a.level === 'critical')) return 'critical' as const;
  if (open.length) return 'intermediate' as const;
  return null;
};

export const statusLabel: Record<TeamStatus, string> = {
  available: 'Disponible',
  preparation: 'En préparation',
  engaged: 'Engagée',
  control: 'Contrôle attendu',
  alarm: 'Alarme',
  retreat: 'En retrait',
  exited: 'Sortie confirmée'
};

// ---------------------------------------------------------------- équipes

export const canAddTeam = (s: Session) => s.teams.length < MAX_TEAMS;

export const addTeam = (s: Session, now: number): Session => {
  if (!canAddTeam(s)) return s;
  const number = Math.max(0, ...s.teams.map((t) => t.number)) + 1;
  const team = makeTeam(number);
  return log({ ...s, teams: [...s.teams, team] }, now, team, 'team-added', 'Équipe ajoutée');
};

/** Seule une équipe non engagée peut être retirée du tableau. */
export const canRemoveTeam = (t: Team) => t.phase === 'idle' || t.phase === 'exited';

export const removeTeam = (s: Session, teamId: string, now: number): Session => {
  const t = findTeam(s, teamId);
  if (!t || !canRemoveTeam(t)) return s;
  return log({ ...s, teams: s.teams.filter((x) => x.id !== teamId) }, now, t, 'team-removed', 'Équipe retirée du tableau');
};

/** Renvoie le libellé de l'équipe où cette personne est déjà inscrite et non sortie. */
export const duplicateOf = (s: Session, name: string, exceptWearerId?: string): string | null => {
  const key = name.trim().toLocaleLowerCase('fr');
  if (!key) return null;
  for (const t of s.teams) {
    if (t.phase === 'exited') continue;
    for (const w of t.wearers) {
      if (w.id !== exceptWearerId && w.exitedAt === null && w.name.trim().toLocaleLowerCase('fr') === key) return t.label;
    }
  }
  return null;
};

const norm = (n: string) => n.trim().toLocaleLowerCase('fr');

/** Noms présents plusieurs fois dans une liste (même personne inscrite deux fois). */
export const repeatedNames = (names: string[]): Set<string> => {
  const seen = new Set<string>();
  const rep = new Set<string>();
  for (const n of names.map(norm).filter(Boolean)) (seen.has(n) ? rep : seen).add(n);
  return rep;
};

export type WearerInput = { id?: string; name: string; initialPressure: number | null };

/** Met à jour la préparation d'une équipe (avant engagement uniquement). */
export const prepareTeam = (
  s: Session,
  teamId: string,
  input: { wearers: WearerInput[]; profileId: string; radioChannel: string; sector: string },
  now: number
): Session => {
  const t = findTeam(s, teamId);
  if (!t || t.phase !== 'idle') return s;
  const wearers: Wearer[] = input.wearers.slice(0, MAX_WEARERS).map((wi) => ({
    id: wi.id ?? uid('w'),
    name: wi.name.trim(),
    pressures: wi.initialPressure !== null ? [{ value: wi.initialPressure, at: now, kind: 'initial' }] : [],
    exitedAt: null
  }));
  const names = wearers.map((w) => w.name).filter(Boolean);
  const dir = [...s.directory];
  for (const n of names) if (!dir.some((p) => p.name.toLocaleLowerCase('fr') === n.toLocaleLowerCase('fr'))) dir.push({ id: uid('p'), name: n });
  return mapTeam({ ...s, directory: dir }, teamId, (x) => ({
    ...x,
    wearers,
    profileId: input.profileId,
    radioChannel: input.radioChannel,
    sector: input.sector
  }));
};

/**
 * Conditions de démarrage (Steve, 18.12.2026) : la surveillance peut démarrer sans nom.
 * Seuls les doublons de personne bloquent le démarrage.
 */
export const startBlockers = (s: Session, t: Team): string[] => {
  const r: string[] = [];
  if (t.phase !== 'idle') r.push('Équipe déjà engagée');
  const named = namedWearers(t);
  for (const n of repeatedNames(named.map((w) => w.name))) r.push(`Porteur inscrit deux fois dans l’équipe : ${n}`);
  for (const w of named) {
    const dup = duplicateOf(s, w.name, w.id);
    if (dup && dup !== t.label) r.push(`${w.name} est déjà inscrit dans ${dup}`);
  }
  return r;
};

export const startTeam = (s: Session, teamId: string, now: number): Session => {
  const t = findTeam(s, teamId);
  if (!t || startBlockers(s, t).length) return s;
  const p = profileById(t.profileId);
  const next = mapTeam(s, teamId, (x) => ({
    ...x,
    wearers: (namedWearers(x).length ? namedWearers(x) : x.wearers).map((w) =>
      initialPressure(w) ? w : { ...w, pressures: [{ value: DEFAULT_START_PRESSURE, at: now, kind: 'initial' as const }, ...w.pressures] }
    ),
    phase: 'engaged',
    engagedAt: now,
    elapsedBaseMs: 0,
    runningSince: now,
    firedThresholds: [],
    alarms: []
  }));
  const started = findTeam(next, teamId)!;
  const who = started.wearers.map((w) => `${wearerLabel(started, w)} ${initialPressure(w)?.value ?? '—'} bar`).join(', ');
  let out = log(next, now, t, 'engaged', `Engagement démarré — profil ${p.shortName} — ${who}`);
  for (const w of started.wearers) {
    const v = initialPressure(w)?.value;
    if (isLowStart(v)) out = log(out, now, t, 'control', `Pression de départ basse : ${wearerLabel(started, w)} ${v} bar (< ${LOW_START_PRESSURE} bar)`);
  }
  return out;
};

// ---------------------------------------------------------------- alarmes

/** Évalue les seuils. Retourne la session mise à jour et les alarmes nouvellement déclenchées. */
export const tick = (s: Session, now: number): { session: Session; fired: Alarm[] } => {
  const fired: Alarm[] = [];
  let next = s;
  for (const t of s.teams) {
    if (!isRunning(t)) continue;
    const p = profileById(t.profileId);
    const d = durationMs(t);
    const el = elapsedMs(t, now, s.speed);
    const newly = p.thresholds.filter((th) => !t.firedThresholds.includes(th.id) && el >= thresholdAtMs(th, d));
    if (!newly.length) continue;
    const alarms: Alarm[] = newly.map((th) => ({
      id: uid('al'),
      teamId: t.id,
      thresholdId: th.id,
      level: th.level,
      label: th.label,
      triggeredAt: now,
      acknowledgedAt: null,
      resolvedAt: null
    }));
    fired.push(...alarms);
    next = mapTeam(next, t.id, (x) => ({
      ...x,
      firedThresholds: [...x.firedThresholds, ...newly.map((th) => th.id)],
      alarms: [...x.alarms, ...alarms]
    }));
    for (const a of alarms) next = log(next, now, t, 'alarm', `Alarme ${a.level === 'critical' ? 'CRITIQUE' : 'intermédiaire'} : ${a.label}`);
  }
  return { session: next, fired };
};

/** Acquittement = arrêt du signal sonore de CETTE équipe. L'alarme reste ouverte. */
export const acknowledge = (s: Session, teamId: string, now: number): Session => {
  const t = findTeam(s, teamId);
  if (!t || !unackedAlarms(t).length) return s;
  const next = mapTeam(s, teamId, (x) => ({
    ...x,
    alarms: x.alarms.map((a) => (a.acknowledgedAt === null && a.resolvedAt === null ? { ...a, acknowledgedAt: now } : a))
  }));
  return log(next, now, t, 'acknowledged', 'Alarme acquittée (signal sonore arrêté)');
};

/**
 * Contrôle effectué (HYPOTHÈSE H-05) : les alarmes intermédiaires acquittées ne sont
 * résolues que si une pression est saisie pour CHAQUE porteur encore engagé.
 * Un contrôle incomplet est enregistré mais laisse l'équipe en « Contrôle attendu ».
 * L'alarme critique ne se résout qu'à la sortie.
 */
export const recordControl = (s: Session, teamId: string, pressures: Record<string, number | null>, now: number): Session => {
  const t = findTeam(s, teamId);
  if (!t || !isRunning(t)) return s;
  const active = activeWearers(t);
  const given = active.filter((w) => pressures[w.id] !== undefined && pressures[w.id] !== null);
  if (!given.length) return s;
  const complete = given.length === active.length;
  const next = mapTeam(s, teamId, (x) => ({
    ...x,
    wearers: x.wearers.map((w) => {
      const v = pressures[w.id];
      return v !== undefined && v !== null && w.exitedAt === null
        ? { ...w, pressures: [...w.pressures, { value: v, at: now, kind: 'intermediate' as const }] }
        : w;
    }),
    alarms: complete
      ? x.alarms.map((a) => (a.level === 'intermediate' && a.acknowledgedAt !== null && a.resolvedAt === null ? { ...a, resolvedAt: now } : a))
      : x.alarms
  }));
  const txt = active.map((w) => `${wearerLabel(t, w)} ${pressures[w.id] ?? '—'} bar`).join(', ');
  return log(next, now, t, 'control', `Contrôle${complete ? '' : ' incomplet'} : ${txt}`);
};

export const toggleRetreat = (s: Session, teamId: string, now: number): Session => {
  const t = findTeam(s, teamId);
  if (!t || !isRunning(t)) return s;
  const phase = t.phase === 'retreat' ? 'engaged' : 'retreat';
  return log(mapTeam(s, teamId, (x) => ({ ...x, phase })), now, t, 'retreat', phase === 'retreat' ? 'Équipe en retrait' : 'Retrait annulé');
};

/**
 * Sortie d'un ou plusieurs porteurs. L'équipe n'est sortie que lorsque
 * plus aucun porteur n'est engagé.
 */
export const exitWearers = (
  s: Session,
  teamId: string,
  wearerIds: string[],
  finalPressures: Record<string, number | null>,
  now: number
): Session => {
  const t = findTeam(s, teamId);
  if (!t || !isRunning(t) || !wearerIds.length) return s;
  const wearers = t.wearers.map((w) => {
    if (!wearerIds.includes(w.id) || w.exitedAt !== null) return w;
    const v = finalPressures[w.id];
    return {
      ...w,
      exitedAt: now,
      pressures: v !== undefined && v !== null ? [...w.pressures, { value: v, at: now, kind: 'final' as const }] : w.pressures
    };
  });
  const remaining = wearers.filter((w) => w.exitedAt === null);
  const names = t.wearers.filter((w) => wearerIds.includes(w.id)).map((w) => wearerLabel(t, w)).join(', ');
  const el = formatClock(elapsedMs(t, now, s.speed));
  if (remaining.length) {
    return log(mapTeam(s, teamId, (x) => ({ ...x, wearers })), now, t, 'exit-partial', `Sortie partielle : ${names} (${el}). Toujours engagé : ${remaining.map((w) => wearerLabel(t, w)).join(', ')}`);
  }
  const next = mapTeam(s, teamId, (x) => ({
    ...x,
    wearers,
    phase: 'exited',
    elapsedBaseMs: elapsedMs(x, now, s.speed),
    runningSince: null,
    exitedAt: now,
    alarms: x.alarms.map((a) => (a.resolvedAt === null ? { ...a, acknowledgedAt: a.acknowledgedAt ?? now, resolvedAt: now } : a))
  }));
  return log(next, now, t, 'exit', `Sortie confirmée de toute l'équipe : ${names} — durée ${el}`);
};

/** Libère une équipe sortie pour un nouvel engagement (l'historique reste dans le journal). */
export const releaseTeam = (s: Session, teamId: string, now: number): Session => {
  const t = findTeam(s, teamId);
  if (!t || t.phase !== 'exited') return s;
  const fresh = { ...makeTeam(t.number), id: t.id };
  return log(mapTeam(s, teamId, () => fresh), now, t, 'released', 'Équipe libérée pour un nouvel engagement');
};

export const setSpeed = (s: Session, speed: number, now: number): Session => {
  const teams = s.teams.map((t) =>
    t.runningSince !== null ? { ...t, elapsedBaseMs: elapsedMs(t, now, s.speed), runningSince: now } : t
  );
  return log({ ...s, teams, speed }, now, null, 'speed', `Vitesse de démonstration : ×${speed}`);
};

export const markTimeAnomaly = (s: Session, now: number, deltaMs: number): Session =>
  log({ ...s, timeAnomaly: true }, now, null, 'time-anomaly', `Incohérence de l'horloge système détectée (${Math.round(deltaMs / 1000)} s). Vérifier les chronomètres avec un moyen de secours.`);

export const clearTimeAnomaly = (s: Session): Session => ({ ...s, timeAnomaly: false });

// ---------------------------------------------------------------- vue globale

export const engagedCount = (s: Session) => s.teams.filter(isRunning).length;

/** Niveau sonore global : la plus haute alarme non acquittée, toutes équipes confondues. */
export const soundLevel = (s: Session): 'critical' | 'intermediate' | null => {
  const un = s.teams.flatMap(unackedAlarms);
  if (un.some((a) => a.level === 'critical')) return 'critical';
  if (un.length) return 'intermediate';
  return null;
};

export const globalAlarmLevel = (s: Session) => {
  const levels = s.teams.map(teamAlarmLevel);
  if (levels.includes('critical')) return 'critical' as const;
  if (levels.includes('intermediate')) return 'intermediate' as const;
  return null;
};
