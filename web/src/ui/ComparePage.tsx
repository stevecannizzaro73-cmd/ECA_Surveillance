import { useLayoutEffect, useRef, useState } from 'react';
import { scenarioLabels, type ScenarioId } from '../core/scenarios';
import { Board } from './Board';
import type { DesignId } from './TeamCard';

type Device = { id: string; label: string; w: number; h: number };
const tablets: Device[] = [
  { id: 'tl', label: 'Tablette paysage (10–12")', w: 1280, h: 800 },
  { id: 'tp', label: 'Tablette portrait', w: 800, h: 1280 }
];
const phones: Device[] = [
  { id: 'pp', label: 'Smartphone portrait', w: 390, h: 844 },
  { id: 'pl', label: 'Smartphone paysage', w: 844, h: 390 }
];

export const designs: { id: DesignId; name: string; idea: string; pros: string[]; cons: string[]; scores: [string, string][] }[] = [
  {
    id: 'A',
    name: 'Tableau numérique type REGIS',
    idea: 'Reprend la logique physique du REGIS 500 : une colonne par équipe, voyant LED, afficheur LCD, étiquettes nominatives.',
    pros: ['Familier pour les surveillants formés au REGIS', 'Très dense : 3 équipes lisibles côte à côte', 'Voyant par équipe facile à associer à l’alarme'],
    cons: ['Afficheur « LCD » moins lisible en plein soleil que du noir sur blanc', 'Densité = cibles tactiles plus serrées', 'Reproduit aussi les limites du matériel (peu d’informations)'],
    scores: [['Lisibilité à distance', '●●●○○'], ['Gants', '●●●○○'], ['Manipulations pour démarrer', '3'], ['Équipes visibles sans défilement (tablette)', '3–6']]
  },
  {
    id: 'B',
    name: 'Deux grandes cartes côte à côte',
    idea: 'Chaque équipe est une carte complète : état, chronomètre géant, barre d’échéances, porteurs et pressions.',
    pros: ['Meilleur équilibre information / lisibilité', 'Barre de progression avec échéances visibles', 'Pressions et âge du dernier contrôle visibles'],
    cons: ['Plus d’informations à lire sous stress', 'Au-delà de 4 équipes, les cartes deviennent compactes'],
    scores: [['Lisibilité à distance', '●●●●○'], ['Gants', '●●●●○'], ['Manipulations pour démarrer', '3'], ['Équipes visibles sans défilement (tablette)', '2–4']]
  },
  {
    id: 'C',
    name: 'Terrain XXL (gants)',
    idea: 'Le strict minimum : état en très grand, chronomètre géant, une commande principale de 96 px. Le reste est secondaire.',
    pros: ['Lisible à plusieurs mètres', 'Commandes très grandes, idéal avec gants', 'Une seule action évidente à chaque instant'],
    cons: ['Moins d’informations (pas de barre d’échéances)', 'Retrait accessible seulement via la fiche de sortie (à discuter)', 'Exige plus de défilement au-delà de 2 équipes sur smartphone'],
    scores: [['Lisibilité à distance', '●●●●●'], ['Gants', '●●●●●'], ['Manipulations pour démarrer', '3'], ['Équipes visibles sans défilement (tablette)', '2–4']]
  }
];

const Frame = ({ device, design, scenario, theme, maxW }: { device: Device; design: DesignId; scenario: ScenarioId; theme: 'day' | 'night'; maxW: number }) => {
  const scale = Math.min(1, maxW / device.w);
  return (
    <figure className="frame">
      <figcaption>{device.label} · {device.w}×{device.h}</figcaption>
      <div className="frame-outer" style={{ width: device.w * scale, height: device.h * scale }}>
        <div className="frame-inner" style={{ width: device.w, height: device.h, transform: `scale(${scale})` }}>
          <Board design={design} scenario={scenario} theme={theme} />
        </div>
      </div>
    </figure>
  );
};

export const ComparePage = ({ onOpen, onBack }: { onOpen: (d: DesignId) => void; onBack?: () => void }) => {
  const [scenario, setScenario] = useState<ScenarioId>('alarm');
  const [tablet, setTablet] = useState(tablets[0]);
  const [phone, setPhone] = useState(phones[0]);
  const [theme, setTheme] = useState<'day' | 'night'>('day');
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1200);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const stacked = width < 900;
  const tabletMax = stacked ? width - 8 : width * 0.62;
  const phoneMax = stacked ? Math.min(width - 8, 420) : width * 0.3;

  return (
    <div className="compare theme-day" ref={ref}>
      <header className="compare-head">
        {onBack && <button type="button" className="btn btn-primary btn-min" onClick={onBack}>← Retour à la surveillance</button>}
        <h1>ECA Surveillance — comparaison des propositions de design</h1>
        <p>Prototype V0.0.2 · <strong>non validé pour une surveillance opérationnelle</strong> · données fictives · chronomètres en temps réel. Les aperçus sont interactifs ; ouvrez une proposition en plein écran pour la tester sur votre tablette.</p>
        <div className="compare-controls">
          <div className="chips">
            {(Object.keys(scenarioLabels) as ScenarioId[]).map((s) => (
              <button key={s} type="button" className={`chip${s === scenario ? ' is-on' : ''}`} onClick={() => setScenario(s)}>{scenarioLabels[s]}</button>
            ))}
          </div>
          <div className="chips">
            {tablets.map((d) => <button key={d.id} type="button" className={`chip${d === tablet ? ' is-on' : ''}`} onClick={() => setTablet(d)}>{d.label}</button>)}
            {phones.map((d) => <button key={d.id} type="button" className={`chip${d === phone ? ' is-on' : ''}`} onClick={() => setPhone(d)}>{d.label}</button>)}
            <button type="button" className={`chip${theme === 'night' ? ' is-on' : ''}`} onClick={() => setTheme(theme === 'day' ? 'night' : 'day')}>Mode nuit</button>
          </div>
        </div>
      </header>

      {designs.map((d) => (
        <section key={d.id} className="compare-design">
          <div className="compare-title">
            <h2>Proposition {d.id} — {d.name}</h2>
            <button type="button" className="btn btn-primary btn-min" onClick={() => onOpen(d.id)}>Ouvrir en plein écran</button>
          </div>
          <p>{d.idea}</p>
          <div className={`frames${stacked ? ' is-stacked' : ''}`}>
            <Frame key={`${d.id}-${scenario}-t-${tablet.id}`} device={tablet} design={d.id} scenario={scenario} theme={theme} maxW={tabletMax} />
            <Frame key={`${d.id}-${scenario}-p-${phone.id}`} device={phone} design={d.id} scenario={scenario} theme={theme} maxW={phoneMax} />
          </div>
          <div className="proscons">
            <div><h3>Avantages</h3><ul>{d.pros.map((p) => <li key={p}>{p}</li>)}</ul></div>
            <div><h3>Inconvénients</h3><ul>{d.cons.map((p) => <li key={p}>{p}</li>)}</ul></div>
            <div><h3>Évaluation initiale (à mesurer en essai)</h3><table><tbody>{d.scores.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table></div>
          </div>
        </section>
      ))}

      <section className="compare-design recommendation">
        <h2>Recommandation provisoire</h2>
        <p>
          <strong>Base B (deux grandes cartes), avec les commandes et la lisibilité de C pour les états d’alarme.</strong> B affiche
          tout ce que le surveillant doit voir sans ouvrir d’écran, reste lisible avec 4 équipes, et la carte en alarme passe
          automatiquement en présentation « XXL » (bouton ACQUITTER de 96 px). A reste utile comme référence de formation pour
          les surveillants habitués au REGIS. Ce choix doit être confirmé par un essai avec gants, de nuit et en plein soleil.
        </p>
      </section>
    </div>
  );
};
