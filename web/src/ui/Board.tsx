import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  acknowledge,
  alarmSignal,
  addTeam,
  canAddTeam,
  clearTimeAnomaly,
  createSession,
  engagedCount,
  exitWearers,
  findTeam,
  formatClock,
  globalAlarmLevel,
  isWatching,
  markClockUnsure,
  markTimeAnomaly,
  plannedNotifications,
  prepareTeam,
  recordControl,
  releaseTeam,
  renameWearer,
  remainingMs,
  removeTeam,
  setSpeed,
  shiftClock,
  startTeam,
  teamAlarmLevel,
  teamStatus,
  tick,
  unackedAlarms
} from '../core/engine';
import { clockChanged, loadDemoMode, loadSession, loadAcceptance, saveAcceptance, loadSwitch, moveAcceleratedSession, saveDemoMode, saveSession, saveSwitch, type ClockRef } from '../core/persistence';
import { buildScenario, type ScenarioId } from '../core/scenarios';
import ecaLogo from '../assets/eca-logo.png';

/** Vitesse à l'activation du mode démo : ×30. Choix : ×1, ×30, ×60. Hors démo : toujours ×1 (D-35). */
export const DEMO_DEFAULT_SPEED = 30;
const demo = (s: Session, now: number) => (s.speed === DEMO_DEFAULT_SPEED ? s : { ...setSpeed(s, DEMO_DEFAULT_SPEED, now), journal: s.journal });
const fresh = (demoMode: boolean, now: number) => (demoMode ? demo(createSession(), now) : createSession());
const clockRef = (): ClockRef => { const mono = monoNow(); return { mono, offset: Date.now() - mono }; };

/** Équipes et journal du mode demandé. Dans l'APK, une heure modifiée app fermée est signalée. */
const open = (demoMode: boolean, now: number): { session: Session; unreadable: boolean } => {
  const l = loadSession(demoMode);
  if (!l.session) return { session: fresh(demoMode, now), unreadable: l.unreadable };
  const unsure = isNative() && l.clock && clockChanged(l.clock, clockRef());
  return { session: unsure ? markClockUnsure(l.session, now) : l.session, unreadable: false };
};
import type { Session } from '../core/types';
import { androidBridge } from '../platform/android';
import { buzz, isNative, monoNow, outputFault, playOnce, readBattery, setAlarm, setWatching, unlockAudio, type BatteryInfo } from '../platform/feedback';
import { IconBell, IconGear, IconList, IconPlus, StatusIcon } from './icons';
import { ControlSheet, ExitSheet, HistoryPanel, LegalSheet, NameSheet, PrepareSheet, SettingsPanel, TestPanel } from './sheets';
import { TeamCard, type DesignId, type TeamAction } from './TeamCard';

type SheetState =
  | { kind: 'prepare' | 'control' | 'exit'; teamId: string }
  | { kind: 'name'; teamId: string; wearerId: string }
  | { kind: 'test' | 'history' | 'settings' | 'legal' }
  | null;

type Props = {
  design: DesignId;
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

export const Board = ({ design, scenario, live = false, onLiveAlarm }: Props) => {
  const [initial] = useState(() => {
    const now = Date.now();
    if (!live) return { session: demo(buildScenario(scenario ?? 'available', now), now), unreadable: false, demoMode: true };
    const damaged = moveAcceleratedSession();
    const demoMode = loadDemoMode();
    const o = open(demoMode, now);
    return { ...o, unreadable: o.unreadable || damaged, demoMode };
  });
  const [session, setSession] = useState<Session>(initial.session);
  /** Mode démo : accélération du temps. Désactivé par défaut (demande de Steve, D-35). */
  const [demoMode, setDemoMode] = useState(initial.demoMode);
  const [unreadable, setUnreadable] = useState(initial.unreadable);
  const [flashOn, setFlashOn] = useState(() => loadSwitch('flash'));
  const [vibrationOn, setVibrationOn] = useState(() => loadSwitch('vibreur'));
  const [fault, setFault] = useState<ReturnType<typeof outputFault>>(null);
  const [now, setNow] = useState(() => Date.now());
  const [sheet, setSheet] = useState<SheetState>(null);
  const [accepted, setAccepted] = useState(loadAcceptance);
  const [battery, setBattery] = useState<BatteryInfo>(null);
  const [visualTest, setVisualTest] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [size, setSize] = useState({ w: 1280, h: 800 });
  const rootRef = useRef<HTMLDivElement>(null);
  const offset = useRef(clockRef().offset);

  useEffect(() => {
    if (scenario) setSession(demo(buildScenario(scenario, Date.now()), Date.now()));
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
    const beat = () => {
      const wall = Date.now();
      const current = clockRef().offset;
      const drift = current - offset.current;
      const shifted = Math.abs(drift) > 5000;
      if (shifted) offset.current = current;
      setNow(wall);
      setSession((s) => {
        let next = s;
        if (shifted && isNative()) next = shiftClock(next, drift, wall);
        else if (shifted && engagedCount(s) > 0) next = markTimeAnomaly(next, wall, drift);
        return tick(next, wall).session;
      });
      if (live) setFault(outputFault());
    };
    const id = window.setInterval(beat, 250);
    // Écran verrouillé, Android ralentit les minuteries de la page : l'APK appelle ce battement chaque seconde.
    if (live) (window as unknown as { ecaBattement?: () => void }).ecaBattement = beat;
    return () => window.clearInterval(id);
  }, [live]);

  // Persistance immédiate à chaque changement, puis notifications de secours recalées (instance principale uniquement)
  useEffect(() => {
    if (!live) return;
    setSaveError(!saveSession(session, demoMode, isNative() ? clockRef() : null));
    androidBridge()?.schedule(JSON.stringify(plannedNotifications(session, Date.now()).map(({ level, ...n }) => ({ ...n, critical: level === 'critical' }))));
  }, [session, demoMode, live]);

  // Sorties matérielles pilotées par l'état métier
  const signal = alarmSignal(session);
  const ringing = session.teams.filter((t) => unackedAlarms(t).length);
  const alarmText = ringing.map((t) => `${t.label} : ${unackedAlarms(t).slice(-1)[0].label}`).join(' · ');
  const watching = isWatching(session);
  // La surveillance est activée avant l'alarme : l'app est alors déjà maintenue active.
  useEffect(() => {
    if (live) void setWatching(watching);
  }, [watching, live]);
  useEffect(() => {
    if (live) setAlarm(signal, vibrationOn, flashOn, alarmText);
    if (signal && onLiveAlarm) onLiveAlarm();
  }, [signal, vibrationOn, flashOn, alarmText, live, onLiveAlarm]);
  const engaged = engagedCount(session);
  useEffect(() => {
    if (!live) return;
    const read = () => void readBattery().then(setBattery);
    read();
    const id = window.setInterval(read, 5000);
    return () => window.clearInterval(id);
  }, [live]);
  useEffect(() => () => { if (live) setAlarm(null, false, false, ''); }, [live]);

  const update = useCallback((fn: (s: Session, now: number) => Session) => setSession((s) => fn(s, Date.now())), []);

  const started = () => { if (live) { playOnce('start'); if (vibrationOn) buzz(1); } };
  /** Mode normal ↔ mode démo, chacun avec ses équipes et son journal. Impossible pendant un engagement. */
  const switchDemo = (on: boolean) => {
    if (on === demoMode || engaged > 0) return;
    const o = open(on, Date.now());
    saveDemoMode(on);
    setDemoMode(on);
    setSession(o.session);
    setUnreadable(o.unreadable);
  };

  const onAction = (teamId: string, a: TeamAction) => {
    if (live) unlockAudio();
    switch (a) {
      case 'prepare': case 'control': case 'exit': setSheet({ kind: a, teamId }); break;
      case 'start': update((s, t) => startTeam(s, teamId, t)); started(); break;
      case 'ack': update((s, t) => acknowledge(s, teamId, t)); break;
      case 'release': update((s, t) => releaseTeam(s, teamId, t)); break;
      case 'remove': update((s, t) => removeTeam(s, teamId, t)); break;
    }
  };

  const { cols, rows, narrow } = layoutFor(session.teams.length, size.w, size.h);
  // Téléphone en paysage : page défilante, chronomètre à gauche, porteurs et commandes à droite (comme l'iPhone).
  const short = !narrow && size.h < 480;
  const flow = narrow || short;
  const medium = !narrow && size.w < 1200;
  const gLevel = globalAlarmLevel(session);
  const alarmTeams = session.teams.filter((t) => teamAlarmLevel(t));
  const showStrip = (flow && session.teams.length > 1) || session.teams.length > 4;
  const scrollTo = (id: string) => rootRef.current?.querySelector(`#team-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const alarmBanner = ringing.length ? (
    <button type="button" className="sheet-alarm" onClick={() => setSheet(null)}>
      ALARME {ringing.map((t) => t.label).join(', ')} — toucher pour revenir au tableau
    </button>
  ) : undefined;

  const sheetTeam = sheet && 'teamId' in sheet ? findTeam(session, sheet.teamId) : undefined;
  const sheetWearer = sheet?.kind === 'name' ? sheetTeam?.wearers.find((w) => w.id === sheet.wearerId) : undefined;

  return (
    <div
      ref={rootRef}
      className={`eca-app theme-std design-${design}${flow ? ' is-narrow' : ''}${short ? ' is-short' : ''}${medium ? ' is-medium' : ''}${visualTest ? ' visual-test' : ''}`}
      onPointerDown={live ? unlockAudio : undefined}
    >
      <header className="app-head">
        <div className="brand">
          <img className="brand-logo" src={ecaLogo} alt="ECA" />
          {!narrow && <span className="brand-name">Surveillance</span>}
        </div>
        <span className="head-clock tabnum">{new Date(now).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })}</span>
        {narrow ? null : gLevel ? (
          <button type="button" className={`global-alarm ga-${gLevel}`} onClick={() => alarmTeams[0] && scrollTo(alarmTeams[0].id)}>
            <StatusIcon status="alarm" size={22} /> {alarmTeams.map((t) => t.label.replace('Équipe ', 'É')).join(' ')}
          </button>
        ) : (
          <span className="global-ok">Aucune alarme</span>
        )}
        <span className="head-spacer" />
        {!flow && canAddTeam(session) && (
          <button type="button" className="btn btn-primary btn-min head-add" onClick={() => update(addTeam)}>
            <IconPlus /> {medium ? 'ÉQUIPE' : 'AJOUTER UNE ÉQUIPE'}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-min head-icon" onClick={() => setSheet({ kind: 'test' })} aria-label="Tester les alarmes"><IconBell /></button>
        <button type="button" className="btn btn-ghost btn-min head-icon" onClick={() => setSheet({ kind: 'history' })} aria-label="Journal"><IconList /></button>
        <button type="button" className="btn btn-ghost btn-min head-icon" onClick={() => setSheet({ kind: 'settings' })} aria-label="Réglages"><IconGear /></button>
      </header>

      {live && demoMode && <div className="proto-bar">MODE DÉMO · temps ×{session.speed} · données fictives</div>}
      {session.timeAnomaly && (
        <div className="anomaly">
          Heure de l’appareil modifiée : contrôler les durées avec le moyen de secours.
          <button type="button" className="btn btn-ghost btn-min" onClick={() => update((s) => clearTimeAnomaly(s))}>J’ai vérifié</button>
        </div>
      )}
      {saveError && <div className="anomaly">Échec de l’enregistrement : les données pourraient être perdues si l’app se ferme.</div>}
      {unreadable && (
        <div className="anomaly">
          Les données enregistrées sont illisibles : le tableau repart à zéro. Vérifier les équipes engagées.
          <button type="button" className="btn btn-ghost btn-min" onClick={() => setUnreadable(false)}>Compris</button>
        </div>
      )}
      {watching && fault === 'sound' && <div className="anomaly">Son interrompu : l’alarme risque de ne pas sonner.</div>}
      {watching && fault === 'volume' && <div className="anomaly">Volume des alarmes trop bas : l’augmenter avec les boutons latéraux.</div>}

      {showStrip && (
        <nav className="strip" aria-label="Toutes les équipes">
          {session.teams.map((t) => {
            const st = teamStatus(t);
            const lv = teamAlarmLevel(t);
            const running = t.phase === 'engaged';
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
        style={flow ? undefined : { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(max-content, 1fr))` }}
      >
        {session.teams.map((t) => (
          <TeamCard key={t.id} team={t} session={session} now={now} design={design} narrow={flow || session.teams.length > 2} onAction={(a) => onAction(t.id, a)} onWearer={(wearerId) => setSheet(t.phase === 'idle' ? { kind: 'prepare', teamId: t.id } : { kind: 'name', teamId: t.id, wearerId })} />
        ))}
        {flow && canAddTeam(session) && (
          <button type="button" className="btn btn-primary btn-main add-tile" onClick={() => update(addTeam)}>
            <IconPlus /> AJOUTER UNE ÉQUIPE
          </button>
        )}
      </main>

      <footer className="app-foot">ECA Surveillance · version <strong className="tabnum">V{__APP_VERSION__}</strong></footer>


      {sheet?.kind === 'prepare' && sheetTeam && (
        <PrepareSheet
          team={sheetTeam}
          session={session}
          alarmBanner={alarmBanner}
          onClose={() => setSheet(null)}
          onSave={(v) => { update((s, t) => prepareTeam(s, sheetTeam.id, v, t)); setSheet(null); }}
          onStart={(v) => { update((s, t) => startTeam(prepareTeam(s, sheetTeam.id, v, t), sheetTeam.id, t)); started(); setSheet(null); }}
        />
      )}
      {sheet?.kind === 'name' && sheetTeam && sheetWearer && (
        <NameSheet team={sheetTeam} wearer={sheetWearer} session={session} alarmBanner={alarmBanner} onClose={() => setSheet(null)} onSave={(name) => { update((s, t) => renameWearer(s, sheetTeam.id, sheetWearer.id, name, t)); setSheet(null); }} />
      )}
      {sheet?.kind === 'control' && sheetTeam && (
        <ControlSheet team={sheetTeam} alarmBanner={alarmBanner} onClose={() => setSheet(null)} onValidate={(p) => { update((s, t) => recordControl(s, sheetTeam.id, p, t)); setSheet(null); }} />
      )}
      {sheet?.kind === 'exit' && sheetTeam && (
        <ExitSheet team={sheetTeam} alarmBanner={alarmBanner} onClose={() => setSheet(null)} onConfirm={(ids, p) => { update((s, t) => exitWearers(s, sheetTeam.id, ids, p, t)); setSheet(null); }} />
      )}
      {sheet?.kind === 'test' && (
        <TestPanel battery={battery} alarmBanner={alarmBanner} flashOn={flashOn} vibrationOn={vibrationOn} onClose={() => setSheet(null)} onVisualTest={() => { setSheet(null); setVisualTest(true); window.setTimeout(() => setVisualTest(false), 4000); }} />
      )}
      {sheet?.kind === 'history' && <HistoryPanel session={session} demo={demoMode} alarmBanner={alarmBanner} onClose={() => setSheet(null)} />}
      {/* Déclaration à accepter (D-47) : jamais par-dessus une surveillance, une alarme ou une autre fenêtre. */}
      {live && !accepted && !sheet && !visualTest && !watching && (
        <LegalSheet onAccept={() => { const at = Date.now(); saveAcceptance(at); setAccepted(at); }} />
      )}
      {sheet?.kind === 'legal' && <LegalSheet accepted={accepted} alarmBanner={alarmBanner} onClose={() => setSheet({ kind: 'settings' })} />}
      {sheet?.kind === 'settings' && (
        <SettingsPanel
          speed={session.speed}
          engaged={engaged}
          demo={demoMode}
          flashOn={flashOn}
          vibrationOn={vibrationOn}
          alarmBanner={alarmBanner}
          onFlash={(on) => { saveSwitch('flash', on); setFlashOn(on); }}
          onVibration={(on) => { saveSwitch('vibreur', on); setVibrationOn(on); }}
          onDemo={switchDemo}
          onLegal={() => setSheet({ kind: 'legal' })}
          onClose={() => setSheet(null)}
          onSpeed={(n) => update((s, t) => setSpeed(s, n, t))}
          onErase={() => {
            if (engagedCount(session) > 0) return;
            setSession(fresh(demoMode, Date.now()));
            setSheet(null);
          }}
        />
      )}
    </div>
  );
};
