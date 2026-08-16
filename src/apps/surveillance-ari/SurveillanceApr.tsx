import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AppLayout from '../../components/AppLayout';
import {
  activeTeams,
  alarmInfo,
  bottleTypes,
  bottleVolumes,
  clampNumber,
  clearTriggeredForTeam,
  createId,
  defaultSettings,
  elapsedSeconds,
  formatDuration,
  hasMissingNames,
  makeInitialTeams,
  makePerson,
  makeTeam,
  minPressure,
  missions,
  nextTeamIndex,
  progressClass,
  progressStroke,
  startPressures,
  statusLabel,
  teamMission
} from './domain';
import { exportSurveillanceReport } from './report';
import type {
  ActiveAlarm,
  ActiveTab,
  AlarmControl,
  AlarmEntry,
  AlarmStatus,
  AlarmType,
  BottleMode,
  BottleType,
  GeneralData,
  MissionType,
  Person,
  Settings,
  Team,
  TeamStatus
} from './types';

const defaultGeneral: GeneralData = {
  address: '',
  interventionChief: '',
  supervisor: '',
  sae: ''
};

const storageKey = 'ecair-surveillance-ari-v1';

const tabLabels: Array<{ id: ActiveTab; label: string; shortLabel: string }> = [
  { id: 'teams', label: 'Équipes', shortLabel: 'Équipes' },
  { id: 'surveillance', label: 'Surveillance', shortLabel: 'Surv.' },
  { id: 'alerts', label: 'Alertes', shortLabel: 'Alertes' },
  { id: 'settings', label: 'Réglages', shortLabel: 'Régl.' }
];

type StoredSurveillanceState = {
  settings: Settings;
  general: GeneralData;
  teams: Team[];
  alarmHistory: AlarmEntry[];
  triggered: string[];
};

const teamPriority = {
  active: 0,
  paused: 1,
  standby: 2
} as const;

const defaultStoredState = (): StoredSurveillanceState => ({
  settings: defaultSettings,
  general: defaultGeneral,
  teams: makeInitialTeams(defaultSettings),
  alarmHistory: [],
  triggered: []
});

const maxStoredTextLength = 160;
const maxImportedTeams = 12;
const maxImportedPeople = 12;
const maxImportedAlarmHistory = 100;
const maxImportedControls = 20;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isOneOf = <T extends string | number>(value: unknown, candidates: readonly T[]): value is T =>
  candidates.includes(value as T);

const toText = (value: unknown, fallback = '', maxLength = maxStoredTextLength) =>
  typeof value === 'string' ? value.slice(0, maxLength) : fallback;

const toDateString = (value: unknown) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : new Date().toISOString();

const sanitizeAlarms = (value: unknown): [number, number, number] => {
  const source = Array.isArray(value) ? value : defaultSettings.alarms;

  return defaultSettings.alarms.map((alarm, index) =>
    clampNumber(source[index] ?? alarm, 1, 240)
  ) as [number, number, number];
};

const sanitizeSettings = (value: unknown): Settings => {
  if (!isRecord(value)) {
    return defaultSettings;
  }

  return {
    language: isOneOf(value.language, ['fr', 'de', 'en'] as const) ? value.language : defaultSettings.language,
    bottleType: isOneOf(value.bottleType, bottleTypes) ? value.bottleType : defaultSettings.bottleType,
    bottleMode: isOneOf(value.bottleMode, ['mono', 'bi'] as const) ? value.bottleMode : defaultSettings.bottleMode,
    volume: isOneOf(Number(value.volume), bottleVolumes) ? Number(value.volume) : defaultSettings.volume,
    startPressure: isOneOf(Number(value.startPressure), startPressures)
      ? Number(value.startPressure)
      : defaultSettings.startPressure,
    alarms: sanitizeAlarms(value.alarms),
    namesRequired: value.namesRequired === true,
    flashEnabled: value.flashEnabled === true
  };
};

const sanitizeGeneral = (value: unknown): GeneralData => {
  if (!isRecord(value)) {
    return defaultGeneral;
  }

  return {
    address: toText(value.address),
    interventionChief: toText(value.interventionChief),
    supervisor: toText(value.supervisor),
    sae: toText(value.sae, '', 80)
  };
};

const sanitizePerson = (value: unknown, fallbackPressure: number): Person => {
  if (!isRecord(value)) {
    return makePerson(fallbackPressure);
  }

  return {
    id: toText(value.id) || createId(),
    name: toText(value.name),
    nip: toText(value.nip, '', 80),
    pressure: clampNumber(Number(value.pressure), 0, fallbackPressure)
  };
};

const sanitizeTeam = (value: unknown, index: number, settings: Settings): Team => {
  if (!isRecord(value)) {
    return makeTeam(index, settings);
  }

  const startPressure = isOneOf(Number(value.startPressure), startPressures)
    ? Number(value.startPressure)
    : settings.startPressure;
  const status: TeamStatus = isOneOf(value.status, ['standby', 'active', 'paused'] as const)
    ? value.status
    : 'standby';
  const rawStartedAt = Number(value.startedAt);
  const startedAt =
    status === 'active' && Number.isFinite(rawStartedAt) && rawStartedAt > 0 ? rawStartedAt : null;
  const peopleSource = Array.isArray(value.people)
    ? value.people.slice(0, maxImportedPeople)
    : [];
  const people = peopleSource.map((person) => sanitizePerson(person, startPressure));

  while (people.length < 2) {
    people.push(makePerson(startPressure));
  }

  return {
    id: toText(value.id) || createId(),
    label: toText(value.label, `Équipe ${String.fromCharCode(65 + index)}`, 80),
    mission: isOneOf(value.mission, missions) ? value.mission : 'Extinction',
    customMission: toText(value.customMission),
    status: startedAt ? status : status === 'active' ? 'standby' : status,
    startedAt,
    pausedElapsedSeconds: clampNumber(Number(value.pausedElapsedSeconds), 0, 24 * 60 * 60),
    bottleType: isOneOf(value.bottleType, bottleTypes) ? value.bottleType : settings.bottleType,
    bottleMode: isOneOf(value.bottleMode, ['mono', 'bi'] as const) ? value.bottleMode : settings.bottleMode,
    volume: isOneOf(Number(value.volume), bottleVolumes) ? Number(value.volume) : settings.volume,
    startPressure,
    alarms: sanitizeAlarms(value.alarms),
    people
  };
};

const sanitizeAlarmHistory = (value: unknown): AlarmEntry[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.slice(0, maxImportedAlarmHistory).flatMap((entry) => {
    if (!isRecord(entry)) {
      return [];
    }

    const controlsSource = Array.isArray(entry.controls) ? entry.controls : [];
    const controls = controlsSource.slice(0, maxImportedControls).flatMap((control) => {
      if (!isRecord(control)) {
        return [];
      }

      const pressuresSource = Array.isArray(control.pressures) ? control.pressures : [];

      return {
        id: toText(control.id) || createId(),
        time: toText(control.time, toDateTimeLocal(), 32),
        pressures: pressuresSource.slice(0, maxImportedPeople).flatMap((pressure) => {
          if (!isRecord(pressure)) {
            return [];
          }

          return {
            label: toText(pressure.label, 'Porteur'),
            nip: toText(pressure.nip, '', 80),
            pressure: clampNumber(Number(pressure.pressure), 0, 500)
          };
        })
      };
    });

    return {
      id: toText(entry.id) || createId(),
      teamId: toText(entry.teamId),
      teamLabel: toText(entry.teamLabel, 'Équipe'),
      type: isOneOf(entry.type, ['time', 'critical'] as const) ? entry.type : ('time' as AlarmType),
      message: toText(entry.message),
      status: isOneOf(entry.status, ['active', 'validated'] as const)
        ? entry.status
        : ('validated' as AlarmStatus),
      triggeredAt: toDateString(entry.triggeredAt),
      validatedAt: entry.validatedAt ? toDateString(entry.validatedAt) : undefined,
      controls
    };
  });
};

const readStoredState = (): StoredSurveillanceState => {
  let stored: string | null = null;

  try {
    stored = window.localStorage.getItem(storageKey);
  } catch {
    return defaultStoredState();
  }

  if (!stored) {
    return defaultStoredState();
  }

  try {
    const parsed = JSON.parse(stored);

    if (!isRecord(parsed) || !Array.isArray(parsed.teams) || !parsed.teams.length) {
      return defaultStoredState();
    }

    const settings = sanitizeSettings(parsed.settings);
    const teams = parsed.teams
      .slice(0, maxImportedTeams)
      .map((team, index) => sanitizeTeam(team, index, settings));

    return {
      settings,
      general: sanitizeGeneral(parsed.general),
      teams,
      alarmHistory: sanitizeAlarmHistory(parsed.alarmHistory),
      triggered: Array.isArray(parsed.triggered) ? parsed.triggered.map((item) => toText(item)).filter(Boolean) : []
    };
  } catch {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage cleanup failures.
    }
    return defaultStoredState();
  }
};

const pressureTone = (pressure: number) => {
  if (pressure <= 95) {
    return 'critical';
  }

  if (pressure <= 120) {
    return 'warning';
  }

  return 'normal';
};

const pressureToneClasses = (pressure: number) => {
  const tone = pressureTone(pressure);

  if (tone === 'critical') {
    return {
      card: 'border-red-300 bg-red-50',
      input: 'border-red-400 bg-white text-red-700',
      badge: 'bg-red-100 text-red-700',
      label: 'Critique'
    };
  }

  if (tone === 'warning') {
    return {
      card: 'border-orange-300 bg-orange-50',
      input: 'border-orange-400 bg-white text-orange-700',
      badge: 'bg-orange-100 text-orange-700',
      label: 'Basse'
    };
  }

  return {
    card: 'border-slate-200 bg-slate-50',
    input: 'border-slate-300 bg-white text-slate-950',
    badge: 'bg-emerald-50 text-emerald-700',
    label: 'OK'
  };
};

const toDateTimeLocal = (date = new Date()) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
};

const updateTeamById = (teams: Team[], teamId: string, updater: (team: Team) => Team) =>
  teams.map((team) => (team.id === teamId ? updater(team) : team));

const makePressureControl = (team?: Team): AlarmControl => ({
  id: createId(),
  time: toDateTimeLocal(),
  pressures: (team?.people ?? []).map((person, index) => ({
    label: person.name || `Porteur ${index + 1}`,
    nip: person.nip,
    pressure: person.pressure
  }))
});

type WebAudioWindow = Window &
  typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
  };

type TorchConstraint = MediaTrackConstraints & {
  advanced?: Array<MediaTrackConstraintSet & { torch?: boolean }>;
};

function TabButton({
  active,
  children,
  onClick
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`flex min-h-12 items-center justify-center rounded-md px-4 py-3 text-center text-sm font-black shadow-panel transition ${
        active ? 'bg-operation-accent text-white' : 'border border-slate-300 bg-white text-slate-800'
      }`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Gauge({ team, now }: { team: Team; now: number }) {
  const data = alarmInfo(team, now);
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const value = Math.min(100, Math.max(0, data.overallProgress));
  const offset = circumference - (value / 100) * circumference;
  const maxAlarm = data.alarms[data.alarms.length - 1] || 1;
  const label = data.nextIndex !== null ? `Vers alarme ${data.nextIndex + 1}` : 'Alarmes atteintes';
  const remainingSeconds =
    data.nextAlarm !== null ? Math.max(0, data.nextAlarm * 60 - elapsedSeconds(team, now)) : null;

  const polar = (percent: number, markerRadius = radius) => {
    const angle = (percent / 100) * 360 - 90;
    const rad = (angle * Math.PI) / 180;
    return {
      x: 100 + markerRadius * Math.cos(rad),
      y: 100 + markerRadius * Math.sin(rad)
    };
  };

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
      <div className="relative mx-auto h-56 w-56">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="18" />
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke={progressStroke(value)}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            strokeWidth="18"
          />
          {data.alarms.map((alarm, index) => {
            const pct = Math.min(100, Math.max(0, (alarm / maxAlarm) * 100));
            const point = polar(pct);
            const labelPoint = polar(pct, radius - 24);
            const reached = data.elapsedMin >= alarm;
            const next = data.nextIndex === index;

            return (
              <g key={`${alarm}-${index}`} className="rotate-90 origin-center">
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={next ? 8 : 6}
                  fill={reached ? '#e2001a' : next ? '#f97316' : '#ffffff'}
                  stroke={reached || next ? '#e2001a' : '#9ca3af'}
                  strokeWidth="3"
                />
                <text
                  x={labelPoint.x}
                  y={labelPoint.y + 4}
                  fill={reached || next ? '#e2001a' : '#4b5563'}
                  fontSize="11"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  A{index + 1}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="text-4xl font-black leading-none text-slate-950">{Math.round(value)}%</p>
          <p className="mt-2 text-sm font-black text-slate-700">{label}</p>
          <p className="mt-1 text-xs font-black text-slate-500">
            {remainingSeconds === null ? 'Plus de seuil' : `Reste ${formatDuration(remainingSeconds)}`}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {data.alarms.map((alarm, index) => {
          const reached = data.elapsedMin >= alarm;
          const next = data.nextIndex === index;

          return (
            <div
              key={`${alarm}-${index}`}
              className={`rounded-md border p-2 text-center ${
                reached
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : next
                    ? 'border-orange-200 bg-orange-50 text-orange-700'
                    : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <p className="text-[0.68rem] font-black uppercase">Alarme {index + 1}</p>
              <p className="mt-1 text-sm font-black">{alarm} min</p>
              <p className="mt-1 text-[0.68rem] font-bold">
                {reached ? 'Atteinte' : next ? 'Prochaine' : 'À venir'}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SurveillanceApr() {
  const initialState = useMemo(() => readStoredState(), []);
  const [settings, setSettings] = useState<Settings>(initialState.settings);
  const [general, setGeneral] = useState<GeneralData>(initialState.general);
  const [generalOpen, setGeneralOpen] = useState(false);
  const [teams, setTeams] = useState<Team[]>(initialState.teams);
  const [activeTab, setActiveTab] = useState<ActiveTab>('teams');
  const [alarmHistory, setAlarmHistory] = useState<AlarmEntry[]>(initialState.alarmHistory);
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [startWarningTeamId, setStartWarningTeamId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const triggeredRef = useRef(new Set<string>(initialState.triggered));
  const audioContextRef = useRef<AudioContext | null>(null);
  const alarmLoopRef = useRef<number | null>(null);
  const flashLoopRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoTrackRef = useRef<MediaStreamTrack | null>(null);
  const activeAlarmRef = useRef<ActiveAlarm | null>(null);

  const engagedTeams = useMemo(
    () =>
      activeTeams(teams).sort(
        (teamA, teamB) => teamPriority[teamA.status] - teamPriority[teamB.status]
      ),
    [teams]
  );
  const orderedTeams = useMemo(
    () =>
      [...teams].sort(
        (teamA, teamB) => teamPriority[teamA.status] - teamPriority[teamB.status]
      ),
    [teams]
  );

  useEffect(() => {
    activeAlarmRef.current = activeAlarm;
  }, [activeAlarm]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const payload: StoredSurveillanceState = {
      settings,
      general,
      teams,
      alarmHistory,
      triggered: [...triggeredRef.current]
    };

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Storage can be unavailable or full; the live surveillance state remains usable.
    }
  }, [alarmHistory, general, settings, teams]);

  const stopFlash = useCallback(async () => {
    if (flashLoopRef.current) {
      window.clearInterval(flashLoopRef.current);
    }

    flashLoopRef.current = null;

    if (videoTrackRef.current) {
      try {
        await videoTrackRef.current.applyConstraints({ advanced: [{ torch: false }] } as TorchConstraint);
      } catch {
        // Torch support is optional on mobile browsers.
      }
      videoTrackRef.current.stop();
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    videoTrackRef.current = null;
  }, []);

  const playTone = useCallback((type = 'time') => {
    try {
      const AudioContextConstructor =
        window.AudioContext || (window as WebAudioWindow).webkitAudioContext;

      if (!AudioContextConstructor) {
        return;
      }

      const context = audioContextRef.current || new AudioContextConstructor();
      audioContextRef.current = context;

      if (context.state === 'suspended') {
        void context.resume();
      }

      const frequencies = type === 'critical' ? [880, 660, 880, 660] : [740, 740, 740];

      frequencies.forEach((frequency, index) => {
        const osc = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime + index * 0.22;

        osc.type = 'square';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.85, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
        osc.connect(gain);
        gain.connect(context.destination);
        osc.start(start);
        osc.stop(start + 0.17);
      });
    } catch {
      // Audio can be blocked until the first user interaction.
    }
  }, []);

  const armAudio = useCallback(() => {
    try {
      const AudioContextConstructor =
        window.AudioContext || (window as WebAudioWindow).webkitAudioContext;

      if (!AudioContextConstructor) {
        return;
      }

      audioContextRef.current = audioContextRef.current || new AudioContextConstructor();

      if (audioContextRef.current.state === 'suspended') {
        void audioContextRef.current.resume();
      }
    } catch {
      // Browser restrictions are expected on some devices.
    }
  }, []);

  const startFlash = useCallback(async () => {
    try {
      if (!settings.flashEnabled || !navigator.mediaDevices?.getUserMedia || flashLoopRef.current) {
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      streamRef.current = stream;
      videoTrackRef.current = stream.getVideoTracks()[0] ?? null;

      if (!videoTrackRef.current) {
        return;
      }

      let enabled = false;
      flashLoopRef.current = window.setInterval(() => {
        enabled = !enabled;
        void videoTrackRef.current?.applyConstraints({
          advanced: [{ torch: enabled }]
        } as TorchConstraint);
      }, 450);
    } catch {
      // Flash is optional and must not block the surveillance workflow.
    }
  }, [settings.flashEnabled]);

  const startAlarm = useCallback(
    (alarm: ActiveAlarm) => {
      if (alarmLoopRef.current || activeAlarmRef.current) {
        return;
      }

      setActiveAlarm(alarm);
      setAlarmHistory((current) => [
        {
          ...alarm,
          id: createId(),
          status: 'active',
          triggeredAt: new Date().toISOString(),
          controls: []
        },
        ...current
      ]);

      playTone(alarm.type);
      alarmLoopRef.current = window.setInterval(() => playTone(alarm.type), 1200);
      void startFlash();
    },
    [playTone, startFlash]
  );

  const validateAlarm = useCallback(async () => {
    const alarmToValidate = activeAlarm;

    if (alarmLoopRef.current) {
      window.clearInterval(alarmLoopRef.current);
    }

    alarmLoopRef.current = null;
    await stopFlash();

    const validatedAt = new Date().toISOString();
    setAlarmHistory((current) =>
      current.map((entry) => {
        const shouldValidate =
          entry.status === 'active' &&
          (!alarmToValidate || entry.teamId === alarmToValidate.teamId);

        if (!shouldValidate) {
          return entry;
        }

        const team = teams.find((item) => item.id === entry.teamId);

        return {
          ...entry,
          status: 'validated',
          validatedAt,
          controls: entry.controls.length ? entry.controls : [makePressureControl(team)]
        };
      })
    );
    setActiveAlarm(null);
    setActiveTab('alerts');
  }, [activeAlarm, stopFlash, teams]);

  useEffect(() => {
    window.addEventListener('pointerdown', armAudio);
    window.addEventListener('keydown', armAudio);

    return () => {
      window.removeEventListener('pointerdown', armAudio);
      window.removeEventListener('keydown', armAudio);
    };
  }, [armAudio]);

  useEffect(() => {
    return () => {
      if (alarmLoopRef.current) {
        window.clearInterval(alarmLoopRef.current);
      }
      void stopFlash();
    };
  }, [stopFlash]);

  useEffect(() => {
    if (activeAlarm) {
      return;
    }

    for (const team of teams) {
      if (team.status !== 'active' || !team.startedAt) {
        continue;
      }

      const elapsedMin = elapsedSeconds(team, now) / 60;
      const lowest = minPressure(team);

      for (const [index, alarm] of team.alarms.entries()) {
        const key = `${team.id}-alarm-${index}-${alarm}`;

        if (elapsedMin >= alarm && !triggeredRef.current.has(key)) {
          triggeredRef.current.add(key);
          startAlarm({
            teamId: team.id,
            teamLabel: team.label,
            type: 'time',
            message: `${team.label} - Alarme ${index + 1} atteinte (${alarm} min)`
          });
          return;
        }
      }

      const pressureKey = `${team.id}-critical`;
      if (lowest <= 95 && !triggeredRef.current.has(pressureKey)) {
        triggeredRef.current.add(pressureKey);
        startAlarm({
          teamId: team.id,
          teamLabel: team.label,
          type: 'critical',
          message: `${team.label} - Pression critique (${lowest} bar)`
        });
        return;
      }
    }
  }, [activeAlarm, now, startAlarm, teams]);

  const updateTeam = (teamId: string, updater: (team: Team) => Team) => {
    setTeams((current) => updateTeamById(current, teamId, updater));
  };

  const canStart = (team: Team) => {
    if (settings.namesRequired && hasMissingNames(team)) {
      setStartWarningTeamId(team.id);
      setActiveTab('teams');
      return false;
    }

    setStartWarningTeamId(null);
    return true;
  };

  const startTeam = (team: Team) => {
    if (!canStart(team)) {
      return;
    }

    if (team.status === 'standby') {
      clearTriggeredForTeam(triggeredRef.current, team.id);
    }

    updateTeam(team.id, (current) => ({
      ...current,
      status: 'active',
      startedAt: Date.now(),
      pausedElapsedSeconds: current.status === 'standby' ? 0 : current.pausedElapsedSeconds
    }));
  };

  const pauseTeam = (team: Team) => {
    updateTeam(team.id, (current) => ({
      ...current,
      status: 'paused',
      startedAt: null,
      pausedElapsedSeconds: elapsedSeconds(current)
    }));
  };

  const stopTeam = (team: Team) => {
    clearTriggeredForTeam(triggeredRef.current, team.id);
    updateTeam(team.id, (current) => ({
      ...current,
      status: 'standby',
      startedAt: null,
      pausedElapsedSeconds: 0
    }));
  };

  const addTeam = () => {
    setTeams((current) => [...current, makeTeam(nextTeamIndex(current), settings)]);
    setActiveTab('teams');
  };

  const deleteTeam = (teamId: string) => {
    if (!window.confirm('Supprimer cette équipe ?')) {
      return;
    }

    setTeams((current) => (current.length <= 1 ? current : current.filter((team) => team.id !== teamId)));
    clearTriggeredForTeam(triggeredRef.current, teamId);
  };

  const addPerson = (team: Team) => {
    updateTeam(team.id, (current) => ({
      ...current,
      people: [...current.people, makePerson(current.startPressure)]
    }));
  };

  const deletePerson = (team: Team, personId: string) => {
    if (team.people.length <= 2) {
      return;
    }

    updateTeam(team.id, (current) => ({
      ...current,
      people: current.people.filter((person) => person.id !== personId)
    }));
  };

  const addAlarmControl = (entry: AlarmEntry) => {
    const team = teams.find((item) => item.id === entry.teamId);
    const control = makePressureControl(team);

    setAlarmHistory((current) =>
      current.map((item) =>
        item.id === entry.id ? { ...item, controls: [...item.controls, control] } : item
      )
    );
  };

  const addManualPressureControl = (team: Team) => {
    const triggeredAt = new Date().toISOString();
    const control = makePressureControl(team);

    setAlarmHistory((current) => [
      {
        id: createId(),
        teamId: team.id,
        teamLabel: team.label,
        type: 'time',
        message: `${team.label} - Contrôle pression manuel`,
        status: 'validated',
        triggeredAt,
        validatedAt: triggeredAt,
        controls: [control]
      },
      ...current
    ]);
    setActiveTab('alerts');
  };

  const updateAlarmControl = (
    entryId: string,
    controlId: string,
    updater: (control: AlarmControl) => AlarmControl
  ) => {
    setAlarmHistory((current) =>
      current.map((entry) =>
        entry.id === entryId
          ? {
              ...entry,
              controls: entry.controls.map((control) =>
                control.id === controlId ? updater(control) : control
              )
            }
          : entry
      )
    );
  };

  const applySettingsToTeams = () => {
    setTeams((current) =>
      current.map((team) => ({
        ...team,
        bottleType: settings.bottleType,
        bottleMode: settings.bottleMode,
        volume: settings.volume,
        startPressure: settings.startPressure,
        alarms: [...settings.alarms],
        people: team.people.map((person) => ({
          ...person,
          pressure: Math.min(Number(person.pressure) || 0, settings.startPressure)
        }))
      }))
    );
  };

  const exportPdf = () => {
    void exportSurveillanceReport({ general, teams, alarmHistory });
  };

  const resetSurveillance = () => {
    if (!window.confirm('Réinitialiser toute la surveillance ARI ?')) {
      return;
    }

    if (alarmLoopRef.current) {
      window.clearInterval(alarmLoopRef.current);
    }

    alarmLoopRef.current = null;
    void stopFlash();
    triggeredRef.current.clear();
    window.localStorage.removeItem(storageKey);
    setSettings(defaultSettings);
    setGeneral(defaultGeneral);
    setGeneralOpen(false);
    setTeams(makeInitialTeams(defaultSettings));
    setAlarmHistory([]);
    setActiveAlarm(null);
    setStartWarningTeamId(null);
    setActiveTab('teams');
  };

  const renderProgress = () => {
    if (!engagedTeams.length) {
      return <div className="rounded-md bg-slate-50 p-5 text-center font-black text-slate-500">Aucune équipe engagée</div>;
    }

    return (
      <div className="grid gap-4">
        {engagedTeams.map((team) => {
          const data = alarmInfo(team, now);
          const remainingSeconds =
            data.nextAlarm !== null ? Math.max(0, data.nextAlarm * 60 - elapsedSeconds(team, now)) : null;

          return (
            <div key={team.id}>
              <div className="mb-2 grid grid-cols-[80px_minmax(0,1fr)_48px] gap-2 text-sm">
                <span className="truncate font-black text-slate-800">{team.label}</span>
                <span className="truncate text-right font-bold text-slate-600">
                  {team.status === 'paused'
                    ? 'Pause'
                    : data.nextIndex !== null
                      ? `A${data.nextIndex + 1} · ${formatDuration(remainingSeconds ?? 0)}`
                      : 'Alarmes atteintes'}
                </span>
                <span className="text-right font-black">{Math.round(data.intervalProgress)}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${progressClass(data.intervalProgress)}`}
                  style={{ width: `${data.intervalProgress}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderTeamCard = (team: Team) => {
    const pressure = minPressure(team);
    const critical = pressure <= 95;
    const showWarning = settings.namesRequired && hasMissingNames(team) && startWarningTeamId === team.id;

    return (
      <section
        key={team.id}
        className={`rounded-md border bg-white p-4 shadow-panel sm:p-5 ${
          critical ? 'border-red-300 ring-1 ring-red-100' : 'border-slate-300'
        }`}
      >
        <div className="grid gap-4">
          <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_minmax(180px,auto)] md:items-end">
            <label className="min-w-0">
              <span className="field-label">Nom équipe</span>
              <input
                autoComplete="off"
                className="field-control"
                value={team.label}
                onChange={(event) =>
                  updateTeam(team.id, (current) => ({
                    ...current,
                    label: event.target.value
                  }))
                }
              />
            </label>
            <div className="grid gap-2">
              <div className="grid grid-cols-[minmax(0,1fr)_3rem] items-end gap-2">
                <div>
                  <span className="field-label">Statut</span>
                  <span className="mt-2 flex min-h-12 items-center justify-center rounded-md bg-slate-100 px-3 py-2 text-sm font-black text-slate-700">
                    {statusLabel(team.status)}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-action"
                  aria-label="Supprimer l'équipe"
                  onClick={() => deleteTeam(team.id)}
                >
                  ×
                </button>
              </div>
              {critical ? (
                <span className="rounded-md bg-red-50 px-3 py-2 text-center text-xs font-black text-red-700">
                  Pression critique
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {team.status === 'active' ? (
              <button type="button" className="secondary-action" onClick={() => pauseTeam(team)}>
                Pause
              </button>
            ) : team.status === 'paused' ? (
              <button type="button" className="primary-action" onClick={() => startTeam(team)}>
                Reprendre
              </button>
            ) : (
              <button type="button" className="primary-action" onClick={() => startTeam(team)}>
                Commencer
              </button>
            )}
            <button
              type="button"
              className="secondary-action"
              disabled={team.status === 'standby'}
              onClick={() => stopTeam(team)}
            >
              Stop
            </button>
          </div>

          {showWarning ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-black text-red-700">
              Chronomètre bloqué — mettre les noms des porteurs avant de commencer.
            </div>
          ) : null}

          <div className="grid gap-3 md:grid-cols-[150px_minmax(0,1fr)]">
            <label>
              <span className="field-label">Mission</span>
              <select
                className="field-control"
                value={team.mission}
                onChange={(event) =>
                  updateTeam(team.id, (current) => ({
                    ...current,
                    mission: event.target.value as MissionType
                  }))
                }
              >
                {missions.map((mission) => (
                  <option key={mission} value={mission}>
                    {mission}
                  </option>
                ))}
              </select>
            </label>

            {team.mission === 'Autre...' ? (
              <label>
                <span className="field-label">Précision mission</span>
                <input
                  className="field-control"
                  value={team.customMission}
                  onChange={(event) =>
                    updateTeam(team.id, (current) => ({
                      ...current,
                      customMission: event.target.value
                    }))
                  }
                  placeholder="Préciser la mission"
                />
              </label>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="result-card">
              <span className="field-label">Bouteille</span>
              <select
                className="mt-2 min-h-10 w-full rounded-md border border-slate-200 bg-white px-3 font-black"
                value={team.bottleType}
                onChange={(event) =>
                  updateTeam(team.id, (current) => ({
                    ...current,
                    bottleType: event.target.value as BottleType
                  }))
                }
              >
                {bottleTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="result-card">
              <span className="field-label">Litres</span>
              <select
                className="mt-2 min-h-10 w-full rounded-md border border-slate-200 bg-white px-3 font-black"
                value={team.volume}
                onChange={(event) =>
                  updateTeam(team.id, (current) => ({
                    ...current,
                    volume: Number(event.target.value)
                  }))
                }
              >
                {bottleVolumes.map((volume) => (
                  <option key={volume} value={volume}>
                    {volume} L
                  </option>
                ))}
              </select>
            </label>

            <div className="result-card">
              <p className="field-label">Pression départ</p>
              <p className="mt-2 text-lg font-black">{team.startPressure} bar</p>
            </div>

            <div className="result-card">
              <p className="field-label">Temps</p>
              <p className={`mt-2 text-lg font-black ${critical ? 'text-red-700' : 'text-slate-950'}`}>
                {formatDuration(elapsedSeconds(team, now))}
              </p>
            </div>
          </div>

          <div className="grid gap-3 min-[420px]:grid-cols-3">
            {team.alarms.map((alarm, index) => (
              <label key={`${team.id}-alarm-${index}`}>
                <span className="field-label">Alarme {index + 1}</span>
                <input
                  className="field-control"
                  min="1"
                  type="number"
                  value={alarm}
                  onChange={(event) =>
                    updateTeam(team.id, (current) => {
                      const alarms = [...current.alarms] as [number, number, number];
                      alarms[index] = Math.max(1, Number(event.target.value) || 1);
                      return { ...current, alarms };
                    })
                  }
                />
              </label>
            ))}
          </div>

          <div className="grid gap-3">
            {team.people.map((person, index) => {
              const nameMissing = settings.namesRequired && !person.name.trim();
              const toneClasses = pressureToneClasses(person.pressure);

              return (
                <div key={person.id} className={`rounded-md border p-3 ${toneClasses.card}`}>
                  <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_minmax(110px,150px)_minmax(110px,130px)_minmax(104px,auto)] md:items-end">
                    <label>
                      <span className="flex items-center justify-between gap-2">
                        <span className="field-label">Porteur {index + 1}</span>
                        <span className={`rounded-md px-2 py-1 text-xs font-black ${toneClasses.badge}`}>
                          {toneClasses.label}
                        </span>
                      </span>
                      <input
                        autoComplete="off"
                        className={`field-control ${nameMissing ? 'border-red-400 bg-red-50' : ''}`}
                        value={person.name}
                        onChange={(event) =>
                          updateTeam(team.id, (current) => ({
                            ...current,
                            people: current.people.map((item) =>
                              item.id === person.id ? { ...item, name: event.target.value } : item
                            )
                          }))
                        }
                        placeholder="Nom et prénom"
                      />
                    </label>
                    <label>
                      <span className="field-label">NIP</span>
                      <input
                        autoComplete="off"
                        className="field-control"
                        value={person.nip}
                        onChange={(event) =>
                          updateTeam(team.id, (current) => ({
                            ...current,
                            people: current.people.map((item) =>
                              item.id === person.id ? { ...item, nip: event.target.value } : item
                            )
                          }))
                        }
                        placeholder="NIP"
                      />
                    </label>
                    <label>
                      <span className="field-label">Pression</span>
                      <input
                        className={`field-control text-center text-xl font-black ${toneClasses.input}`}
                        max={team.startPressure}
                        min="0"
                        type="number"
                        value={person.pressure}
                        onChange={(event) =>
                          updateTeam(team.id, (current) => ({
                            ...current,
                            people: current.people.map((item) =>
                              item.id === person.id
                                ? {
                                    ...item,
                                    pressure: clampNumber(event.target.value, 0, current.startPressure)
                                  }
                                : item
                            )
                          }))
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="secondary-action min-h-14 px-3"
                      disabled={team.people.length <= 2}
                      onClick={() => deletePerson(team, person.id)}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" className="secondary-action border-dashed" onClick={() => addPerson(team)}>
                Ajouter un porteur
              </button>
              <button type="button" className="secondary-action" onClick={() => addManualPressureControl(team)}>
                Contrôle pression
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderSurveillance = () => {
    if (!engagedTeams.length) {
      return <section className="panel text-center font-black text-slate-500">Aucune équipe active.</section>;
    }

    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {engagedTeams.map((team) => {
          const data = alarmInfo(team, now);
          const remainingSeconds =
            data.nextAlarm !== null ? Math.max(0, data.nextAlarm * 60 - elapsedSeconds(team, now)) : null;

          return (
            <section key={team.id} className="panel">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="panel-title">{team.label}</h2>
                  <p className="mt-1 text-sm font-bold text-slate-600">{teamMission(team)}</p>
                </div>
                <span className="rounded-md bg-red-50 px-3 py-2 text-sm font-black text-red-700">
                  {team.status === 'paused'
                    ? 'Pause'
                    : remainingSeconds === null
                      ? 'Plus de seuil'
                      : `Reste ${formatDuration(remainingSeconds)}`}
                </span>
              </div>

              <Gauge team={team} now={now} />

              <div className="result-card mt-4 text-center">
                <p className="field-label">Temps restant</p>
                <p className="mt-2 text-3xl font-black">
                  {remainingSeconds === null ? '—' : formatDuration(remainingSeconds)}
                </p>
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  const renderAlerts = () => (
    <section className="panel">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="panel-title">Alertes</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="secondary-action" onClick={exportPdf}>
            Générer un rapport
          </button>
          {activeAlarm ? (
            <button type="button" className="primary-action" onClick={validateAlarm}>
              Valider l’alarme
            </button>
          ) : null}
        </div>
      </div>

      {alarmHistory.length ? (
        <div className="grid gap-4">
          {alarmHistory.map((entry) => (
            <article
              key={entry.id}
              className={`rounded-md border p-4 ${
                entry.status === 'active' ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-black text-slate-950">{entry.teamLabel}</h3>
                  <p className="mt-1 text-sm font-bold text-slate-700">{entry.message}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    Déclenchée à {new Date(entry.triggeredAt).toLocaleTimeString('fr-CH')}
                  </p>
                  {entry.validatedAt ? (
                    <p className="mt-1 text-xs font-bold text-slate-500">
                      Validée à {new Date(entry.validatedAt).toLocaleTimeString('fr-CH')}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`rounded-md px-3 py-2 text-xs font-black ${
                    entry.status === 'active' ? 'bg-operation-accent text-white' : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {entry.status === 'active' ? 'Active' : 'Validée'}
                </span>
              </div>

              <div className="mt-4 rounded-md border border-slate-200 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="font-black text-slate-800">Contrôles de pression</h4>
                  <button type="button" className="secondary-action min-h-10 px-3 py-2 text-sm" onClick={() => addAlarmControl(entry)}>
                    Ajouter un contrôle
                  </button>
                </div>

                {entry.controls.length ? (
                  <div className="mt-3 grid gap-3">
                    {entry.controls.map((control, controlIndex) => (
                      <div key={control.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                        <label>
                          <span className="field-label">Heure du contrôle {controlIndex + 1}</span>
                          <input
                            className="field-control"
                            type="datetime-local"
                            value={control.time}
                            onChange={(event) =>
                              updateAlarmControl(entry.id, control.id, (current) => ({
                                ...current,
                                time: event.target.value
                              }))
                            }
                          />
                        </label>

                        <div className="mt-3 grid gap-3 md:grid-cols-2">
                          {control.pressures.map((pressure, pressureIndex) => (
                            <div key={`${control.id}-${pressureIndex}`} className="rounded-md bg-white p-3">
                              <p className="font-black text-slate-800">{pressure.label}</p>
                              <p className="mt-1 text-xs font-bold text-slate-500">NIP : {pressure.nip || '—'}</p>
                              <label className="mt-3 block">
                                <span className="field-label">Pression contrôlée</span>
                                <input
                                  className="field-control"
                                  min="0"
                                  type="number"
                                  value={pressure.pressure}
                                  onChange={(event) =>
                                    updateAlarmControl(entry.id, control.id, (current) => ({
                                      ...current,
                                      pressures: current.pressures.map((item, index) =>
                                        index === pressureIndex
                                          ? { ...item, pressure: clampNumber(event.target.value, 0, 500) }
                                          : item
                                      )
                                    }))
                                  }
                                />
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-md bg-slate-50 p-4 text-center font-bold text-slate-500">
                    Aucun contrôle saisi.
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-md bg-slate-50 p-5 text-center font-black text-slate-500">
          Aucune alarme dans l’historique.
        </p>
      )}
    </section>
  );

  const renderSettings = () => (
    <section className="panel">
      <h2 className="panel-title">Réglages surveillance ARI</h2>
      <div className="mt-4 form-grid">
        <label>
          <span className="field-label">Type de bouteille</span>
          <select
            className="field-control"
            value={settings.bottleType}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                bottleType: event.target.value as BottleType
              }))
            }
          >
            {bottleTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="field-label">Mode bouteille</span>
          <select
            className="field-control"
            value={settings.bottleMode}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                bottleMode: event.target.value as BottleMode
              }))
            }
          >
            <option value="mono">Mono</option>
            <option value="bi">Bi</option>
          </select>
        </label>

        <label>
          <span className="field-label">Volume</span>
          <select
            className="field-control"
            value={settings.volume}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                volume: Number(event.target.value)
              }))
            }
          >
            {bottleVolumes.map((volume) => (
              <option key={volume} value={volume}>
                {volume} L
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="field-label">Pression initiale</span>
          <select
            className="field-control"
            value={settings.startPressure}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                startPressure: Number(event.target.value)
              }))
            }
          >
            {startPressures.map((pressure) => (
              <option key={pressure} value={pressure}>
                {pressure} bar
              </option>
            ))}
          </select>
        </label>

        <fieldset className="form-span-full grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 min-[420px]:grid-cols-3">
          <legend className="px-1 text-sm font-black text-slate-700">Temps des alarmes</legend>
          {settings.alarms.map((alarm, index) => (
            <label key={`global-alarm-${index}`}>
              <span className="field-label">Alarme {index + 1}</span>
              <input
                className="field-control"
                min="1"
                type="number"
                value={alarm}
                onChange={(event) =>
                  setSettings((current) => {
                    const alarms = [...current.alarms] as [number, number, number];
                    alarms[index] = Math.max(1, Number(event.target.value) || 1);
                    return { ...current, alarms };
                  })
                }
              />
            </label>
          ))}
        </fieldset>

        <label>
          <span className="field-label">Noms obligatoires</span>
          <select
            className="field-control"
            value={settings.namesRequired ? 'yes' : 'no'}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                namesRequired: event.target.value === 'yes'
              }))
            }
          >
            <option value="no">Non</option>
            <option value="yes">Oui</option>
          </select>
        </label>

        <label>
          <span className="field-label">Flash d’alerte</span>
          <select
            className="field-control"
            value={settings.flashEnabled ? 'yes' : 'no'}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                flashEnabled: event.target.value === 'yes'
              }))
            }
          >
            <option value="no">Non</option>
            <option value="yes">Oui</option>
          </select>
        </label>
      </div>

      <button type="button" className="primary-action mt-4 w-full" onClick={applySettingsToTeams}>
        Appliquer aux équipes
      </button>
      <p className="mt-3 rounded-md bg-slate-50 p-3 text-sm font-bold text-slate-600">
        Sauvegarde automatique sur cet appareil. Les données ne sont pas envoyées à un serveur.
      </p>
      <button
        type="button"
        className="secondary-action mt-3 w-full border-red-200 text-red-700"
        onClick={resetSurveillance}
      >
        Réinitialiser la surveillance
      </button>
    </section>
  );

  return (
    <AppLayout title="ECAir" subtitle="Surveillance ARI — suivi des porteurs">
      {startWarningTeamId ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm font-black text-red-700">
          Chronomètre bloqué — mettre les noms des porteurs avant de commencer.
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)] xl:items-start">
        <aside className="grid gap-4 xl:sticky xl:top-4">
          <section className="panel">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 text-left"
              onClick={() => setGeneralOpen((current) => !current)}
            >
              <span className="panel-title">Données générales</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-700">
                {engagedTeams.length} active
              </span>
            </button>

            {generalOpen ? (
              <div className="mt-4 grid gap-3">
                <label>
                  <span className="field-label">Adresse</span>
                  <input
                    autoComplete="off"
                    className="field-control"
                    value={general.address}
                    onChange={(event) => setGeneral((current) => ({ ...current, address: event.target.value }))}
                    placeholder="Rue, localité, point d'accès"
                  />
                </label>
                <label>
                  <span className="field-label">Chef d’intervention</span>
                  <input
                    autoComplete="off"
                    className="field-control"
                    value={general.interventionChief}
                    onChange={(event) =>
                      setGeneral((current) => ({ ...current, interventionChief: event.target.value }))
                    }
                  />
                </label>
                <label>
                  <span className="field-label">Surveillant</span>
                  <input
                    autoComplete="off"
                    className="field-control"
                    value={general.supervisor}
                    onChange={(event) => setGeneral((current) => ({ ...current, supervisor: event.target.value }))}
                  />
                </label>
                <label>
                  <span className="field-label">Numéro SAE</span>
                  <input
                    autoComplete="off"
                    className="field-control"
                    value={general.sae}
                    onChange={(event) => setGeneral((current) => ({ ...current, sae: event.target.value }))}
                  />
                </label>
              </div>
            ) : null}
          </section>

          <section className="panel">
            <h2 className="panel-title">Progression alarmes</h2>
            <div className="mt-4">{renderProgress()}</div>
          </section>
        </aside>

        <section className="grid min-w-0 gap-4">
          <nav className="hidden gap-2 rounded-md border border-slate-300 bg-white p-2 shadow-panel md:grid md:grid-cols-4">
            {tabLabels.map((tab) => (
              <TabButton key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
                {tab.label}
                {tab.id === 'alerts' && alarmHistory.length ? ` (${alarmHistory.length})` : ''}
              </TabButton>
            ))}
          </nav>

          {activeTab === 'surveillance' ? renderSurveillance() : null}
          {activeTab === 'teams' ? (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-black text-slate-950">Équipes</h2>
                <button type="button" className="primary-action" onClick={addTeam}>
                  Ajouter
                </button>
              </div>
              <div className="grid gap-4">{orderedTeams.map(renderTeamCard)}</div>
            </div>
          ) : null}
          {activeTab === 'alerts' ? renderAlerts() : null}
          {activeTab === 'settings' ? renderSettings() : null}
        </section>
      </div>

      <nav className="sticky bottom-3 z-20 grid grid-cols-4 gap-2 rounded-md border border-slate-300 bg-white/95 p-2 shadow-panel backdrop-blur md:hidden">
        {tabLabels.map((tab) => (
          <TabButton key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
            {tab.shortLabel}
          </TabButton>
        ))}
      </nav>

      {activeAlarm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-950/70 p-4">
          <section className="w-full max-w-md rounded-md bg-white p-6 text-center shadow-2xl ring-4 ring-red-200">
            <p className="text-xs font-black uppercase tracking-[0.25em] text-red-700">Alarme active</p>
            <h2 className="mt-3 text-2xl font-black text-slate-950">{activeAlarm.teamLabel}</h2>
            <p className="mt-2 font-bold text-slate-700">{activeAlarm.message}</p>
            <button type="button" className="primary-action mt-5 w-full" onClick={validateAlarm}>
              Valider l’alarme
            </button>
          </section>
        </div>
      ) : null}
    </AppLayout>
  );
}
