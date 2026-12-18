import { describe, expect, it } from 'vitest';
import {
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
