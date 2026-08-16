import type { AlarmInfo, Person, Settings, Team, TeamStatus } from './types';

export const missions = ['Extinction', 'Sauvetage', 'Réserve', 'Autre...'] as const;
export const bottleTypes = ['Composite', 'Alu'] as const;
export const bottleVolumes = [4, 6, 6.8, 9] as const;
export const startPressures = [200, 250, 300] as const;

export const defaultSettings: Settings = {
  language: 'fr',
  bottleType: 'Composite',
  bottleMode: 'mono',
  volume: 6.8,
  startPressure: 300,
  alarms: [10, 20, 30],
  namesRequired: false,
  flashEnabled: false
};

export const createId = () => {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  return `id_${Date.now()}_${Math.random().toString(36).slice(2)}`;
};

export const defaultTeamCountForViewport = () => 1;

export const makePerson = (pressure = defaultSettings.startPressure): Person => ({
  id: createId(),
  name: '',
  nip: '',
  pressure
});

export const makeTeam = (index: number, settings: Settings = defaultSettings): Team => ({
  id: createId(),
  label: `Équipe ${String.fromCharCode(65 + index)}`,
  mission: missions[Math.min(index, missions.length - 1)],
  customMission: '',
  status: 'standby',
  startedAt: null,
  pausedElapsedSeconds: 0,
  bottleType: settings.bottleType,
  bottleMode: settings.bottleMode,
  volume: settings.volume,
  startPressure: settings.startPressure,
  alarms: [...settings.alarms] as [number, number, number],
  people: [makePerson(settings.startPressure), makePerson(settings.startPressure)]
});

export const makeInitialTeams = (settings: Settings = defaultSettings) =>
  Array.from({ length: defaultTeamCountForViewport() }, (_, index) => makeTeam(index, settings));

export const nextTeamIndex = (teams: Team[]) => {
  const indexes = teams
    .map((team) => {
      const match = team.label.match(/Équipe\s+([A-Z])/);
      return match ? match[1].charCodeAt(0) - 65 : -1;
    })
    .filter((index) => index >= 0);

  return indexes.length ? Math.max(...indexes) + 1 : teams.length;
};

export const elapsedSeconds = (team: Team, now = Date.now()) => {
  const base = Number(team.pausedElapsedSeconds) || 0;

  if (team.status === 'active' && team.startedAt) {
    return base + (now - team.startedAt) / 1000;
  }

  return base;
};

export const formatDuration = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(safe / 60);
  const remainingSeconds = safe % 60;

  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
};

export const sortedAlarms = (team: Team) =>
  [...team.alarms].map(Number).filter(Boolean).sort((a, b) => a - b);

export const teamMission = (team: Team) =>
  team.mission === 'Autre...' ? team.customMission.trim() || 'Autre' : team.mission;

export const minPressure = (team: Team) =>
  Math.min(...team.people.map((person) => Number(person.pressure) || 0));

export const hasMissingNames = (team: Team) =>
  team.people.some((person) => !person.name.trim());

export const activeTeams = (teams: Team[]) =>
  teams.filter((team) => team.status === 'active' || team.status === 'paused');

export const alarmInfo = (team: Team, now = Date.now()): AlarmInfo => {
  const elapsedMin = elapsedSeconds(team, now) / 60;
  const alarms = sortedAlarms(team);
  const nextIndex = alarms.findIndex((alarm) => elapsedMin < alarm);
  const nextAlarm = nextIndex >= 0 ? alarms[nextIndex] : null;
  const previous = [...alarms].reverse().find((alarm) => elapsedMin >= alarm) || 0;
  const target = nextAlarm || alarms[alarms.length - 1] || 1;
  const interval = Math.max(1, target - previous);
  const intervalProgress = nextAlarm
    ? Math.min(100, Math.max(0, ((elapsedMin - previous) / interval) * 100))
    : 100;
  const maxAlarm = alarms[alarms.length - 1] || 1;
  const overallProgress = Math.min(100, Math.max(0, (elapsedMin / maxAlarm) * 100));

  return { elapsedMin, alarms, nextAlarm, nextIndex: nextIndex >= 0 ? nextIndex : null, intervalProgress, overallProgress };
};

export const progressTone = (value: number) => {
  if (value < 70) return 'green';
  if (value < 90) return 'orange';
  return 'red';
};

export const progressClass = (value: number) => {
  const tone = progressTone(value);
  if (tone === 'green') return 'bg-emerald-600';
  if (tone === 'orange') return 'bg-orange-500';
  return 'bg-operation-accent';
};

export const progressStroke = (value: number) => {
  const tone = progressTone(value);
  if (tone === 'green') return '#16a34a';
  if (tone === 'orange') return '#f97316';
  return '#e2001a';
};

export const statusLabel = (status: TeamStatus) => {
  if (status === 'active') return 'Engagée';
  if (status === 'paused') return 'Pause';
  return 'Prête';
};

export const clampNumber = (value: string | number, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return min;
  }

  return Math.min(max, Math.max(min, number));
};

export const clearTriggeredForTeam = (triggered: Set<string>, teamId: string) => {
  [...triggered].forEach((key) => {
    if (key.startsWith(`${teamId}-`)) {
      triggered.delete(key);
    }
  });
};
