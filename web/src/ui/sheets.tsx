import { useState } from 'react';
import { activeWearers, DEFAULT_START_PRESSURE, isLowStart, LOW_START_PRESSURE, duplicateOf, repeatedNames, wearerLabel, formatTimeOfDay, initialPressure, MAX_WEARERS, type WearerInput } from '../core/engine';
import { profiles } from '../core/profiles';
import { scenarioLabels, type ScenarioId } from '../core/scenarios';
import type { Session, Team } from '../core/types';
import { alarmVolume, audioState, canVibrate, isIOS, nativeAlarmSound, playbackSessionSupported, vibrateNow, patterns, screenLockActive, wakeLockSupported, type BatteryInfo } from '../platform/feedback';
import { Btn, HoldButton, Keypad, Sheet } from './controls';
import { buildJournalReport } from '../core/journalReport';
import { downloadJournalPdf, emailJournalPdf, type ShareResult } from '../platform/share';

type Base = { onClose: () => void; alarmBanner?: React.ReactNode };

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

  const suggestions = (q: string) => {
    const k = q.trim().toLocaleLowerCase('fr');
    if (k.length < 1) return [];
    return session.directory.filter((p) => p.name.toLocaleLowerCase('fr').includes(k) && p.name.toLocaleLowerCase('fr') !== k).slice(0, 4);
  };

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
        <span className="tag-hyp">temps d’alarme provisoires</span>
      </div>

      <div className="field-label">Porteurs</div>
      {rows.map((r, i) => (
        <div key={r.id ?? i} className="wearer-row">
          <div className="name-field">
            <input
              className="input"
              placeholder={`Porteur ${i + 1} (nom facultatif)`}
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
          <button type="button" className={`pressure-btn${r.initialPressure === null ? ' is-empty' : ''}`} onClick={() => setKeypadFor(i)}>
            {r.initialPressure === null ? 'Pression ?' : <><span className="tabnum">{r.initialPressure}</span> bar</>}
          </button>
        </div>
      ))}
      {rows.length < MAX_WEARERS && (
        <Btn tone="ghost" size="min" onClick={() => setRows((r) => [...r, { name: '', initialPressure: DEFAULT_START_PRESSURE }])}>+ Ajouter un 3e porteur</Btn>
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
      title={`${team.label} — contrôle des pressions`}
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

export const TestPanel = ({ battery, onClose, onVisualTest }: Base & { battery: BatteryInfo; onVisualTest: () => void }) => {
  const [heard, setHeard] = useState<null | boolean>(null);
  const rows: [string, string, 'ok' | 'warn' | 'ko' | 'sim'][] = [
    ['Batterie', battery ? `${Math.round(battery.level * 100)} %${battery.charging ? ' (en charge)' : ''}` : 'Non disponible dans ce navigateur', battery ? (battery.level < 0.2 ? 'warn' : 'ok') : 'sim'],
    ['Moteur audio', nativeAlarmSound() ? 'Android, canal alarme (sonne en mode silencieux)' : audioState() === 'running' ? 'Actif' : `État : ${audioState()} (toucher l’écran pour l’activer)`, audioState() === 'running' ? 'ok' : 'warn'],
    ['Volume des alarmes', nativeAlarmSound() ? `${alarmVolume()} (mis au maximum au premier bip)` : 'Non lisible depuis un navigateur — natif Android (STREAM_ALARM)', nativeAlarmSound() ? 'ok' : 'sim'],
    ['Sortie audio utilisée', 'Non détectable depuis un navigateur — natif Android (Bluetooth / filaire)', 'sim'],
    isIOS()
      ? ['Bouton silencieux de l’iPhone', playbackSessionSupported() ? 'Le son devrait passer même en silencieux : à vérifier avec SON CRITIQUE' : 'iOS trop ancien : en silencieux, AUCUN son', playbackSessionSupported() ? 'warn' : 'ko']
      : ['Mode silencieux / Ne pas déranger', 'Non détectable depuis un navigateur — natif Android', 'sim'],
    ['Vibration', canVibrate() ? 'Disponible' : 'Indisponible sur cet appareil / navigateur', canVibrate() ? 'ok' : 'ko'],
    ['Flash LED', 'Indisponible dans un navigateur — natif Android (CameraManager)', 'ko'],
    ['Écran maintenu allumé', wakeLockSupported() ? (screenLockActive() ? 'Actif (équipe engagée)' : 'Disponible, actif dès qu’une équipe est engagée') : 'Non pris en charge', wakeLockSupported() ? 'ok' : 'warn'],
    isIOS()
      ? ['Surveillance en arrière-plan', 'Impossible sur iPhone : app fermée, réduite ou écran verrouillé = AUCUNE alarme. Garder l’app ouverte à l’écran.', 'ko']
      : ['Service de surveillance en arrière-plan', 'Non disponible en web — service de premier plan Android', 'ko']
  ];
  return (
    <Sheet title="Tester les alarmes" onClose={onClose}>
      <p className="note"><strong>Un test logiciel réussi ne prouve pas que le signal est assez puissant sur le terrain.</strong> Confirmez ce que vous percevez réellement, dans le bruit ambiant.</p>
      <div className="test-grid">
        <Btn tone="warning" onClick={patterns.intermediate}>SON INTERMÉDIAIRE</Btn>
        <Btn tone="danger" onClick={() => { patterns.critical(); window.setTimeout(patterns.critical, 900); window.setTimeout(patterns.critical, 1800); }}>SON CRITIQUE</Btn>
        <Btn tone="neutral" onClick={() => vibrateNow([600, 200, 600])} disabled={!canVibrate()}>VIBRATION</Btn>
        <Btn tone="neutral" onClick={onVisualTest}>AFFICHAGE</Btn>
        <Btn tone="neutral" disabled>FLASH (natif)</Btn>
        <Btn tone="neutral" onClick={patterns.failure}>DÉFAILLANCE</Btn>
      </div>
      <div className="field-label">Avez-vous clairement entendu le signal ?</div>
      <div className="test-grid">
        <Btn tone={heard === true ? 'success' : 'neutral'} onClick={() => setHeard(true)}>OUI, CLAIREMENT</Btn>
        <Btn tone={heard === false ? 'danger' : 'neutral'} onClick={() => setHeard(false)}>NON / FAIBLE</Btn>
      </div>
      {heard === false && <div className="degraded">État dégradé : ne pas s’appuyer sur le signal sonore. Appliquer la procédure de surveillance de secours (à définir, question Q-11).</div>}
      <div className="field-label">Panneau de contrôle</div>
      <table className="caps">
        <tbody>
          {rows.map(([k, v, s]) => (
            <tr key={k} className={`cap-${s}`}>
              <th>{k}</th>
              <td>{v}</td>
              <td className="cap-state">{s === 'ok' ? 'OK' : s === 'warn' ? 'À vérifier' : s === 'ko' ? 'Indisponible' : 'Simulé'}</td>
            </tr>
          ))}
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

export const HistoryPanel = ({ session, onClose }: Base & { session: Session }) => {
  const [note, setNote] = useState<string | null>(null);
  const report = () => buildJournalReport(session, Date.now(), __APP_VERSION__);
  return (
    <Sheet title="Journal des événements" onClose={onClose}>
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

export const SettingsPanel = ({ speed, engaged, onSpeed, onScenario, onClose }: Base & {
  speed: number; engaged: number;
  onSpeed: (n: number) => void; onScenario: (s: ScenarioId | 'reset') => void;
}) => (
  <Sheet title="Réglages du prototype" onClose={onClose}>
    <div className="field-label">Vitesse des chronomètres (démonstration uniquement)</div>
    <div className="segmented">
      {[1, 30, 60].map((n) => (
        <button key={n} type="button" className={`seg${n === speed ? ' is-on' : ''}`} onClick={() => onSpeed(n)}><strong>×{n}</strong><small>{n === 1 ? 'temps réel' : 'accéléré'}</small></button>
      ))}
    </div>
    <div className="field-label">Scénarios de démonstration (données fictives)</div>
    {engaged > 0 && <p className="note"><strong>{engaged} équipe(s) engagée(s) :</strong> charger un scénario ou effacer les données est impossible tant que des équipes ne sont pas sorties.</p>}
    <div className="test-grid">
      {(Object.keys(scenarioLabels) as ScenarioId[]).map((s) => (
        <Btn key={s} tone="neutral" size="min" disabled={engaged > 0} onClick={() => onScenario(s)}>{scenarioLabels[s]}</Btn>
      ))}
    </div>
    <HoldButton tone="danger" size="min" disabled={engaged > 0} onConfirm={() => onScenario('reset')} hint="Maintenir">Effacer toutes les données du prototype</HoldButton>
    <div className="field-label">Profils de surveillance</div>
    <table className="caps">
      <tbody>
        {profiles.map((p) => (
          <tr key={p.id}><th>{p.shortName}</th><td>{p.name} — {p.source}</td><td className="cap-state">Non validé VD</td></tr>
        ))}
      </tbody>
    </table>
    <p className="note">Dernière mise à jour de la page : {formatTimeOfDay(Date.now())}. Prototype V{__APP_VERSION__} · <strong>non validé pour une utilisation en intervention</strong> · données fictives.</p>
  </Sheet>
);
