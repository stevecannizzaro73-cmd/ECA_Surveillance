import { describe, expect, it } from 'vitest';
import {
  acknowledge,
  addTeam,
  createSession,
  elapsedMs,
  exitWearers,
  formatClock,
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

const prepared = (s: Session, idx: number, names = ['Muller', 'Rochat']) =>
  prepareTeam(
    s,
    s.teams[idx].id,
    { wearers: names.map((n) => ({ name: n, initialPressure: 300 })), profileId: 'std25', mission: 'Extinction', sector: 'Rez' },
    T0
  );

describe('équipes', () => {
  it('démarre avec deux équipes disponibles', () => {
    const s = createSession();
    expect(s.teams).toHaveLength(2);
    expect(s.teams.map(teamStatus)).toEqual(['available', 'available']);
  });

  it('ajoute des équipes jusqu’à la capacité maximale', () => {
    let s = createSession();
    for (let i = 0; i < 10; i++) s = addTeam(s, T0);
    expect(s.teams).toHaveLength(MAX_TEAMS);
    expect(s.teams[2].label).toBe('Équipe 3');
  });

  it('refuse de retirer une équipe engagée', () => {
    let s = prepared(createSession(), 0);
    s = startTeam(s, s.teams[0].id, T0);
    expect(removeTeam(s, s.teams[0].id, T0).teams).toHaveLength(2);
  });
});

describe('démarrage', () => {
  it('bloque sans porteur ni pression', () => {
    const s = createSession();
    expect(startBlockers(s, s.teams[0])).toContain('Aucun porteur inscrit');
    const s2 = prepareTeam(s, s.teams[0].id, { wearers: [{ name: 'Muller', initialPressure: null }], profileId: 'std25', mission: '', sector: '' }, T0);
    expect(startBlockers(s2, s2.teams[0])[0]).toMatch(/Pression de départ manquante/);
  });

  it('empêche le double engagement d’une même personne', () => {
    let s = prepared(createSession(), 0, ['Muller']);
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
    let s = prepared(prepared(createSession(), 0), 1, ['Favre']);
    s = startTeam(s, s.teams[0].id, T0);
    s = startTeam(s, s.teams[1].id, T0 + 5 * MIN);
    const now = T0 + 10 * MIN;
    expect(elapsedMs(s.teams[0], now, 1)).toBe(10 * MIN);
    expect(elapsedMs(s.teams[1], now, 1)).toBe(5 * MIN);
  });
});

describe('alarmes (seuils REGIS 500 documentés, profil 25 min)', () => {
  const engaged = () => {
    const s = prepared(createSession(), 0);
    return startTeam(s, s.teams[0].id, T0);
  };

  it('déclenche 1/3 à 8:20 et pas avant', () => {
    let { session, fired } = tick(engaged(), T0 + 8 * MIN);
    expect(fired).toHaveLength(0);
    ({ session, fired } = tick(session, T0 + 8 * MIN + 20_000));
    expect(fired.map((a) => a.thresholdId)).toEqual(['t13']);
    expect(teamStatus(session.teams[0])).toBe('alarm');
    expect(soundLevel(session)).toBe('intermediate');
  });

  it('ne redéclenche pas une alarme déjà émise', () => {
    const a = tick(engaged(), T0 + 9 * MIN).session;
    expect(tick(a, T0 + 9 * MIN + 1000).fired).toHaveLength(0);
  });

  it('acquittement : arrête le son, l’équipe passe en contrôle attendu', () => {
    let s = tick(engaged(), T0 + 9 * MIN).session;
    s = acknowledge(s, s.teams[0].id, T0 + 9 * MIN);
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
    let s = tick(engaged(), T0 + 25 * MIN).session;
    expect(soundLevel(s)).toBe('critical');
    s = acknowledge(s, s.teams[0].id, T0 + 25 * MIN);
    expect(soundLevel(s)).toBeNull();
    expect(teamStatus(s.teams[0])).toBe('alarm');
    expect(formatClock(remainingMs(s.teams[0], T0 + 27 * MIN, 1))).toBe('+02:00');
    expect(s.teams[0].phase).toBe('engaged');
  });

  it('l’acquittement d’une équipe ne coupe pas l’alarme critique d’une autre', () => {
    let s = prepared(prepared(createSession(), 0), 1, ['Favre']);
    s = startTeam(s, s.teams[0].id, T0);
    s = startTeam(s, s.teams[1].id, T0 + 20 * MIN);
    s = tick(s, T0 + 25 * MIN).session; // équipe 1 critique, équipe 2 à 1/3 (8:20 non atteint → 5 min)
    s = tick(s, T0 + 30 * MIN).session; // équipe 2 : 1/3 atteint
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
    let s = prepared(createSession(), 0, ['Muller']);
    s = startTeam(s, s.teams[0].id, T0);
    s = tick(s, T0 + 26 * MIN).session;
    s = exitWearers(s, s.teams[0].id, [s.teams[0].wearers[0].id], {}, T0 + 27 * MIN);
    expect(soundLevel(s)).toBeNull();
    s = releaseTeam(s, s.teams[0].id, T0 + 28 * MIN);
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
