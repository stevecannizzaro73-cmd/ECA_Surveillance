// Modèle métier ECA Surveillance — indépendant de l'interface graphique.
// Toutes les valeurs opérationnelles (durées, seuils) sont des HYPOTHÈSES
// tant qu'elles ne sont pas validées (voir docs/questions-metier.md).

export type AlarmLevel = 'intermediate' | 'critical';

/** Rythme du signal : alarme 1 (10 min), alarme 2 (20 min), fin du temps (30 min). Voir signalRules (D-37). */
export type AlarmSignal = 'first' | 'second' | 'critical';

export type Threshold = {
  id: string;
  /** 'elapsed' : minutes écoulées. 'fraction' : part de la durée (ex. 1/3). 'remaining' : minutes restantes. */
  kind: 'elapsed' | 'fraction' | 'remaining';
  value: number;
  level: AlarmLevel;
  signal: AlarmSignal;
  label: string;
};

export type Profile = {
  id: string;
  name: string;
  shortName: string;
  apparatus: string;
  durationMin: number;
  thresholds: Threshold[];
  /** Source de la valeur. Aucun profil n'est validé pour le canton de Vaud à ce stade. */
  source: string;
  validated: false;
};

export type PressureKind = 'initial' | 'intermediate' | 'final';

export type PressureReading = {
  value: number;
  at: number;
  kind: PressureKind;
};

export type Wearer = {
  id: string;
  name: string;
  pressures: PressureReading[];
  exitedAt: number | null;
};

export type Alarm = {
  id: string;
  teamId: string;
  thresholdId: string;
  level: AlarmLevel;
  label: string;
  triggeredAt: number;
  acknowledgedAt: number | null;
  resolvedAt: number | null;
};

export type TeamPhase = 'idle' | 'engaged' | 'exited';

export type Team = {
  id: string;
  number: number;
  label: string;
  wearers: Wearer[];
  profileId: string;
  /** Canal radio de l'équipe (remplace « mission », Steve 18.12.2026). */
  radioChannel: string;
  sector: string;
  phase: TeamPhase;
  /** Heure murale du démarrage (affichage uniquement). */
  engagedAt: number | null;
  /** Temps de surveillance déjà accumulé (ms) avant runningSince. */
  elapsedBaseMs: number;
  /** Référence de l'horloge à partir de laquelle le temps court. */
  runningSince: number | null;
  firedThresholds: string[];
  alarms: Alarm[];
  exitedAt: number | null;
};

export type TeamStatus =
  | 'available'
  | 'preparation'
  | 'engaged'
  | 'control'
  | 'alarm'
  | 'exited';

export type JournalEvent = {
  id: string;
  at: number;
  teamLabel: string;
  type:
    | 'team-added'
    | 'team-removed'
    | 'engaged'
    | 'alarm'
    | 'acknowledged'
    | 'control'
    | 'renamed'
    | 'exit-partial'
    | 'exit'
    | 'released'
    | 'time-anomaly'
    | 'speed';
  text: string;
};

export type Person = { id: string; name: string };

export type Session = {
  version: 1;
  teams: Team[];
  journal: JournalEvent[];
  directory: Person[];
  /** Facteur d'accélération (formation / démonstration uniquement). 1 = temps réel. */
  speed: number;
  timeAnomaly: boolean;
};
