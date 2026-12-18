// Export du journal : téléchargement PDF et envoi par mail.
// Le web ne peut pas joindre un fichier à un mail tout seul : on utilise le menu « Partager »
// du système (Android/iOS : choix de l'app mail, PDF joint). Sinon : PDF téléchargé + mail préparé
// à compléter à la main. Aucun envoi automatique, aucun serveur.

import type { JournalReport } from '../core/journalReport';
import { journalPdf } from './pdf';

export type ShareResult = 'shared' | 'cancelled' | 'downloaded-mail' | 'failed';

const pdfBlob = (r: JournalReport) => new Blob([journalPdf(r) as BlobPart], { type: 'application/pdf' });

export const downloadJournalPdf = (r: JournalReport) => {
  const url = URL.createObjectURL(pdfBlob(r));
  const a = document.createElement('a');
  a.href = url; a.download = r.fileName; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const emailJournalPdf = async (r: JournalReport): Promise<ShareResult> => {
  const subject = `ECA Surveillance – ${r.title} – ${r.fileName.replace(/^journal-eca-surveillance-|\.pdf$/g, '')}`;
  const body = `Journal des événements de surveillance APR en pièce jointe (PDF).\n${r.meta.join('\n')}`;
  try {
    const file = new File([pdfBlob(r)], r.fileName, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: subject, text: body });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    // autre échec : on bascule sur téléchargement + mail préparé
  }
  try {
    downloadJournalPdf(r);
    const mail = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + '\n\n(Joindre le fichier ' + r.fileName + ' qui vient d’être téléchargé.)')}`;
    window.open(mail, '_blank') ?? (window.location.href = mail);
    return 'downloaded-mail';
  } catch {
    return 'failed';
  }
};
