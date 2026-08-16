export type TeamStatus = 'standby' | 'active' | 'paused';
export type ActiveTab = 'surveillance' | 'teams' | 'alerts' | 'settings';
export type BottleType = 'Composite' | 'Alu';
export type BottleMode = 'mono' | 'bi';
export type MissionType = 'Extinction' | 'Sauvetage' | 'Réserve' | 'Autre...';
export type AlarmStatus = 'active' | 'validated';
export type AlarmType = 'time' | 'critical';

export type GeneralData = {
  address: string;
  interventionChief: string;
  supervisor: string;
  sae: string;
};

export type Settings = {
  language: 'fr' | 'de' | 'en';
  bottleType: BottleType;
  bottleMode: BottleMode;
  volume: number;
  startPressure: number;
  alarms: [number, number, number];
  namesRequired: boolean;
  flashEnabled: boolean;
};

export type Person = {
  id: string;
  name: string;
  nip: string;
  pressure: number;
};

export type Team = {
  id: string;
  label: string;
  mission: MissionType;
  customMission: string;
  status: TeamStatus;
  startedAt: number | null;
  pausedElapsedSeconds: number;
  bottleType: BottleType;
  bottleMode: BottleMode;
  volume: number;
  startPressure: number;
  alarms: [number, number, number];
  people: Person[];
};

export type AlarmControlPressure = {
  label: string;
  nip: string;
  pressure: number;
};

export type AlarmControl = {
  id: string;
  time: string;
  pressures: AlarmControlPressure[];
};

export type AlarmEntry = {
  id: string;
  teamId: string;
  teamLabel: string;
  type: AlarmType;
  message: string;
  status: AlarmStatus;
  triggeredAt: string;
  validatedAt?: string;
  controls: AlarmControl[];
};

export type ActiveAlarm = {
  teamId: string;
  teamLabel: string;
  type: AlarmType;
  message: string;
};

export type AlarmInfo = {
  elapsedMin: number;
  alarms: number[];
  nextAlarm: number | null;
  nextIndex: number | null;
  intervalProgress: number;
  overallProgress: number;
};
