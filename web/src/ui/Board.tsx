import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  acknowledge,
  addTeam,
  canAddTeam,
  clearTimeAnomaly,
  createSession,
  engagedCount,
  exitWearers,
  findTeam,
  formatClock,
  globalAlarmLevel,
  markTimeAnomaly,
  prepareTeam,
  recordControl,
  releaseTeam,
  remainingMs,
  removeTeam,
  setSpeed,
  soundLevel,
  startTeam,
  teamAlarmLevel,
  teamStatus,
  tick,
  toggleRetreat,
  unackedAlarms
} from '../core/engine';
import { clearSession, loadSession, saveSession } from '../core/persistence';
import { buildScenario, type ScenarioId } from '../core/scenarios';
import type { Session } from '../core/types';
import { keepScreenOn, patterns, readBattery, setSoundLevel, unlockAudio, type BatteryInfo } from '../platform/feedback';
import { IconBattery, IconBell, IconGear, IconList, IconPlus, StatusIcon } from './icons';
import { ControlSheet, ExitSheet, HistoryPanel, PrepareSheet, SettingsPanel, TestPanel } from './sheets';
import { TeamCard, type DesignId, type TeamAction } from './TeamCard';

type SheetState =
  | { kind: 'prepare' | 'control' | 'exit'; teamId: string }
  | { kind: 'test' | 'history' | 'settings' }
  | null;

type Props = {
  design: DesignId;
  theme?: 'day' | 'night';
  scenario?: ScenarioId;
  /** Instance principale : persistance, sons, écran allumé. Les aperçus sont muets et éphémères. */
  live?: boolean;
  onDesignChange?: (d: DesignId) => void;
  onOpenCompare?: () => void;
  /** Appelé quand une alarme sonne alors que l'application est masquée (page de comparaison). */
  onLiveAlarm?: () => void;
};

/** Choix de la grille selon la place réellement disponible (et non le type d'appareil). */
const layoutFor = (n: number, w: number, h: number) => {
  const narrow = w < 720;
  if (narrow) return { cols: 1, rows: 0, narrow: true };
  const landscape = w >= h;
  if (landscape) {
    if (n <= 1) return { cols: 1, rows: 1, narrow: false };
    if (n === 2) return { cols: 2, rows: 1, narrow: false };
    if (n === 3) return w >= 1100 ? { cols: 3, rows: 1, narrow: false } : { cols: 2, rows: 2, narrow: false };
    if (n === 4) return { cols: 2, rows: 2, narrow: false };
    return { cols: 3, rows: 2, narrow: false };
  }
  if (n <= 2) return { cols: 1, rows: n, narrow: false };
  if (n <= 4) return { cols: 2, rows: 2, narrow: false };
  return { cols: 2, rows: 3, narrow: false };
};

export const Board = ({ design, theme: initialTheme = 'day', scenario, live = false, onDesignChange, onOpenCompare, onLiveAlarm }: Props) => {
  const [session, setSession] = useState<Session>(() => {
    const now = Date.now();
    if (scenario) return buildScenario(scenario, now);
    return (live && loadSession()) || buildScenario('available', now);
  });
  const [now, setNow] = useState(() => Date.now());
  const [sheet, setSheet] = useState<SheetState>(null);
  const [theme, setTheme] = useState(initialTheme);
  const [battery, setBattery] = useState<BatteryInfo>(null);
  const [visualTest, setVisualTest] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [size, setSize] = useState({ w: 1280, h: 800 });
  const rootRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef({ wall: Date.now(), mono: performance.now() });

  useEffect(() => setTheme(initialTheme), [initialTheme]);
  useEffect(() => {
    if (scenario) setSession(buildScenario(scenario, Date.now()));
  }, [scenario]);

  // Mesure du conteneur (fonctionne aussi pour les aperçus de la page de comparaison)
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Horloge : le temps est recalculé à partir des références, jamais incrémenté.
  useEffect(() => {
    const id = window.setInterval(() => {
      const wall = Date.now();
      const mono = performance.now();
      const drift = wall - clockRef.current.wall - (mono - clockRef.current.mono);
      clockRef.current = { wall, mono };
      setNow(wall);
      setSession((s) => {
        let next = s;
        if (Math.abs(drift) > 5000 && engagedCount(s) > 0) next = markTimeAnomaly(next, wall, drift);
        const r = tick(next, wall);
        if (live && r.fired.some((a) => a.level === 'critical')) navigator.vibrate?.(0);
        return r.session;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [live]);

  // Persistance immédiate à chaque changement (instance principale uniquement)
  useEffect(() => {
    if (live) setSaveError(!saveSession(session));
  }, [session, live]);

  // Sorties matérielles pilotées par l'état métier
  const sLevel = soundLevel(session);
  useEffect(() => {
    if (live) setSoundLevel(sLevel);
    if (sLevel && onLiveAlarm) onLiveAlarm();
  }, [sLevel, live, onLiveAlarm]);
  const engaged = engagedCount(session);
  useEffect(() => {
    if (live) void keepScreenOn(engaged > 0);
  }, [engaged, live]);
  useEffect(() => {
    if (!live) return;
    const read = () => void readBattery().then(setBattery);
    read();
    const id = window.setInterval(read, 30_000);
    return () => window.clearInterval(id);
  }, [live]);
  useEffect(() => () => { if (live) setSoundLevel(null); }, [live]);

  const update = useCallback((fn: (s: Session, now: number) => Session) => setSession((s) => fn(s, Date.now())), []);

  const onAction = (teamId: string, a: TeamAction) => {
    if (live) unlockAudio();
    switch (a) {
      case 'prepare': case 'control': case 'exit': setSheet({ kind: a, teamId }); break;
      case 'start': update((s, t) => startTeam(s, teamId, t)); if (live) patterns.start(); break;
      case 'ack': update((s, t) => acknowledge(s, teamId, t)); break;
      case 'retreat': update((s, t) => toggleRetreat(s, teamId, t)); break;
      case 'release': update((s, t) => releaseTeam(s, teamId, t)); break;
      case 'remove': update((s, t) => removeTeam(s, teamId, t)); break;
    }
  };

  const { cols, rows, narrow } = layoutFor(session.teams.length, size.w, size.h);
  const medium = !narrow && size.w < 1200;
  const gLevel = globalAlarmLevel(session);
  const ringing = session.teams.filter((t) => unackedAlarms(t).length);
  const alarmTeams = session.teams.filter((t) => teamAlarmLevel(t));
  const showStrip = narrow || session.teams.length > 4;
  const scrollTo = (id: string) => rootRef.current?.querySelector(`#team-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const alarmBanner = ringing.length ? (
    <button type="button" className="sheet-alarm" onClick={() => setSheet(null)}>
      ALARME {ringing.map((t) => t.label).join(', ')} — toucher pour revenir au tableau
    </button>
  ) : undefined;

  const sheetTeam = sheet && 'teamId' in sheet ? findTeam(session, sheet.teamId) : undefined;

  return (
    <div
      ref={rootRef}
      className={`eca-app theme-${theme} design-${design}${narrow ? ' is-narrow' : ''}${medium ? ' is-medium' : ''}${visualTest ? ' visual-test' : ''}`}
      onPointerDown={live ? unlockAudio : undefined}
    >
      <div className="proto-bar">
        PROTOTYPE NON VALIDÉ · DONNÉES FICTIVES{!narrow && ' · NE PAS UTILISER EN INTERVENTION'}
        {session.speed !== 1 && <strong> · DÉMO ×{session.speed}</strong>}
      </div>

      <header className="app-head">
        <div className="brand">
          <span className="brand-mark" title="Emplacement du logo officiel ECA (à fournir)">ECA</span>
          {!narrow && !medium && <span className="brand-name">Surveillance</span>}
        </div>
        <span className="head-clock tabnum">{new Date(now).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })}</span>
        {!narrow && (
          <span className="head-chip head-bat" title="Batterie">
            <IconBattery size={20} /> {battery ? `${Math.round(battery.level * 100)} %` : 'n/d'}
          </span>
        )}
        {!narrow && (
          <span className="head-chip head-hw" title="Alarmes matérielles du navigateur : son oui, vibration selon appareil, flash non">
            Son ✓ · Flash ✕{!medium && ' (web)'}
          </span>
        )}
        <span className="head-chip"><strong className="tabnum">{engaged}</strong>&nbsp;{narrow ? 'eng.' : `engagée${engaged > 1 ? 's' : ''}`}</span>
        {narrow ? null : gLevel ? (
          <button type="button" className={`global-alarm ga-${gLevel}`} onClick={() => alarmTeams[0] && scrollTo(alarmTeams[0].id)}>
            <StatusIcon status="alarm" size={22} /> {alarmTeams.map((t) => t.label.replace('Équipe ', 'É')).join(' ')}
          </button>
        ) : (
          <span className="global-ok">Aucune alarme</span>
        )}
        <span className="head-spacer" />
        {!narrow && canAddTeam(session) && (
          <button type="button" className="btn btn-primary btn-min head-add" onClick={() => update(addTeam)}>
            <IconPlus /> {medium ? 'ÉQUIPE' : 'AJOUTER UNE ÉQUIPE'}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-min head-icon" onClick={() => setSheet({ kind: 'test' })} aria-label="Tester les alarmes"><IconBell /><span>Test</span></button>
        <button type="button" className="btn btn-ghost btn-min head-icon" onClick={() => setSheet({ kind: 'history' })} aria-label="Historique"><IconList /><span>Journal</span></button>
        <button type="button" className="btn btn-ghost btn-min head-icon" onClick={() => setSheet({ kind: 'settings' })} aria-label="Réglages"><IconGear /><span>Réglages</span></button>
      </header>

      {session.timeAnomaly && (
        <div className="anomaly">
          Incohérence de l’horloge détectée : les durées affichées peuvent être fausses. Contrôler avec le moyen de secours.
          <button type="button" className="btn btn-ghost btn-min" onClick={() => update((s) => clearTimeAnomaly(s))}>J’ai vérifié</button>
        </div>
      )}
      {saveError && <div className="anomaly">Échec de l’enregistrement local : les données pourraient être perdues en cas de fermeture.</div>}

      {showStrip && (
        <nav className="strip" aria-label="Toutes les équipes">
          {session.teams.map((t) => {
            const st = teamStatus(t);
            const lv = teamAlarmLevel(t);
            const running = t.phase === 'engaged' || t.phase === 'retreat';
            return (
              <button key={t.id} type="button" className={`strip-chip st-${st === 'alarm' ? lv : st}`} onClick={() => scrollTo(t.id)}>
                <StatusIcon status={st} size={18} />
                <span>{t.label.replace('Équipe ', 'É')}</span>
                {running && <span className="tabnum">{formatClock(remainingMs(t, now, session.speed))}</span>}
              </button>
            );
          })}
        </nav>
      )}

      <main
        className="grid"
        style={narrow ? undefined : { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
      >
        {session.teams.map((t) => (
          <TeamCard key={t.id} team={t} session={session} now={now} design={design} narrow={narrow || session.teams.length > 2} onAction={(a) => onAction(t.id, a)} />
        ))}
        {narrow && canAddTeam(session) && (
          <button type="button" className="btn btn-primary btn-main add-tile" onClick={() => update(addTeam)}>
            <IconPlus /> AJOUTER UNE ÉQUIPE
          </button>
        )}
      </main>


      {sheet?.kind === 'prepare' && sheetTeam && (
        <PrepareSheet
          team={sheetTeam}
          session={session}
          alarmBanner={alarmBanner}
          onClose={() => setSheet(null)}
          onSave={(v) => { update((s, t) => prepareTeam(s, sheetTeam.id, v, t)); setSheet(null); }}
          onStart={(v) => { update((s, t) => startTeam(prepareTeam(s, sheetTeam.id, v, t), sheetTeam.id, t)); if (live) patterns.start(); setSheet(null); }}
        />
      )}
      {sheet?.kind === 'control' && sheetTeam && (
        <ControlSheet team={sheetTeam} alarmBanner={alarmBanner} onClose={() => setSheet(null)} onValidate={(p) => { update((s, t) => recordControl(s, sheetTeam.id, p, t)); setSheet(null); }} />
      )}
      {sheet?.kind === 'exit' && sheetTeam && (
        <ExitSheet team={sheetTeam} alarmBanner={alarmBanner} onClose={() => setSheet(null)} onConfirm={(ids, p) => { update((s, t) => exitWearers(s, sheetTeam.id, ids, p, t)); setSheet(null); }} />
      )}
      {sheet?.kind === 'test' && (
        <TestPanel battery={battery} onClose={() => setSheet(null)} onVisualTest={() => { setSheet(null); setVisualTest(true); window.setTimeout(() => setVisualTest(false), 4000); }} />
      )}
      {sheet?.kind === 'history' && <HistoryPanel session={session} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'settings' && (
        <SettingsPanel
          design={design}
          theme={theme}
          speed={session.speed}
          engaged={engaged}
          onClose={() => setSheet(null)}
          onDesign={(d) => onDesignChange?.(d)}
          onCompare={onOpenCompare}
          onTheme={setTheme}
          onSpeed={(n) => update((s, t) => setSpeed(s, n, t))}
          onScenario={(sc) => {
            if (engagedCount(session) > 0) return; // ne jamais écraser un engagement actif
            if (sc === 'reset') { clearSession(); setSession(createSession()); }
            else setSession(buildScenario(sc, Date.now()));
            setSheet(null);
          }}
        />
      )}
    </div>
  );
};
