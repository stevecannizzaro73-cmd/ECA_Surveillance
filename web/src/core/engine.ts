// Moteur de surveillance : fonctions pures, sans dépendance à l'interface.
// La même logique (et les mêmes jeux de tests) sera reproduite en Kotlin.
import { profileById, thresholdAtMs } from './profiles';
import type { Alarm, AlarmLevel, AlarmSignal, JournalEvent, Session, Team, TeamStatus, Wearer } from './types';

/** Capacité provisoire. À confirmer par des essais ergonomiques (REGIS 500 : 3 équipes). */
export const MAX_TEAMS = 6;
export const MAX_WEARERS = 3;
export const DEFAULT_WEARERS = 2;
/** Équipes affichées au démarrage (Steve, 18.12.2026 : une seule suffit). */
export const DEFAULT_TEAMS = 1;
/** Rappel tant que l'équipe n'est pas libérée après la fin du temps (Steve, 31.12.2026, D-40). */
export const REMINDER_MS = 2 * 60_000;
export const REMINDER_ID = 'rappel';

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

export const isRunning = (t: Team) => t.phase === 'engaged';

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
/**
 * Porteurs affichés : tous dès qu'un nom est saisi ou que l'équipe est engagée.
 * Un porteur sans nom ne disparaît jamais du suivi (D-39).
 */
export const listedWearers = (t: Team) => (t.phase === 'idle' && !namedWearers(t).length ? [] : t.wearers);
/** Porteurs encore engagés (non sortis). */
export const activeWearers = (t: Team) => listedWearers(t).filter((w) => w.exitedAt === null);
/** Nom affiché : le nom saisi, sinon « Porteur N » (engagement possible sans nom, Steve 18.12.2026). */
export const wearerLabel = (t: Team, w: Wearer) => w.name.trim() || `Porteur ${t.wearers.findIndex((x) => x.id === w.id) + 1}`;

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
  if (t.phase === 'exited') return unackedAlarms(t).length ? 'alarm' : 'exited';
  if (t.phase === 'idle') return namedWearers(t).length ? 'preparation' : 'available';
  if (unackedAlarms(t).length) return 'alarm';
  if (openAlarms(t).some((a) => a.level === 'critical')) return 'alarm';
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

/** Fin du temps (30 min) atteinte et équipe pas encore libérée : des rappels sont dus (D-40). */
export const awaitsRelease = (t: Team) => t.phase !== 'idle' && t.alarms.some((a) => a.level === 'critical');
/** Équipe dont les alarmes doivent être surveillées, écran verrouillé compris. */
export const isWatched = (t: Team) => isRunning(t) || awaitsRelease(t);
/** Départ du prochain rappel : dernier acquittement ou sortie. Null si une alarme sonne encore. */
export const reminderReference = (t: Team): number | null => {
  if (!awaitsRelease(t) || unackedAlarms(t).length) return null;
  const refs = [...t.alarms.filter((a) => a.level === 'critical').map((a) => a.acknowledgedAt), t.exitedAt].filter((x): x is number => x !== null);
  return refs.length ? Math.max(...refs) : null;
};
export const reminderText = (t: Team) =>
  t.phase === 'exited' ? 'Équipe sortie : libérez-la.' : 'Équipe non libérée. Si elle est sortie, confirmez la sortie, puis libérez-la.';

export const statusLabel: Record<TeamStatus, string> = {
  available: 'Disponible',
  preparation: 'En préparation',
  engaged: 'Engagée',
  control: 'Contrôle attendu',
  alarm: 'Alarme',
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
    radioChannel: input.radioChannel.trim(),
    sector: input.sector.trim()
  }));
};

/** Équipe où ce nom est déjà pris, pour un porteur donné. Null si le nom est libre ou vide. */
export const nameConflict = (s: Session, t: Team, wearerId: string, name: string): string | null => {
  if (!norm(name)) return null;
  if (t.wearers.some((w) => w.id !== wearerId && norm(w.name) === norm(name))) return 'cette équipe';
  // Porteur déjà sorti : la personne peut être engagée ailleurs depuis.
  if (t.phase === 'exited' || t.wearers.some((w) => w.id === wearerId && w.exitedAt !== null)) return null;
  const d = duplicateOf(s, name, wearerId);
  return d === t.label ? null : d;
};

/**
 * Inscrit ou corrige le nom d'un porteur, même pendant la surveillance (Steve, 31.12.2026, D-41).
 * Chronomètre, pressions et alarmes ne changent pas. Un nom vide redevient « Porteur N ».
 */
export const renameWearer = (s: Session, teamId: string, wearerId: string, input: string, now: number): Session => {
  const t = findTeam(s, teamId);
  const w = t?.wearers.find((x) => x.id === wearerId);
  const name = input.trim();
  if (!t || !w || w.name === name || nameConflict(s, t, wearerId, name)) return s;
  const directory = !name || s.directory.some((p) => norm(p.name) === norm(name)) ? s.directory : [...s.directory, { id: uid('p'), name }];
  const next = mapTeam({ ...s, directory }, teamId, (x) => ({ ...x, wearers: x.wearers.map((y) => (y.id === wearerId ? { ...y, name } : y)) }));
  if (t.phase === 'idle') return next;
  const after = wearerLabel(findTeam(next, teamId)!, { ...w, name });
  return log(next, now, t, 'renamed', w.name ? `Nom ${name ? 'corrigé' : 'retiré'} : ${w.name} devient ${after}` : `Nom inscrit : ${wearerLabel(t, w)} est ${after}`);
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
    wearers: x.wearers.map((w) =>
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
  for (const t of next.teams) {
    const ref = reminderReference(t);
    if (ref === null || (now - ref) * s.speed < REMINDER_MS) continue;
    const a: Alarm = {
      id: uid('al'), teamId: t.id, thresholdId: REMINDER_ID, level: 'critical', label: reminderText(t),
      triggeredAt: now, acknowledgedAt: null, resolvedAt: null
    };
    fired.push(a);
    // Le rappel précédent est remplacé, l'alarme de fin du temps reste ouverte.
    next = mapTeam(next, t.id, (x) => ({
      ...x,
      alarms: [...x.alarms.map((o) => (o.thresholdId === REMINDER_ID && o.resolvedAt === null ? { ...o, resolvedAt: now } : o)), a]
    }));
    next = log(next, now, t, 'alarm', `Rappel : ${a.label}`);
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

/** Incohérence constatée à l'ouverture (redémarrage ou heure modifiée) : aucun recalage possible. */
export const markClockUnsure = (s: Session, now: number): Session =>
  engagedCount(s) ? log({ ...s, timeAnomaly: true }, now, null, 'time-anomaly', "Incohérence de l'horloge depuis la fermeture de l'app : durées à vérifier avec un moyen de secours.") : s;

/**
 * L'heure de l'appareil a été modifiée de `delta` : les chronomètres sont recalés pour conserver le temps
 * réellement écoulé, et l'anomalie est signalée. À n'utiliser qu'avec une horloge qui continue en veille
 * (APK Android : elapsedRealtime), sinon une mise en veille serait prise pour un changement d'heure.
 */
export const shiftClock = (s: Session, delta: number, now: number): Session => {
  if (!isWatching(s)) return s;
  const mv = (x: number | null) => (x === null ? null : x + delta);
  const teams = s.teams.map((t) => ({
    ...t,
    runningSince: mv(t.runningSince),
    exitedAt: mv(t.exitedAt),
    alarms: t.alarms.map((a) => ({ ...a, triggeredAt: a.triggeredAt + delta, acknowledgedAt: mv(a.acknowledgedAt) }))
  }));
  return log({ ...s, teams, timeAnomaly: true }, now, null, 'time-anomaly', `Heure de l'appareil modifiée de ${Math.round(delta / 1000)} s : chronomètres recalés. Vérifier avec un moyen de secours.`);
};

export const clearTimeAnomaly = (s: Session): Session => ({ ...s, timeAnomaly: false });

// ---------------------------------------------------------------- vue globale

export const engagedCount = (s: Session) => s.teams.filter(isRunning).length;

export const isWatching = (s: Session) => s.teams.some(isWatched);

const signalOrder: AlarmSignal[] = ['first', 'second', 'critical'];
/** Signal à émettre : le plus urgent parmi les alarmes non acquittées, toutes équipes confondues. */
export const alarmSignal = (s: Session): AlarmSignal | null => {
  const ranks = s.teams.flatMap((t) =>
    unackedAlarms(t).map((a) => signalOrder.indexOf(
      profileById(t.profileId).thresholds.find((th) => th.id === a.thresholdId)?.signal ?? (a.level === 'critical' ? 'critical' : 'first')
    ))
  );
  return ranks.length ? signalOrder[Math.max(...ranks)] : null;
};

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

// ---------------------------------------------------------------- notifications de secours

export type PlannedNotification = { title: string; body: string; level: AlarmLevel; at: number };

/**
 * Notifications à programmer dans le système au cas où l'app serait fermée (mêmes règles que l'iPhone).
 * Alarme critique non acquittée : répétée chaque minute pendant 5 min.
 * Alarme de fin acquittée : 5 rappels, toutes les 2 min, tant que l'équipe n'est pas libérée.
 */
export const plannedNotifications = (s: Session, now: number): PlannedNotification[] =>
  s.teams.filter(isWatched).flatMap((t) => {
    const plan = (label: string, level: AlarmLevel, times: number[]): PlannedNotification[] =>
      times.filter((at) => at > now).map((at) => ({
        title: `${level === 'critical' ? 'ALARME CRITIQUE' : 'ALARME'} — ${t.label}`,
        body: `${label} Ouvrir l’app pour répondre.`, level, at
      }));
    const everyMinute = (first: number) => [0, 1, 2, 3, 4, 5].map((k) => first + k * 60_000);
    const out: PlannedNotification[] = [];
    if (isRunning(t)) {
      for (const th of profileById(t.profileId).thresholds.filter((x) => !t.firedThresholds.includes(x.id))) {
        const at = now + (thresholdAtMs(th, durationMs(t)) - elapsedMs(t, now, s.speed)) / s.speed;
        out.push(...plan(`${th.label}.`, th.level, th.level === 'critical' ? everyMinute(at) : [at]));
      }
    }
    const ringing = unackedAlarms(t).filter((a) => a.level === 'critical').pop();
    const ref = reminderReference(t);
    if (ringing) out.push(...plan(ringing.label, 'critical', everyMinute(ringing.triggeredAt)));
    else if (ref !== null) out.push(...plan(reminderText(t), 'critical', [1, 2, 3, 4, 5].map((k) => ref + (k * REMINDER_MS) / s.speed)));
    return out;
  });
