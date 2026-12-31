import { useState } from 'react';
import { activeWearers, nameConflict, DEFAULT_START_PRESSURE, isLowStart, LOW_START_PRESSURE, duplicateOf, repeatedNames, wearerLabel, initialPressure, makeWearer, MAX_WEARERS, type WearerInput } from '../core/engine';
import { loadTrial, saveTrial, type Trial } from '../core/persistence';
import { profiles, signalRules, thresholdAtMs } from '../core/profiles';
import type { Session, Team, Wearer } from '../core/types';
import { androidBridge } from '../platform/android';
import { audioState, buzz, canVibrate, hasFlash, isNative, playOnce, screenLockActive, testFlash, wakeLockSupported, type BatteryInfo } from '../platform/feedback';
import { IconDocument, IconMinus } from './icons';
import { Btn, HoldButton, Keypad, Sheet } from './controls';
import { LEGAL_SECTIONS, LEGAL_TITLE, LEGAL_VERSION } from '../core/declarationJuridique';
import { buildJournalReport } from '../core/journalReport';
import { downloadJournalPdf, emailJournalPdf, type ShareResult } from '../platform/share';

type Base = { onClose: () => void; alarmBanner?: React.ReactNode };

/** Noms déjà saisis qui correspondent au texte tapé. */
const suggest = (session: Session, q: string) => {
  const k = q.trim().toLocaleLowerCase('fr');
  if (!k) return [];
  return session.directory.filter((p) => p.name.toLocaleLowerCase('fr').includes(k) && p.name.toLocaleLowerCase('fr') !== k).slice(0, 4);
};

// ------------------------------------------------------------ nom d'un porteur

export const NameSheet = ({ team, wearer, session, onSave, onClose, alarmBanner }: Base & { team: Team; wearer: Wearer; session: Session; onSave: (name: string) => void }) => {
  const [name, setName] = useState(wearer.name);
  const anonymous = wearerLabel(team, { ...wearer, name: '' });
  const conflict = nameConflict(session, team, wearer.id, name);
  const save = () => { if (!conflict) onSave(name); };
  return (
    <Sheet title={`${team.label} — ${anonymous.toLowerCase()}`} onClose={onClose} alarmBanner={alarmBanner} footer={<Btn tone="primary" wide disabled={!!conflict} onClick={save}>ENREGISTRER LE NOM</Btn>}>
      <div className="field-label">Nom du porteur</div>
      <input className="input" autoFocus placeholder={anonymous} value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      {conflict && <div className="field-error">Déjà inscrit dans {conflict}</div>}
      {suggest(session, name).map((p) => <Btn key={p.id} tone="neutral" size="min" onClick={() => setName(p.name)}>{p.name}</Btn>)}
      <p className="note">{team.phase === 'engaged' && 'Le chronomètre et les alarmes continuent. '}Le changement est noté dans le journal.</p>
    </Sheet>
  );
};

// ------------------------------------------------------------ préparation

export const PrepareSheet = ({ team, session, onSave, onStart, onClose, alarmBanner }: Base & {
  team: Team;
  session: Session;
  onSave: (v: { wearers: WearerInput[]; profileId: string; radioChannel: string; sector: string }) => void;
  onStart: (v: { wearers: WearerInput[]; profileId: string; radioChannel: string; sector: string }) => void;
}) => {
  const [rows, setRows] = useState<WearerInput[]>(() =>
    team.wearers.map((w) => ({ id: w.id, name: w.name, initialPressure: initialPressure(w)?.value ?? DEFAULT_START_PRESSURE }))
  );
  const [profileId] = useState(team.profileId);
  const [radioChannel, setRadioChannel] = useState(team.radioChannel);
  const [sector, setSector] = useState(team.sector);
  const [keypadFor, setKeypadFor] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);

  const set = (i: number, patch: Partial<WearerInput>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const value = { wearers: rows, profileId, radioChannel, sector };
  const repeated = repeatedNames(rows.map((r) => r.name));
  const dupes = rows.map((r) => {
    if (!r.name.trim()) return null;
    if (repeated.has(r.name.trim().toLocaleLowerCase('fr'))) return 'cette équipe (deux fois)';
    const d = duplicateOf(session, r.name, r.id);
    return d && d !== team.label ? d : null;
  });
  const ready = dupes.every((d) => !d);

  const suggestions = (q: string) => suggest(session, q);

  return (
    <Sheet
      title={`${team.label} — préparation`}
      onClose={onClose}
      alarmBanner={alarmBanner}
      footer={
        <>
          <Btn tone="neutral" onClick={() => onSave(value)}>ENREGISTRER</Btn>
          <HoldButton tone="success" disabled={!ready} onConfirm={() => onStart(value)} hint={ready ? 'Maintenir pour démarrer' : 'Compléter'}>
            DÉMARRER
          </HoldButton>
        </>
      }
    >
      <div className="profile-line">
        Profil <strong>{profiles.find((p) => p.id === profileId)?.name} · {profiles.find((p) => p.id === profileId)?.shortName}</strong>
        <span className="tag-hyp">temps provisoires</span>
      </div>

      <div className="field-label">Porteurs</div>
      <p className="note">Nom facultatif : chaque ligne compte comme un porteur, même sans nom. Retirer les lignes en trop.</p>
      {rows.map((r, i) => (
        <div key={r.id ?? i} className="wearer-row">
          <div className="name-field">
            <input
              className="input"
              placeholder={`Porteur ${i + 1}`}
              value={r.name}
              autoComplete="off"
              onFocus={() => setFocus(i)}
              onBlur={() => window.setTimeout(() => setFocus((f) => (f === i ? null : f)), 150)}
              onChange={(e) => set(i, { name: e.target.value })}
            />
            {focus === i && suggestions(r.name).length > 0 && (
              <div className="suggest">
                {suggestions(r.name).map((p) => (
                  <button key={p.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { set(i, { name: p.name }); setFocus(null); }}>
                    {p.name}
                  </button>
                ))}
              </div>
            )}
            {dupes[i] && <div className="field-error">Déjà inscrit dans {dupes[i]}</div>}
            {isLowStart(r.initialPressure) && <div className="low-pressure">Pression de départ {r.initialPressure} bar, inférieure à {LOW_START_PRESSURE} bar : annoncer la pression</div>}
          </div>
          {rows.length > 1 && (
            <button type="button" className="btn btn-ghost row-remove" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label={`Retirer le porteur ${i + 1}`}><IconMinus size={28} /></button>
          )}
          <button type="button" className={`pressure-btn${r.initialPressure === null ? ' is-empty' : ''}`} onClick={() => setKeypadFor(i)}>
            {r.initialPressure === null ? 'Pression ?' : <><span className="tabnum">{r.initialPressure}</span> bar</>}
          </button>
        </div>
      ))}
      {rows.length < MAX_WEARERS && (
        <Btn tone="ghost" size="min" onClick={() => setRows((r) => [...r, { id: makeWearer().id, name: '', initialPressure: DEFAULT_START_PRESSURE }])}>+ Ajouter un porteur</Btn>
      )}

      <div className="two-col">
        <label>
          <span className="field-label">Canal radio (facultatif)</span>
          <input className="input" value={radioChannel} onChange={(e) => setRadioChannel(e.target.value)} placeholder="ex. Feu 3" />
        </label>
        <label>
          <span className="field-label">Secteur (facultatif)</span>
          <input className="input" value={sector} onChange={(e) => setSector(e.target.value)} placeholder="ex. 1er étage" />
        </label>
      </div>

      {keypadFor !== null && (
        <Keypad
          title={`Pression de départ — ${rows[keypadFor].name || `porteur ${keypadFor + 1}`}`}
          warnBelow={LOW_START_PRESSURE}
          onCancel={() => setKeypadFor(null)}
          onValidate={(v) => { set(keypadFor, { initialPressure: v }); setKeypadFor(null); }}
        />
      )}
    </Sheet>
  );
};

// ------------------------------------------------------------ contrôle

export const ControlSheet = ({ team, onValidate, onClose, alarmBanner }: Base & { team: Team; onValidate: (p: Record<string, number | null>) => void }) => {
  const ws = activeWearers(team);
  const [vals, setVals] = useState<Record<string, number | null>>(() => Object.fromEntries(ws.map((w) => [w.id, null])));
  const [kp, setKp] = useState<string | null>(null);
  return (
    <Sheet
      title={`${team.label} — contrôle`}
      onClose={onClose}
      alarmBanner={alarmBanner}
      footer={
        <Btn tone="primary" wide disabled={ws.some((w) => vals[w.id] === null)} onClick={() => onValidate(vals)}>
          {ws.some((w) => vals[w.id] === null) ? 'SAISIR LA PRESSION DE CHAQUE PORTEUR' : 'VALIDER LE CONTRÔLE'}
        </Btn>
      }
    >
      <p className="note">Saisir la pression annoncée par chaque porteur. Une valeur non saisie reste « inconnue » : elle n’est jamais estimée.</p>
      {ws.map((w) => (
        <div key={w.id} className="wearer-row">
          <div className="name-static">{wearerLabel(team, w)}</div>
          <button type="button" className={`pressure-btn${vals[w.id] === null ? ' is-empty' : ''}`} onClick={() => setKp(w.id)}>
            {vals[w.id] === null ? 'Pression ?' : <><span className="tabnum">{vals[w.id]}</span> bar</>}
          </button>
        </div>
      ))}
      {kp && (
        <Keypad
          title={`Pression — ${(() => { const w = ws.find((x) => x.id === kp); return w ? wearerLabel(team, w) : ''; })()}`}
          onCancel={() => setKp(null)}
          onValidate={(v) => { setVals((x) => ({ ...x, [kp]: v })); setKp(null); }}
        />
      )}
    </Sheet>
  );
};

// ------------------------------------------------------------ sortie

export const ExitSheet = ({ team, onConfirm, onClose, alarmBanner }: Base & { team: Team; onConfirm: (ids: string[], p: Record<string, number | null>) => void }) => {
  const ws = activeWearers(team);
  const [sel, setSel] = useState<string[]>(ws.map((w) => w.id));
  const [vals, setVals] = useState<Record<string, number | null>>({});
  const [kp, setKp] = useState<string | null>(null);
  const all = sel.length === ws.length;
  return (
    <Sheet
      title={`${team.label} — sortie`}
      onClose={onClose}
      alarmBanner={alarmBanner}
      footer={
        <HoldButton tone="primary" wide disabled={!sel.length} onConfirm={() => onConfirm(sel, vals)} hint="Maintenir pour confirmer">
          {all ? 'CONFIRMER LA SORTIE DE L’ÉQUIPE' : `CONFIRMER LA SORTIE DE ${sel.length} PORTEUR(S)`}
        </HoldButton>
      }
    >
      <p className="note">Désélectionner un porteur qui reste engagé. L’équipe n’est considérée comme sortie que lorsque tous ses porteurs sont sortis.</p>
      {ws.map((w) => {
        const on = sel.includes(w.id);
        return (
          <div key={w.id} className="wearer-row">
            <button type="button" className={`check${on ? ' is-on' : ''}`} onClick={() => setSel((s) => (on ? s.filter((x) => x !== w.id) : [...s, w.id]))}>
              <span className="check-box">{on ? '✓' : ''}</span>
              {wearerLabel(team, w)}
            </button>
            <button type="button" className={`pressure-btn${vals[w.id] == null ? ' is-empty' : ''}`} onClick={() => setKp(w.id)} disabled={!on}>
              {vals[w.id] == null ? 'Pression finale' : <><span className="tabnum">{vals[w.id]}</span> bar</>}
            </button>
          </div>
        );
      })}
      {kp && (
        <Keypad
          title={`Pression finale — ${(() => { const w = ws.find((x) => x.id === kp); return w ? wearerLabel(team, w) : ''; })()}`}
          onCancel={() => setKp(null)}
          onValidate={(v) => { setVals((x) => ({ ...x, [kp]: v })); setKp(null); }}
        />
      )}
    </Sheet>
  );
};

// ------------------------------------------------------------ test des alarmes

type Check = 'ok' | 'warn' | 'ko';

/** État des sorties d'alarme. Dans un navigateur (aperçu), la plupart ne sont pas vérifiables. */
const checks = (battery: BatteryInfo, flashOn: boolean, vibrationOn: boolean): [string, string, Check, Trial?][] => {
  const a = androidBridge();
  const web = 'Non vérifiable dans un navigateur';
  const volume = a?.volumePercent() ?? 0;
  const headphones = a?.headphones() ?? false;
  const notif = a?.notificationsAllowed() ?? false;
  return [
    ['Volume des alarmes', a ? `${volume} %. Mis au maximum au démarrage d’une équipe et à chaque alarme, sauf avec des écouteurs.` : web, a && volume >= 50 ? 'ok' : 'warn'],
    ['Sortie du son', a ? (headphones ? 'Écouteurs ou Bluetooth connectés' : 'Haut-parleur') : audioState() === 'running' ? 'Son actif' : 'Toucher l’écran pour activer le son', a ? (headphones ? 'warn' : 'ok') : 'warn'],
    ['Mode silencieux', a ? 'L’alarme sonne même en mode silencieux ou vibreur. « Ne pas déranger » peut la couper selon ses réglages.' : web, 'warn', 'silencieux'],
    ['Écran verrouillé', a ? 'Dès qu’une équipe est engagée, l’alarme continue écran verrouillé ou dans une autre app. Ne pas fermer l’app en la balayant.' : 'Non garanti dans un navigateur', a ? 'warn' : 'ko', 'ecran-verrouille'],
    ['Notification de secours', !a ? 'Indisponible dans un navigateur' : notif ? 'S’affiche et sonne aux échéances, même si l’app est fermée.' : 'Refusée : à autoriser dans Paramètres > Applications > ECA Surveillance > Notifications.', notif ? 'ok' : 'ko'],
    ['Vibration', !canVibrate() ? 'Indisponible sur cet appareil' : vibrationOn ? 'Activée' : 'Désactivée dans les réglages de l’app', !canVibrate() ? 'ko' : vibrationOn ? 'ok' : 'warn'],
    ['Flash', !hasFlash() ? 'Indisponible sur cet appareil' : flashOn ? 'Activé' : 'Désactivé dans les réglages de l’app', !hasFlash() ? 'ko' : flashOn ? 'ok' : 'warn'],
    ['Écran maintenu allumé', !wakeLockSupported() ? 'Non pris en charge' : screenLockActive() ? 'Actif (équipe engagée)' : 'Actif dès qu’une équipe est engagée', wakeLockSupported() ? 'ok' : 'warn'],
    ['Batterie', battery ? `${Math.round(battery.level * 100)} %${battery.charging ? ' (en charge)' : ''}` : 'Inconnue', battery && battery.level >= 0.2 ? 'ok' : 'warn']
  ];
};

const howTo: Record<Trial, string> = {
  silencieux: 'Essai : activer le mode silencieux, puis attendre une alarme.',
  'ecran-verrouille': 'Essai : engager une équipe en mode démo, verrouiller l’écran, puis attendre l’alarme.'
};
const dateOf = (at: number) => new Date(at).toLocaleDateString('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const TestPanel = ({ battery, flashOn, vibrationOn, alarmBanner, onClose, onVisualTest }: Base & { battery: BatteryInfo; flashOn: boolean; vibrationOn: boolean; onVisualTest: () => void }) => {
  const [heard, setHeard] = useState<null | boolean>(null);
  const device = androidBridge()?.deviceId() ?? '';
  const [, refresh] = useState(0);
  const confirm = (t: Trial, at: number | null) => { saveTrial(t, device, at); refresh((n) => n + 1); };
  const rows = checks(battery, flashOn, vibrationOn);
  return (
    <Sheet title="Tester les alarmes" onClose={onClose} alarmBanner={alarmBanner}>
      <p className="note"><strong>Un test réussi ne prouve pas que le signal est assez puissant sur le terrain.</strong> Confirmez ce que vous percevez réellement, dans le bruit ambiant.</p>
      <div className="test-grid">
        <Btn tone="warning" onClick={() => { playOnce('first', 1); buzz(3); }}>ALARME 1 (10 MIN)</Btn>
        <Btn tone="warning" onClick={() => { playOnce('second', 2); buzz(2); }}>ALARME 2 (20 MIN)</Btn>
        <Btn tone="danger" onClick={() => { playOnce('critical', 2); buzz(1); }}>FIN DU TEMPS (30 MIN)</Btn>
        <Btn tone="neutral" onClick={() => buzz(2)} disabled={!canVibrate()}>VIBRATION</Btn>
        <Btn tone="neutral" onClick={testFlash} disabled={!hasFlash()}>FLASH</Btn>
        <Btn tone="neutral" onClick={onVisualTest}>AFFICHAGE</Btn>
        <Btn tone="neutral" onClick={() => playOnce('failure')}>DÉFAILLANCE</Btn>
      </div>
      <div className="field-label">Avez-vous clairement entendu le signal ?</div>
      <div className="test-grid">
        <Btn tone={heard === true ? 'success' : 'neutral'} onClick={() => setHeard(true)}>OUI, CLAIREMENT</Btn>
        <Btn tone={heard === false ? 'danger' : 'neutral'} onClick={() => setHeard(false)}>NON / FAIBLE</Btn>
      </div>
      {heard === false && <div className="degraded">État dégradé : ne pas s’appuyer sur le signal sonore. Appliquer la procédure de surveillance de secours (à définir, question Q-11).</div>}
      <div className="field-label">Panneau de contrôle</div>
      {isNative() && <p className="note">Volume, sortie du son, notifications et batterie sont lus sur cet appareil et se mettent à jour ici. Le mode silencieux et l’écran verrouillé demandent un essai que vous confirmez.</p>}
      <table className="caps">
        <tbody>
          {rows.map(([k, v, measured, trial]) => {
            // Essai que seul l'utilisateur peut constater : OK avec la date après sa confirmation, annulable.
            const own = isNative() ? trial : undefined;
            const at = own ? loadTrial(own, device) : null;
            const s = at ? 'ok' : measured;
            return (
              <tr key={k} className={`cap-${s}`}>
                <th>{k}</th>
                <td>
                  {v}{own && ` ${at ? `Essai confirmé sur cet appareil le ${dateOf(at)}.` : howTo[own]}`}
                  {own && <Btn tone={at ? 'ghost' : 'neutral'} size="min" wide onClick={() => confirm(own, at ? null : Date.now())}>{at ? 'ANNULER LA CONFIRMATION' : 'J’AI ENTENDU L’ALARME'}</Btn>}
                </td>
                <td className="cap-state">{s === 'ok' ? 'OK' : s === 'warn' ? 'À vérifier' : 'Indisponible'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Sheet>
  );
};

// ------------------------------------------------------------ historique

const shareNote: Record<ShareResult, string> = {
  shared: 'Journal PDF transmis à l’application choisie.',
  cancelled: 'Envoi annulé.',
  'downloaded-mail': 'Le PDF a été téléchargé et un mail a été préparé : joignez-y le fichier avant l’envoi.',
  failed: 'Envoi impossible sur cet appareil. Utilisez « Télécharger le PDF ».'
};

export const HistoryPanel = ({ session, demo, onClose, alarmBanner }: Base & { session: Session; demo: boolean }) => {
  const [note, setNote] = useState<string | null>(null);
  const report = () => buildJournalReport(session, Date.now(), __APP_VERSION__, demo, isNative() ? 'Android' : 'aperçu web');
  return (
    <Sheet title="Journal des événements" onClose={onClose} alarmBanner={alarmBanner}>
      <div className="journal-actions">
        <Btn tone="primary" size="main" onClick={async () => { setNote(null); setNote(shareNote[await emailJournalPdf(report())]); }}>ENVOYER PAR MAIL (PDF)</Btn>
        <Btn tone="neutral" size="main" onClick={async () => { setNote(null); setNote((await downloadJournalPdf(report())) ? 'PDF téléchargé.' : 'Téléchargement annulé ou impossible sur cet appareil.'); }}>TÉLÉCHARGER LE PDF</Btn>
      </div>
      {note && <p className="note" role="status">{note}</p>}
      {session.journal.length === 0 && <p className="note">Aucun événement.</p>}
      <ol className="journal">
        {[...session.journal].reverse().map((e) => (
          <li key={e.id} className={`ev-${e.type}`}>
            <span className="tabnum ev-time">{new Date(e.at).toLocaleTimeString('fr-CH')}</span>
            <span className="ev-team">{e.teamLabel}</span>
            <span className="ev-text">{e.text}</span>
          </li>
        ))}
      </ol>
    </Sheet>
  );
};

// ------------------------------------------------------------ réglages

const Switch = ({ title, text, on, disabled, onChange }: { title: string; text: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) => (
  <button type="button" role="switch" aria-checked={on} className={`switch-row${on ? ' is-on' : ''}`} disabled={disabled} onClick={() => onChange(!on)}>
    <span><strong>{title}</strong><small>{text}</small></span>
    <span className="switch" aria-hidden />
  </button>
);

export const SettingsPanel = ({ speed, engaged, demo, flashOn, vibrationOn, alarmBanner, onFlash, onVibration, onDemo, onSpeed, onErase, onLegal, onClose }: Base & {
  speed: number; engaged: number; demo: boolean; flashOn: boolean; vibrationOn: boolean;
  onFlash: (on: boolean) => void; onVibration: (on: boolean) => void; onDemo: (on: boolean) => void;
  onSpeed: (n: number) => void; onErase: () => void; onLegal: () => void;
}) => (
  <Sheet title="Réglages" onClose={onClose} alarmBanner={alarmBanner}>
    <div className="field-label">Alarmes</div>
    <Switch title="Flash" text={hasFlash() ? 'La lampe clignote à chaque alarme.' : 'Cet appareil n’a pas de lampe.'} on={flashOn} onChange={onFlash} />
    <Switch title="Vibreur" text={canVibrate() ? 'L’appareil vibre à chaque alarme.' : 'Cet appareil n’a pas de vibreur.'} on={vibrationOn} onChange={onVibration} />

    <div className="field-label">Profil de surveillance</div>
    {profiles.map((p) => (
      <div key={p.id} className="rules">
        <strong>{p.name} · {p.shortName}</strong>
        {p.thresholds.map((t) => (
          <div key={t.id} className="rule">
            <span className={`rule-time tabnum rule-${t.level}`}>{thresholdAtMs(t, p.durationMin * 60_000) / 60_000} min</span>
            <span><strong>{signalRules[t.signal].rule}</strong><small>{signalRules[t.signal].ending}</small></span>
          </div>
        ))}
        <small>Le flash et le vibreur suivent les alarmes. Rythmes en secondes réelles, même en mode démo.</small>
      </div>
    ))}

    <div className="field-label">Démonstration</div>
    <Switch title="Mode démo" text="Accélère le temps, avec des données séparées. Désactivé : temps réel." on={demo} disabled={engaged > 0} onChange={onDemo} />
    {engaged > 0 && <p className="note"><strong>{engaged} équipe(s) engagée(s) :</strong> changer de mode ou effacer les données est impossible tant que des équipes ne sont pas sorties.</p>}
    {demo && (
      <div className="segmented">
        {[1, 30, 60].map((n) => (
          <button key={n} type="button" className={`seg${n === speed ? ' is-on' : ''}`} onClick={() => onSpeed(n)}><strong>×{n}</strong><small>{n === 1 ? 'temps réel' : 'accéléré'}</small></button>
        ))}
      </div>
    )}

    <div className="field-label">Données</div>
    <HoldButton tone="danger" size="min" disabled={engaged > 0} onConfirm={onErase} hint="Maintenir">{demo ? 'Effacer les données de démo' : 'Effacer les équipes et le journal'}</HoldButton>
    <div className="field-label">Version</div>
    <p className="note">ECA Surveillance {isNative() ? 'Android' : 'web'} <strong>V{__APP_VERSION__}</strong>. Les données restent sur cet appareil.</p>
    <Btn tone="neutral" size="min" onClick={onLegal}><IconDocument /> {LEGAL_TITLE.toUpperCase()}</Btn>
  </Sheet>
);

/** `onAccept` : premier lancement ou texte modifié, seule issue « J'accepte » (D-47). */
export const LegalSheet = ({ accepted, onAccept, onClose, alarmBanner }: { accepted?: number | null; onAccept?: () => void; onClose?: () => void; alarmBanner?: React.ReactNode }) => (
  <Sheet title={LEGAL_TITLE} onClose={onClose} alarmBanner={alarmBanner} footer={onAccept && <Btn tone="primary" wide onClick={onAccept}>J’ACCEPTE</Btn>}>
    {LEGAL_SECTIONS.map((s) => (
      <section key={s.title} className="legal"><h3>{s.title}</h3><p>{s.text}</p></section>
    ))}
    {accepted && <p className="note">Acceptée sur cet appareil le {new Date(accepted).toLocaleDateString('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })} à {new Date(accepted).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })} (texte n° {LEGAL_VERSION}).</p>}
  </Sheet>
);
