import {
  activeWearers,
  canRemoveTeam,
  durationMs,
  elapsedMs,
  formatClock,
  formatTimeOfDay,
  initialPressure,
  lastPressure,
  DEFAULT_START_PRESSURE,
  isLowStart,
  LOW_START_PRESSURE,
  listedWearers,
  wearerLabel,
  nextThreshold,
  openAlarms,
  remainingMs,
  startBlockers,
  statusLabel,
  teamAlarmLevel,
  teamStatus,
  unackedAlarms
} from '../core/engine';
import { profileById, thresholdAtMs } from '../core/profiles';
import type { Session, Team, Wearer } from '../core/types';
import { Btn, HoldButton } from './controls';
import { IconClose, IconPreparation, StatusIcon } from './icons';

export type DesignId = 'A' | 'B' | 'C';
export type TeamAction = 'prepare' | 'start' | 'ack' | 'control' | 'exit' | 'release' | 'remove';

type Props = {
  team: Team;
  session: Session;
  now: number;
  design: DesignId;
  narrow: boolean;
  onAction: (a: TeamAction) => void;
  /** Toucher un porteur : inscrire ou corriger son nom. */
  onWearer: (wearerId: string) => void;
};

const age = (at: number, now: number, speed: number) => {
  const m = Math.floor(((now - at) * speed) / 60_000);
  return m < 1 ? 'à l’instant' : `il y a ${m} min`;
};

/** Dernière pression annoncée : sa nature, son heure et la pression de départ (jamais d'estimation). */
const pressureDetail = (w: Wearer, running: boolean) => {
  const last = lastPressure(w);
  if (!last || last.kind === 'initial') return running ? 'départ' : null;
  const init = initialPressure(w);
  return `${last.kind === 'final' ? 'sortie' : 'contrôle'} ${formatTimeOfDay(last.at)}${init ? ` · départ ${init.value}` : ''}`;
};

const WearerLine = ({ w, label, now, speed, design, running, onTap }: { w: Wearer; label: string; now: number; speed: number; design: DesignId; running: boolean; onTap: () => void }) => {
  const last = lastPressure(w);
  const init = initialPressure(w);
  const exited = w.exitedAt !== null;
  if (design === 'A') {
    const low = last?.kind === 'initial' && isLowStart(last.value);
    const detail = pressureDetail(w, running);
    return (
      <button type="button" className={`tag${exited ? ' tag-out' : ''}`} onClick={onTap}>
        <span className="tag-name">{label} <IconPreparation size={16} /></span>
        {exited && <span className="tag-out-label">SORTI</span>}
        <span className="tag-values">
          <span className={`tag-p tabnum${low ? ' is-low' : ''}`} title={low ? `Pression de départ inférieure à ${LOW_START_PRESSURE} bar` : undefined}>
            {low && '⚠ '}{last ? last.value : '???'} bar{low && ` (< ${LOW_START_PRESSURE})`}
          </span>
          {detail && <span className="tag-detail tabnum">{detail}</span>}
        </span>
      </button>
    );
  }
  return (
    <div className={`wearer${exited ? ' wearer-out' : ''}`}>
      <span className="wearer-name">{label}</span>
      {design === 'B' && (
        <span className="wearer-init tabnum" title="Pression de départ">{init ? `${init.value}` : <em>non saisie</em>}</span>
      )}
      <span className="wearer-last tabnum">
        {exited ? (
          <strong>SORTI</strong>
        ) : last && last.kind !== 'initial' ? (
          <>
            {last.value} bar <small>{age(last.at, now, speed)}</small>
          </>
        ) : design === 'C' ? (
          init ? `${init.value} bar` : <em>pression ?</em>
        ) : (
          <small>pas de contrôle</small>
        )}
      </span>
    </div>
  );
};

const ProgressTicks = ({ team, now, speed }: { team: Team; now: number; speed: number }) => {
  const d = durationMs(team);
  const el = Math.min(d, elapsedMs(team, now, speed));
  const p = profileById(team.profileId);
  return (
    <div className="progress" aria-hidden>
      <div className="progress-fill" style={{ width: `${(el / d) * 100}%` }} />
      {p.thresholds.filter((t) => t.level !== 'critical').map((t) => (
        <span key={t.id} className={`tick${team.firedThresholds.includes(t.id) ? ' tick-done' : ''}`} style={{ left: `${(thresholdAtMs(t, d) / d) * 100}%` }} />
      ))}
    </div>
  );
};

export const TeamCard = ({ team, session, now, design, narrow, onAction, onWearer }: Props) => {
  const st = teamStatus(team);
  const level = teamAlarmLevel(team);
  const unacked = unackedAlarms(team);
  const open = openAlarms(team);
  const running = team.phase === 'engaged';
  const rem = running || team.phase === 'exited' ? remainingMs(team, now, session.speed) : durationMs(team);
  const el = running || team.phase === 'exited' ? elapsedMs(team, now, session.speed) : 0;
  const over = rem < 0;
  const profile = profileById(team.profileId);
  const next = running ? nextThreshold(team, now, session.speed) : null;
  const blockers = team.phase === 'idle' ? startBlockers(session, team) : [];
  const wearers = listedWearers(team);
  const lastAlarm = open[open.length - 1];
  const tone = st === 'alarm' ? (level === 'critical' ? 'critical' : 'intermediate') : st;

  // ----- commandes selon l'état -----
  let actions: React.ReactNode;
  const big = design === 'C' ? 'xxl' : 'main';
  if (team.phase === 'idle') {
    actions = (
      <>
        <Btn tone="neutral" size={design === 'C' ? 'main' : big} onClick={() => onAction('prepare')}>
          {wearers.length ? 'MODIFIER' : 'INSCRIRE LES PORTEURS'}
        </Btn>
        <HoldButton tone="success" size={big} disabled={blockers.length > 0} onConfirm={() => onAction('start')} hint={blockers.length ? 'Compléter' : 'Maintenir pour démarrer'}>
          DÉMARRER
        </HoldButton>
      </>
    );
  } else if (team.phase === 'exited') {
    actions = (
      <Btn tone={unacked.length ? 'danger' : 'neutral'} size={unacked.length ? 'xxl' : big} wide onClick={() => onAction('release')}>LIBÉRER L’ÉQUIPE</Btn>
    );
  } else if (unacked.length) {
    actions = (
      <Btn tone={level === 'critical' ? 'danger' : 'warning'} size="xxl" wide onClick={() => onAction('ack')}>
        ACQUITTER
      </Btn>
    );
  } else {
    actions = (
      <>
        <Btn tone={st === 'control' ? 'warning' : 'neutral'} size={design === 'C' ? 'main' : big} onClick={() => onAction('control')}>CONTRÔLE</Btn>
        <Btn tone="primary" size={big} onClick={() => onAction('exit')}>SORTIE</Btn>
      </>
    );
  }

  const removable = canRemoveTeam(team) && team.number > 1;

  // ----- chronomètre -----
  const timer = (
    <div className={`timer${over ? ' is-over' : ''}`}>
      <div className="timer-label">{over ? 'DÉPASSEMENT' : team.phase === 'idle' ? `Durée ${profile.shortName}` : 'RESTANT'}</div>
      <div className="timer-value tabnum">{formatClock(rem)}</div>
      {team.phase !== 'idle' && (
        <div className="timer-sub tabnum">
          Écoulé {formatClock(el)} · Départ {formatTimeOfDay(team.engagedAt)}
        </div>
      )}
    </div>
  );

  const alarmLine = lastAlarm && (
    <div className={`alarm-line alarm-${lastAlarm.level}`}>
      <StatusIcon status="alarm" size={22} />
      <span>
        {lastAlarm.label}
        {lastAlarm.acknowledgedAt ? (lastAlarm.level === 'critical' ? ' — acquittée, non résolue' : ' — contrôle attendu') : ''}
      </span>
    </div>
  );

  return (
    <section
      id={`team-${team.id}`}
      className={`card design-${design} st-${tone}${unacked.length ? ' is-ringing' : ''}${narrow ? ' is-narrow' : ''}`}
      aria-label={`${team.label} : ${statusLabel[st]}`}
    >
      <header className="card-head">
        {design === 'A' && <span className={`led led-${tone}`} aria-hidden />}
        <span className="card-num">{design === 'A' ? team.number : team.label}</span>
        <span className="badge">
          <StatusIcon status={st} size={design === 'C' ? 30 : 22} />
          {level === 'critical' && st === 'alarm' ? 'ALARME CRITIQUE' : statusLabel[st].toUpperCase()}
        </span>
        {removable && (
          <button type="button" className="btn btn-ghost btn-min card-remove" onClick={() => onAction('remove')} aria-label={`Retirer ${team.label}`}>
            <IconClose size={22} />
          </button>
        )}
      </header>

      {(team.radioChannel || team.sector) && (
        <div className="card-meta">
          {team.radioChannel && <span className="meta-radio">Canal radio {team.radioChannel}</span>}
          {team.sector && <span>Secteur {team.sector}</span>}
        </div>
      )}

      <div className="card-main">
        {design === 'A' ? <div className="lcd">{timer}</div> : timer}
        {running && design === 'B' && <ProgressTicks team={team} now={now} speed={session.speed} />}
        {alarmLine}
        {next && !lastAlarm && (
          <div className="next tabnum">Prochaine échéance : {next.label} dans {formatClock(next.inMs)}</div>
        )}
      </div>

      <div className="wearers">
        {wearers.length ? (
          wearers.map((w) => <WearerLine key={w.id} w={w} label={wearerLabel(team, w)} now={now} speed={session.speed} design={design} running={running} onTap={() => onWearer(w.id)} />)
        ) : (
          <button type="button" className="wearers-empty" onClick={() => onAction('prepare')}>Sans nom : {team.wearers.length} porteurs à {DEFAULT_START_PRESSURE} bar par défaut</button>
        )}
        {team.phase === 'idle' && blockers.length > 0 && wearers.length > 0 && <div className="blockers">{blockers[0]}</div>}
        {running && activeWearers(team).length < wearers.length && <div className="blockers">Sortie partielle : {activeWearers(team).length} porteur(s) encore engagé(s)</div>}
      </div>

      <div className="card-actions">{actions}</div>
    </section>
  );
};
