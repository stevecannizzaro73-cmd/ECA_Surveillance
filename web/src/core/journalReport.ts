// Contenu du rapport « Journal des événements » (logique pure, sans DOM).
// Le rendu (PDF web, puis PDF Android) consomme cette structure : même contenu sur toutes les plateformes.

import type { Session } from './types';

export type JournalReport = {
  title: string;
  /** Lignes d'en-tête (date de génération, version, avertissement). */
  meta: string[];
  /** Événements dans l'ordre chronologique : [heure, équipe, texte]. */
  rows: [string, string, string][];
  fileName: string;
};

/** Texte affiché dans les Réglages et dans le PDF, mot pour mot celui de l'iPhone (D-45, vérifié par un test). */
export const RESPONSIBILITY = 'Cette application est une aide à la surveillance. Elle ne remplace ni les procédures en vigueur, ni un moyen de surveillance de secours. L’utilisateur est seul responsable de son utilisation, de la vérification des temps et des alarmes, et des décisions prises. Le créateur de l’application décline toute responsabilité en cas de dysfonctionnement, d’erreur ou de mauvaise utilisation.';

const pad = (n: number) => String(n).padStart(2, '0');
const dateStr = (t: number) => { const d = new Date(t); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; };
const timeStr = (t: number) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };

export const buildJournalReport = (session: Session, generatedAt: number, version: string, demo = false, platform = ''): JournalReport => {
  const events = [...session.journal].sort((a, b) => a.at - b.at);
  const first = events[0]?.at;
  const last = events[events.length - 1]?.at;
  const d = new Date(generatedAt);
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const meta = [
    `Généré le ${dateStr(generatedAt)} à ${timeStr(generatedAt)} · ECA Surveillance V${version}${platform && ` (${platform})`}`,
    events.length
      ? `${events.length} événement(s), du ${dateStr(first!)} ${timeStr(first!)} au ${dateStr(last!)} ${timeStr(last!)}`
      : 'Aucun événement enregistré.',
    ...(demo ? ['MODE DÉMO, DONNÉES FICTIVES'] : []),
    RESPONSIBILITY
  ];
  if (session.speed !== 1) meta.push(`Chronomètres accélérés ×${session.speed} (démonstration) : les heures affichées sont réelles, les durées sont accélérées.`);
  return {
    title: 'Journal des événements — Surveillance APR',
    meta,
    rows: events.map((e) => [timeStr(e.at), e.teamLabel, e.text]),
    fileName: `journal-eca-surveillance-${stamp}.pdf`
  };
};
