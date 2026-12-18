import { useState } from 'react';
import { activeWearers, duplicateOf, repeatedNames, formatTimeOfDay, initialPressure, MAX_WEARERS, type WearerInput } from '../core/engine';
import { profiles } from '../core/profiles';
import { scenarioLabels, type ScenarioId } from '../core/scenarios';
import type { Session, Team } from '../core/types';
import { audioState, canVibrate, patterns, screenLockActive, wakeLockSupported, type BatteryInfo } from '../platform/feedback';
import { Btn, HoldButton, Keypad, Sheet } from './controls';
import type { DesignId } from './TeamCard';

type Base = { onClose: () => void; alarmBanner?: React.ReactNode };

// ------------------------------------------------------------ préparation

export const PrepareSheet = ({ team, session, onSave, onStart, onClose, alarmBanner }: Base & {
  team: Team;
  session: Session;
  onSave: (v: { wearers: WearerInput[]; profileId: string; mission: string; sector: string }) => void;
  onStart: (v: { wearers: WearerInput[]; profileId: string; mission: string; sector: string }) => void;
}) => {
  const [rows, setRows] = useState<WearerInput[]>(() =>
    team.wearers.map((w) => ({ id: w.id, name: w.name, initialPressure: initialPressure(w)?.value ?? null }))
  );
  const [profileId, setProfileId] = useState(team.profileId);
  const [mission, setMission] = useState(team.mission);
  const [sector, setSector] = useState(team.sector);
  const [keypadFor, setKeypadFor] = useState<number | null>(null);
  const [focus, setFocus] = useState<number | null>(null);

  const set = (i: number, patch: Partial<WearerInput>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const value = { wearers: rows, profileId, mission, sector };
  const named = rows.filter((r) => r.name.trim());
  const repeated = repeatedNames(rows.map((r) => r.name));
  const dupes = rows.map((r) => {
    if (!r.name.trim()) return null;
    if (repeated.has(r.name.trim().toLocaleLowerCase('fr'))) return 'cette équipe (deux fois)';
    const d = duplicateOf(session, r.name, r.id);
    return d && d !== team.label ? d : null;
  });
  const ready = named.length > 0 && named.every((r) => r.initialPressure !== null) && dupes.every((d) => !d);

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
      <div className="field-label">Profil de surveillance <span className="tag-hyp">valeurs fabricant · non validées</span></div>
      <div className="segmented">
        {profiles.map((p) => (
          <button key={p.id} type="button" className={`seg${p.id === profileId ? ' is-on' : ''}`} onClick={() => setProfileId(p.id)}>
            <strong>{p.shortName}</strong>
            <small>{p.name}</small>
          </button>
        ))}
      </div>

      <div className="field-label">Porteurs</div>
      {rows.map((r, i) => (
        <div key={r.id ?? i} className="wearer-row">
          <div className="name-field">
            <input
              className="input"
              placeholder={`Nom du porteur ${i + 1}`}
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
          </div>
          <button type="button" className={`pressure-btn${r.initialPressure === null ? ' is-empty' : ''}`} onClick={() => setKeypadFor(i)}>
            {r.initialPressure === null ? 'Pression ?' : <><span className="tabnum">{r.initialPressure}</span> bar</>}
          </button>
        </div>
      ))}
      {rows.length < MAX_WEARERS && (
        <Btn tone="ghost" size="min" onClick={() => setRows((r) => [...r, { name: '', initialPressure: null }])}>+ Ajouter un 3e porteur</Btn>
      )}

      <div className="two-col">
        <label>
          <span className="field-label">Mission (facultatif)</span>
          <input className="input" value={mission} onChange={(e) => setMission(e.target.value)} placeholder="ex. Extinction" />
        </label>
        <label>
          <span className="field-label">Secteur (facultatif)</span>
          <input className="input" value={sector} onChange={(e) => setSector(e.target.value)} placeholder="ex. 1er étage" />
        </label>
      </div>

      {keypadFor !== null && (
        <Keypad
          title={`Pression de départ — ${rows[keypadFor].name || `porteur ${keypadFor + 1}`}`}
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
          <div className="name-static">{w.name}</div>
          <button type="button" className={`pressure-btn${vals[w.id] === null ? ' is-empty' : ''}`} onClick={() => setKp(w.id)}>
            {vals[w.id] === null ? 'Pression ?' : <><span className="tabnum">{vals[w.id]}</span> bar</>}
          </button>
        </div>
      ))}
      {kp && (
        <Keypad
          title={`Pression — ${ws.find((w) => w.id === kp)?.name ?? ''}`}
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
              {w.name}
            </button>
            <button type="button" className={`pressure-btn${vals[w.id] == null ? ' is-empty' : ''}`} onClick={() => setKp(w.id)} disabled={!on}>
              {vals[w.id] == null ? 'Pression finale' : <><span className="tabnum">{vals[w.id]}</span> bar</>}
            </button>
          </div>
        );
      })}
      {kp && (
        <Keypad
          title={`Pression finale — ${ws.find((w) => w.id === kp)?.name ?? ''}`}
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
    ['Moteur audio', audioState() === 'running' ? 'Actif' : `État : ${audioState()} (toucher l’écran pour l’activer)`, audioState() === 'running' ? 'ok' : 'warn'],
    ['Volume des alarmes', 'Non lisible depuis un navigateur — natif Android (STREAM_ALARM)', 'sim'],
    ['Sortie audio utilisée', 'Non détectable depuis un navigateur — natif Android (Bluetooth / filaire)', 'sim'],
    ['Mode silencieux / Ne pas déranger', 'Non détectable depuis un navigateur — natif Android', 'sim'],
    ['Vibration', canVibrate() ? 'Disponible' : 'Indisponible sur cet appareil / navigateur', canVibrate() ? 'ok' : 'ko'],
    ['Flash LED', 'Indisponible dans un navigateur — natif Android (CameraManager)', 'ko'],
    ['Écran maintenu allumé', wakeLockSupported() ? (screenLockActive() ? 'Actif (équipe engagée)' : 'Disponible, actif dès qu’une équipe est engagée') : 'Non pris en charge', wakeLockSupported() ? 'ok' : 'warn'],
    ['Service de surveillance en arrière-plan', 'Non disponible en web — service de premier plan Android', 'ko']
  ];
  return (
    <Sheet title="Tester les alarmes" onClose={onClose}>
      <p className="note"><strong>Un test logiciel réussi ne prouve pas que le signal est assez puissant sur le terrain.</strong> Confirmez ce que vous percevez réellement, dans le bruit ambiant.</p>
      <div className="test-grid">
        <Btn tone="warning" onClick={patterns.intermediate}>SON INTERMÉDIAIRE</Btn>
        <Btn tone="danger" onClick={() => { patterns.critical(); window.setTimeout(patterns.critical, 900); window.setTimeout(patterns.critical, 1800); }}>SON CRITIQUE</Btn>
        <Btn tone="neutral" onClick={() => navigator.vibrate?.([600, 200, 600])} disabled={!canVibrate()}>VIBRATION</Btn>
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

export const HistoryPanel = ({ session, onClose }: Base & { session: Session }) => (
  <Sheet title="Journal des événements" onClose={onClose}>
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

// ------------------------------------------------------------ réglages

export const SettingsPanel = ({ design, theme, speed, engaged, onDesign, onTheme, onSpeed, onScenario, onCompare, onClose }: Base & {
  design: DesignId; theme: 'day' | 'night'; speed: number; engaged: number; onCompare?: () => void;
  onDesign: (d: DesignId) => void; onTheme: (t: 'day' | 'night') => void; onSpeed: (n: number) => void; onScenario: (s: ScenarioId | 'reset') => void;
}) => (
  <Sheet title="Réglages du prototype" onClose={onClose}>
    <div className="field-label">Proposition de design</div>
    <div className="segmented">
      {(['A', 'B', 'C'] as DesignId[]).map((d) => (
        <button key={d} type="button" className={`seg${d === design ? ' is-on' : ''}`} onClick={() => onDesign(d)}>
          <strong>{d}</strong>
          <small>{d === 'A' ? 'Tableau type REGIS' : d === 'B' ? 'Deux grandes cartes' : 'Terrain XXL'}</small>
        </button>
      ))}
    </div>
    {onCompare && <Btn tone="neutral" size="min" onClick={onCompare}>Ouvrir la page de comparaison des designs A · B · C</Btn>}
    {onCompare && engaged > 0 && <p className="note">La surveillance et les alarmes continuent pendant la consultation de la page de comparaison ; un bandeau permet d’y revenir.</p>}
    <div className="field-label">Affichage</div>
    <div className="segmented">
      <button type="button" className={`seg${theme === 'day' ? ' is-on' : ''}`} onClick={() => onTheme('day')}><strong>Jour</strong></button>
      <button type="button" className={`seg${theme === 'night' ? ' is-on' : ''}`} onClick={() => onTheme('night')}><strong>Nuit</strong></button>
    </div>
    <div className="field-label">Vitesse des chronomètres (démonstration uniquement)</div>
    <div className="segmented">
      {[1, 10, 30, 60].map((n) => (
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
    <p className="note">Dernière mise à jour de la page : {formatTimeOfDay(Date.now())}. Prototype V0.0.2.</p>
  </Sheet>
);
