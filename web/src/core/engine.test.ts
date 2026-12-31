import { describe, expect, it } from 'vitest';
import {
  activeWearers,
  alarmSignal,
  isWatching,
  lastPressure,
  listedWearers,
  openAlarms,
  plannedNotifications,
  REMINDER_ID,
  renameWearer,
  shiftClock,
  acknowledge,
  addTeam,
  createSession,
  elapsedMs,
  exitWearers,
  formatClock,
  initialPressure,
  isLowStart,
  wearerLabel,
  MAX_TEAMS,
  prepareTeam,
  recordControl,
  releaseTeam,
  remainingMs,
  removeTeam,
  setSpeed,
  soundLevel,
  startBlockers,
  startTeam,
  teamStatus,
  tick
} from './engine';
import { clockChanged } from './persistence';
import { profiles, signalRules } from './profiles';
import type { Session } from './types';

const T0 = 1_000_000;
const MIN = 60_000;

const two = () => addTeam(createSession(), T0);

const prepared = (s: Session, idx: number, names = ['Muller', 'Rochat']) =>
  prepareTeam(
    s,
    s.teams[idx].id,
    { wearers: names.map((n) => ({ name: n, initialPressure: 300 })), profileId: 'std30', radioChannel: 'Extinction', sector: 'Rez' },
    T0
  );

describe('équipes', () => {
  it('démarre avec une seule équipe disponible', () => {
    const s = createSession();
    expect(s.teams).toHaveLength(1);
    expect(s.teams.map(teamStatus)).toEqual(['available']);
  });

  it('ajoute des équipes jusqu’à la capacité maximale', () => {
    let s = createSession();
    for (let i = 0; i < 10; i++) s = addTeam(s, T0);
    expect(s.teams).toHaveLength(MAX_TEAMS);
    expect(s.teams[2].label).toBe('Équipe 3');
  });

  it('refuse de retirer une équipe engagée', () => {
    let s = prepared(two(), 0);
    s = startTeam(s, s.teams[0].id, T0);
    expect(removeTeam(s, s.teams[0].id, T0).teams).toHaveLength(2);
  });
});

describe('démarrage', () => {
  it('démarre sans nom ni saisie : porteurs anonymes à 300 bar', () => {
    let s = createSession();
    expect(startBlockers(s, s.teams[0])).toEqual([]);
    s = startTeam(s, s.teams[0].id, T0);
    const t = s.teams[0];
    expect(t.phase).toBe('engaged');
    expect(t.wearers.map((w) => wearerLabel(t, w))).toEqual(['Porteur 1', 'Porteur 2']);
    expect(t.wearers.map((w) => initialPressure(w)?.value)).toEqual([300, 300]);
  });

  it('pression de départ basse (< 270 bar) annoncée dans le journal', () => {
    let s = createSession();
    s = prepareTeam(s, s.teams[0].id, { wearers: [{ name: 'Muller', initialPressure: 260 }], profileId: 'std30', radioChannel: '', sector: '' }, T0);
    s = startTeam(s, s.teams[0].id, T0);
    expect(s.journal.some((e) => /Pression de départ basse : Muller 260 bar/.test(e.text))).toBe(true);
    expect(isLowStart(270)).toBe(false);
    expect(isLowStart(269)).toBe(true);
  });

  it('empêche le double engagement d’une même personne', () => {
    let s = prepared(two(), 0, ['Muller']);
    s = startTeam(s, s.teams[0].id, T0);
    s = prepared(s, 1, ['muller ']);
    expect(startBlockers(s, s.teams[1]).join()).toMatch(/déjà inscrit dans Équipe 1/);
  });

  it('refuse la même personne deux fois dans une équipe', () => {
    const s = prepared(createSession(), 0, ['Muller', ' muller']);
    expect(startBlockers(s, s.teams[0]).join()).toMatch(/inscrit deux fois/);
    expect(startTeam(s, s.teams[0].id, T0).teams[0].phase).toBe('idle');
  });

  it('chronomètres indépendants par équipe', () => {
    let s = prepared(prepared(two(), 0), 1, ['Favre']);
    s = startTeam(s, s.teams[0].id, T0);
    s = startTeam(s, s.teams[1].id, T0 + 5 * MIN);
    const now = T0 + 10 * MIN;
    expect(elapsedMs(s.teams[0], now, 1)).toBe(10 * MIN);
    expect(elapsedMs(s.teams[1], now, 1)).toBe(5 * MIN);
  });
});

describe('alarmes (profil Standard : 10, 20, 30 min)', () => {
  const engaged = () => {
    const s = prepared(createSession(), 0);
    return startTeam(s, s.teams[0].id, T0);
  };

  it('déclenche à 10 min et pas avant, puis à 20 min', () => {
    let { session, fired } = tick(engaged(), T0 + 10 * MIN - 1000);
    expect(fired).toHaveLength(0);
    ({ session, fired } = tick(session, T0 + 10 * MIN));
    expect(fired.map((a) => a.thresholdId)).toEqual(['e10']);
    expect(fired[0].level).toBe('intermediate');
    expect(tick(session, T0 + 20 * MIN).fired.map((a) => a.thresholdId)).toEqual(['e20']);
    expect(teamStatus(session.teams[0])).toBe('alarm');
    expect(soundLevel(session)).toBe('intermediate');
  });

  it('ne redéclenche pas une alarme déjà émise', () => {
    const a = tick(engaged(), T0 + 11 * MIN).session;
    expect(tick(a, T0 + 11 * MIN + 1000).fired).toHaveLength(0);
  });

  it('acquittement : arrête le son, l’équipe passe en contrôle attendu', () => {
    let s = tick(engaged(), T0 + 11 * MIN).session;
    s = acknowledge(s, s.teams[0].id, T0 + 11 * MIN);
    expect(soundLevel(s)).toBeNull();
    expect(teamStatus(s.teams[0])).toBe('control');
    const [a, b] = s.teams[0].wearers;
    expect(recordControl(s, s.teams[0].id, {}, T0 + 10 * MIN)).toBe(s); // contrôle vide : rien
    s = recordControl(s, s.teams[0].id, { [a.id]: 220 }, T0 + 10 * MIN);
    expect(teamStatus(s.teams[0])).toBe('control'); // contrôle incomplet
    s = recordControl(s, s.teams[0].id, { [a.id]: 220, [b.id]: 210 }, T0 + 10 * MIN);
    expect(teamStatus(s.teams[0])).toBe('engaged');
  });

  it('fin du temps : alarme critique qui reste visible après acquittement, décompte négatif', () => {
    let s = tick(engaged(), T0 + 30 * MIN).session;
    expect(soundLevel(s)).toBe('critical');
    s = acknowledge(s, s.teams[0].id, T0 + 30 * MIN);
    expect(soundLevel(s)).toBeNull();
    expect(teamStatus(s.teams[0])).toBe('alarm');
    expect(formatClock(remainingMs(s.teams[0], T0 + 32 * MIN, 1))).toBe('+02:00');
    expect(s.teams[0].phase).toBe('engaged');
  });

  it('l’acquittement d’une équipe ne coupe pas l’alarme critique d’une autre', () => {
    let s = prepared(prepared(two(), 0), 1, ['Favre']);
    s = startTeam(s, s.teams[0].id, T0);
    s = startTeam(s, s.teams[1].id, T0 + 20 * MIN);
    s = tick(s, T0 + 30 * MIN).session; // équipe 1 : fin (critique), équipe 2 : 10 min écoulées
    s = acknowledge(s, s.teams[1].id, T0 + 30 * MIN);
    expect(soundLevel(s)).toBe('critical');
  });
});

describe('sortie', () => {
  it('sortie partielle : l’équipe reste engagée tant qu’un porteur est dedans', () => {
    let s = prepared(createSession(), 0);
    s = startTeam(s, s.teams[0].id, T0);
    const [a, b] = s.teams[0].wearers;
    s = exitWearers(s, s.teams[0].id, [a.id], { [a.id]: 120 }, T0 + 10 * MIN);
    expect(s.teams[0].phase).toBe('engaged');
    s = exitWearers(s, s.teams[0].id, [b.id], {}, T0 + 12 * MIN);
    expect(teamStatus(s.teams[0])).toBe('exited');
    expect(elapsedMs(s.teams[0], T0 + 60 * MIN, 1)).toBe(12 * MIN);
  });

  it('la sortie résout les alarmes ouvertes ; un porteur sorti peut être réengagé', () => {
    let s = prepared(two(), 0, ['Muller']);
    s = startTeam(s, s.teams[0].id, T0);
    s = tick(s, T0 + 31 * MIN).session;
    s = exitWearers(s, s.teams[0].id, [s.teams[0].wearers[0].id], {}, T0 + 32 * MIN);
    expect(soundLevel(s)).toBeNull();
    s = releaseTeam(s, s.teams[0].id, T0 + 33 * MIN);
    expect(teamStatus(s.teams[0])).toBe('available');
    s = prepared(s, 1, ['Muller']);
    expect(startBlockers(s, s.teams[1])).toEqual([]);
    expect(s.journal.some((e) => e.type === 'exit')).toBe(true);
  });
});

describe('vitesse de démonstration', () => {
  it('rebase le temps accumulé sans saut', () => {
    let s = prepared(createSession(), 0);
    s = startTeam(s, s.teams[0].id, T0);
    s = setSpeed(s, 10, T0 + MIN);
    expect(elapsedMs(s.teams[0], T0 + MIN, s.speed)).toBe(MIN);
    expect(elapsedMs(s.teams[0], T0 + 2 * MIN, s.speed)).toBe(11 * MIN);
  });
});

// Mêmes cas que ios/Tests/EngineTests.swift : les deux apps doivent réagir à l'identique.
describe('identique à l’app iPhone', () => {
  const engaged = () => {
    const s = prepared(createSession(), 0);
    return startTeam(s, s.teams[0].id, T0);
  };

  it('un seul nom saisi : l’autre porteur est « Porteur 2 » et reste suivi', () => {
    let s = prepared(createSession(), 0, ['Muller', '']);
    expect(listedWearers(s.teams[0])).toHaveLength(2);
    s = startTeam(s, s.teams[0].id, T0);
    const t = s.teams[0];
    expect(t.wearers.map((w) => wearerLabel(t, w))).toEqual(['Muller', 'Porteur 2']);
    expect(activeWearers(t)).toHaveLength(2);
    s = exitWearers(s, t.id, [t.wearers[0].id], {}, T0 + MIN);
    expect(s.teams[0].phase).toBe('engaged');
    expect(wearerLabel(s.teams[0], s.teams[0].wearers[1])).toBe('Porteur 2');
  });

  it('nom saisi sur la 2e ligne : l’autre est « Porteur 1 »', () => {
    const s = prepared(createSession(), 0, ['', 'Muller']);
    expect(listedWearers(s.teams[0]).map((w) => wearerLabel(s.teams[0], w))).toEqual(['Porteur 1', 'Muller']);
  });

  it('nom inscrit pendant la surveillance : chronomètre, pressions et alarmes inchangés', () => {
    let s = createSession();
    s = startTeam(s, s.teams[0].id, T0);
    s = tick(s, T0 + 10 * MIN).session;
    const before = s.teams[0];
    const [a, b] = before.wearers;
    s = renameWearer(s, before.id, b.id, ' Rochat ', T0 + 11 * MIN);
    const t = s.teams[0];
    expect(t.wearers.map((w) => wearerLabel(t, w))).toEqual(['Porteur 1', 'Rochat']);
    expect({ ...t, wearers: before.wearers }).toEqual(before);
    expect(t.wearers[1].pressures).toEqual(b.pressures);
    expect(s.journal[s.journal.length - 1].text).toBe('Nom inscrit : Porteur 2 est Rochat');
    expect(renameWearer(s, t.id, a.id, 'rochat', T0 + 12 * MIN)).toBe(s); // doublon refusé
    s = renameWearer(s, t.id, b.id, '', T0 + 12 * MIN);
    expect(wearerLabel(s.teams[0], s.teams[0].wearers[1])).toBe('Porteur 2');
    expect(s.journal[s.journal.length - 1].text).toBe('Nom retiré : Rochat devient Porteur 2');
  });

  it('nom déjà engagé dans une autre équipe : refusé', () => {
    let s = prepared(two(), 0, ['Muller', '']);
    s = startTeam(s, s.teams[0].id, T0);
    s = startTeam(s, s.teams[1].id, T0);
    expect(renameWearer(s, s.teams[1].id, s.teams[1].wearers[0].id, 'muller', T0 + MIN)).toBe(s);
  });

  it('dernière pression contrôlée et pression de départ conservées', () => {
    let s = engaged();
    const [a, b] = s.teams[0].wearers;
    s = recordControl(s, s.teams[0].id, { [a.id]: 210, [b.id]: 200 }, T0 + 5 * MIN);
    expect(s.teams[0].wearers.map((w) => lastPressure(w)?.value)).toEqual([210, 200]);
    expect(s.teams[0].wearers.map((w) => initialPressure(w)?.value)).toEqual([300, 300]);
  });

  it('rythme : 4 s à 10 min, 2 s à 20 min, continu à 30 min, la plus urgente l’emporte', () => {
    let s = engaged();
    expect(alarmSignal(s)).toBeNull();
    for (const [m, sig] of [[10, 'first'], [20, 'second'], [30, 'critical']] as const) {
      s = tick(s, T0 + m * MIN).session;
      expect(alarmSignal(s)).toBe(sig);
    }
    expect(alarmSignal(acknowledge(s, s.teams[0].id, T0 + 30 * MIN))).toBeNull();
    expect(profiles[0].thresholds.map((t) => signalRules[t.signal].rule)).toEqual(['Sonne toutes les 4 secondes', 'Sonne toutes les 2 secondes', 'Sonne en continu']);
    expect([signalRules.first.periodMs, signalRules.second.periodMs]).toEqual([4000, 2000]);
  });

  it('rappel toutes les 2 min après l’acquittement de l’alarme de 30 min', () => {
    let s = tick(engaged(), T0 + 30 * MIN).session;
    const id = s.teams[0].id;
    expect(tick(s, T0 + 40 * MIN).fired).toHaveLength(0); // pas de rappel tant que l'alarme sonne
    s = acknowledge(s, id, T0 + 40 * MIN);
    expect(tick(s, T0 + 42 * MIN - 1000).fired).toHaveLength(0);
    let r = tick(s, T0 + 42 * MIN);
    expect(r.fired.map((a) => a.thresholdId)).toEqual([REMINDER_ID]);
    expect(alarmSignal(r.session)).toBe('critical');
    s = acknowledge(r.session, id, T0 + 43 * MIN);
    r = tick(s, T0 + 45 * MIN);
    expect(r.fired).toHaveLength(1);
    expect(openAlarms(r.session.teams[0]).filter((a) => a.thresholdId === REMINDER_ID)).toHaveLength(1);
  });

  it('rappel après la sortie jusqu’à la libération', () => {
    let s = tick(engaged(), T0 + 30 * MIN).session;
    const id = s.teams[0].id;
    s = exitWearers(s, id, s.teams[0].wearers.map((w) => w.id), {}, T0 + 31 * MIN);
    expect(teamStatus(s.teams[0])).toBe('exited');
    expect(isWatching(s)).toBe(true);
    s = tick(s, T0 + 33 * MIN).session;
    expect(teamStatus(s.teams[0])).toBe('alarm');
    s = releaseTeam(s, id, T0 + 34 * MIN);
    expect(alarmSignal(s)).toBeNull();
    expect(isWatching(s)).toBe(false);
    expect(tick(s, T0 + 60 * MIN).fired).toHaveLength(0);
  });

  it('pas de rappel si l’équipe sort avant la fin du temps', () => {
    let s = engaged();
    s = exitWearers(s, s.teams[0].id, s.teams[0].wearers.map((w) => w.id), {}, T0 + 15 * MIN);
    expect(isWatching(s)).toBe(false);
    expect(tick(s, T0 + 60 * MIN).fired).toHaveLength(0);
  });

  it('changement d’heure : le temps écoulé est conservé et l’anomalie signalée', () => {
    const jump = -3_600_000;
    const s = shiftClock(engaged(), jump, T0 + 5 * MIN + jump);
    expect(elapsedMs(s.teams[0], T0 + 5 * MIN + jump, 1)).toBe(5 * MIN);
    expect(s.timeAnomaly).toBe(true);
    expect(clockChanged({ mono: 1000, offset: 50_000 }, { mono: 9000, offset: 51_000 })).toBe(false);
    expect(clockChanged({ mono: 1000, offset: 50_000 }, { mono: 9000, offset: 60_000 })).toBe(true);
    expect(clockChanged({ mono: 1000, offset: 50_000 }, { mono: 10, offset: 50_000 })).toBe(true); // redémarrage
  });

  it('notifications de secours programmées', () => {
    let s = engaged();
    const at = (x: Session, now: number, unit = MIN) => plannedNotifications(x, now).map((n) => (n.at - T0) / unit);
    expect(at(s, T0)).toEqual([10, 20, 30, 31, 32, 33, 34, 35]);
    expect(at(setSpeed(s, 30, T0), T0, 1000).slice(0, 3)).toEqual([20, 40, 60]);
    s = tick(s, T0 + 30 * MIN).session;
    expect(at(s, T0 + 30 * MIN)).toHaveLength(5);
    expect(at(acknowledge(s, s.teams[0].id, T0 + 30 * MIN), T0 + 30 * MIN)).toEqual([32, 34, 36, 38, 40]);
  });
});
