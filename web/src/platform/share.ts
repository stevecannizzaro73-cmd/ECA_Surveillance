// Export du journal : téléchargement PDF et envoi par mail.
// Le web ne peut pas joindre un fichier à un mail tout seul : on utilise le menu « Partager »
// du système (Android/iOS : choix de l'app mail, PDF joint). Sinon : PDF téléchargé + mail préparé
// à compléter à la main. Aucun envoi automatique, aucun serveur.

import type { JournalReport } from '../core/journalReport';
import { journalPdf } from './pdf';
import { androidBridge, bytesToBase64 } from './android';

export type ShareResult = 'shared' | 'cancelled' | 'downloaded-mail' | 'failed';

const pdfBlob = (r: JournalReport) => new Blob([journalPdf(r) as BlobPart], { type: 'application/pdf' });

type ClaudeDownloads = { save: (r: { filename: string; data: Blob }) => Promise<unknown> };
type ClaudeHost = { use: (name: string) => Promise<ClaudeDownloads | null> };

/**
 * Télécharge le PDF. Dans la visionneuse claude.ai (aperçu du prototype), les téléchargements
 * directs sont bloqués : on passe alors par le service « downloads » de la visionneuse.
 * Résout `false` si le fichier n'a pas pu être proposé.
 */
export const downloadJournalPdf = async (r: JournalReport): Promise<boolean> => {
  const android = androidBridge();
  if (android) {
    try { return android.savePdf(bytesToBase64(journalPdf(r)), r.fileName); } catch { return false; }
  }
  const blob = pdfBlob(r);
  const host = (window as unknown as { claude?: ClaudeHost }).claude;
  if (host?.use) {
    try {
      const d = await host.use('downloads');
      if (d) { await d.save({ filename: r.fileName, data: blob }); return true; }
    } catch { return false; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = r.fileName; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
};

export const emailJournalPdf = async (r: JournalReport): Promise<ShareResult> => {
  const subject = `ECA Surveillance – ${r.title} – ${r.fileName.replace(/^journal-eca-surveillance-|\.pdf$/g, '')}`;
  const body = `Journal des événements de surveillance APR en pièce jointe (PDF).\n${r.meta.join('\n')}`;
  const android = androidBridge();
  if (android) {
    // APK de test : menu Partager d'Android avec le PDF joint.
    try { android.sharePdf(bytesToBase64(journalPdf(r)), r.fileName, subject, body); return 'shared'; } catch { return 'failed'; }
  }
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
    if (!(await downloadJournalPdf(r))) return 'failed';
    const mail = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + '\n\n(Joindre le fichier ' + r.fileName + ' qui vient d’être téléchargé.)')}`;
    window.open(mail, '_blank') ?? (window.location.href = mail);
    return 'downloaded-mail';
  } catch {
    return 'failed';
  }
};
