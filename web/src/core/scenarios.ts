// Scénarios de démonstration avec données FICTIVES (aucune personne réelle).
import { acknowledge, addTeam, createSession, prepareTeam, startTeam, tick } from './engine';
import type { Session } from './types';

export type ScenarioId = 'available' | 'engaged' | 'alarm' | 'four' | 'six';

export const scenarioLabels: Record<ScenarioId, string> = {
  available: 'Une équipe disponible',
  engaged: 'Deux équipes engagées',
  alarm: 'Situation d’alarme',
  four: 'Quatre équipes',
  six: 'Six équipes'
};

export const fictitiousNames = [
  'Exemple Alpha', 'Exemple Bravo', 'Exemple Charlie', 'Exemple Delta', 'Exemple Echo',
  'Exemple Foxtrot', 'Exemple Golf', 'Exemple Hotel', 'Exemple India', 'Exemple Juliett',
  'Exemple Kilo', 'Exemple Lima'
];

const MIN = 60_000;

const engage = (s: Session, idx: number, names: string[], minutesAgo: number, now: number, mission = 'Extinction', sector = 'Rez') => {
  const t = s.teams[idx];
  const at = now - minutesAgo * MIN;
  s = prepareTeam(s, t.id, { wearers: names.map((n, i) => ({ name: n, initialPressure: 300 - i * 10 })), profileId: 'std30', mission, sector }, at);
  return startTeam(s, t.id, at);
};

export const buildScenario = (id: ScenarioId, now: number): Session => {
  let s = createSession();
  s = { ...s, directory: fictitiousNames.map((n, i) => ({ id: `demo_${i}`, name: n })) };
  const n = fictitiousNames;
  switch (id) {
    case 'available':
      return s;
    case 'engaged':
      s = addTeam(s, now);
      s = engage(s, 0, [n[0], n[1]], 4.5, now);
      s = engage(s, 1, [n[2], n[3], n[4]], 2, now, 'Sauvetage', '1er étage');
      break;
    case 'alarm':
      s = addTeam(s, now);
      s = engage(s, 0, [n[0], n[1]], 30.6, now);
      s = engage(s, 1, [n[2], n[3]], 12.6, now, 'Sauvetage', '1er étage');
      s = tick(s, now - 1000).session;
      // L'équipe 2 a acquitté son alarme 1/3 : contrôle attendu, puis mi-temps
      s = acknowledge(s, s.teams[1].id, now - 2000);
      s = tick(s, now).session;
      break;
    case 'four':
      s = addTeam(addTeam(addTeam(s, now), now), now);
      s = engage(s, 0, [n[0], n[1]], 14, now);
      s = engage(s, 1, [n[2], n[3]], 9, now, 'Sauvetage', '1er étage');
      s = engage(s, 2, [n[4], n[5]], 3, now, 'Ventilation', 'Toiture');
      break;
    case 'six':
      for (let i = 0; i < 5; i++) s = addTeam(s, now);
      s = engage(s, 0, [n[0], n[1]], 25.5, now);
      s = engage(s, 1, [n[2], n[3]], 16, now, 'Sauvetage', '1er étage');
      s = engage(s, 2, [n[4], n[5]], 11, now, 'Ventilation', 'Toiture');
      s = engage(s, 3, [n[6], n[7]], 6, now, 'Réserve', 'Accès');
      s = engage(s, 4, [n[8], n[9]], 1, now, 'Extinction', 'Sous-sol');
      break;
  }
  return tick(s, now).session;
};
