import type { AlarmEntry, GeneralData, Team } from './types';
import { elapsedSeconds, formatDuration, minPressure, statusLabel, teamMission } from './domain';

type ReportInput = {
  general: GeneralData;
  teams: Team[];
  alarmHistory: AlarmEntry[];
};

const safeFilenamePart = (value: string) => value.trim().replace(/[^a-z0-9-_]/gi, '_') || 'sans_SAE';

export async function exportSurveillanceReport({ general, teams, alarmHistory }: ReportInput) {
  try {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const now = new Date();
    let y = 18;

    const page = (space = 20) => {
      if (y + space > 285) {
        doc.addPage();
        y = 18;
      }
    };

    const text = (value: string, x: number, maxWidth = 128) => {
      const lines = doc.splitTextToSize(value || '—', maxWidth);
      doc.text(lines, x, y);
      y += Math.max(6, lines.length * 5);
    };

    const line = (label: string, value: string) => {
      page(10);
      doc.setFont('helvetica', 'bold');
      doc.text(`${label}:`, 14, y);
      doc.setFont('helvetica', 'normal');
      text(value || '—', 62);
    };

    doc.setFillColor(226, 0, 26);
    doc.rect(0, 0, 210, 16, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('ECAir', 14, 11);
    doc.setFontSize(10);
    doc.text('Rapport de surveillance ARI', 44, 11);

    doc.setTextColor(20, 20, 20);
    y = 26;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Données générales', 14, y);
    y += 8;
    doc.setFontSize(10);

    line('Date du rapport', now.toISOString().slice(0, 10));
    line('Généré le', now.toLocaleString('fr-CH'));
    line('Adresse', general.address);
    line("Chef d'intervention", general.interventionChief);
    line('Surveillant', general.supervisor);
    line('Numéro SAE', general.sae);

    y += 3;
    doc.setDrawColor(226, 0, 26);
    doc.line(14, y, 196, y);
    y += 9;

    teams.forEach((team) => {
      page(48 + team.people.length * 10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      text(`${team.label} - ${teamMission(team)}`, 14, 180);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      text(
        `Bouteille: ${team.bottleType} - Mode: ${team.bottleMode} - Litres: ${team.volume} L - Pression départ: ${team.startPressure} bar`,
        14,
        180
      );
      text(`Alarmes: ${team.alarms.join(' / ')} min - Temps engagé: ${formatDuration(elapsedSeconds(team))}`, 14, 180);
      text(`Pression min.: ${minPressure(team)} bar - Statut: ${statusLabel(team.status)}`, 14, 180);

      team.people.forEach((person, index) => {
        page(8);
        text(
          `- ${person.name || `Porteur ${index + 1}`} - NIP: ${person.nip || '—'} - Pression: ${person.pressure} bar`,
          18,
          170
        );
      });
      y += 4;
    });

    if (alarmHistory.length) {
      page(30);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('Historique des alarmes et contrôles', 14, y);
      y += 8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);

      alarmHistory.forEach((entry) => {
        page(18);
        doc.setFont('helvetica', 'bold');
        const alarmStatus = entry.status === 'validated' ? 'Validée' : 'Active';
        text(`${new Date(entry.triggeredAt).toLocaleTimeString('fr-CH')} - ${entry.message} - ${alarmStatus}`, 14, 180);
        doc.setFont('helvetica', 'normal');

        if (entry.validatedAt) {
          text(`Validation: ${new Date(entry.validatedAt).toLocaleTimeString('fr-CH')}`, 18, 170);
        }

        if (!entry.controls.length) {
          text('Aucun contrôle de pression saisi.', 18, 170);
        }

        entry.controls.forEach((control, index) => {
          page(14 + control.pressures.length * 5);
          text(`Contrôle ${index + 1} - Heure: ${control.time ? new Date(control.time).toLocaleString('fr-CH') : '—'}`, 18, 170);

          control.pressures.forEach((pressure) => {
            text(`- ${pressure.label} - NIP: ${pressure.nip || '—'} - Pression: ${pressure.pressure} bar`, 22, 166);
          });
        });
        y += 3;
      });
    }

    if (y > 250) {
      doc.addPage();
    }

    y = 270;
    doc.setDrawColor(180, 180, 180);
    doc.line(14, y, 92, y);
    doc.line(116, y, 196, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.text('Date', 14, y);
    doc.text('Signature', 116, y);

    doc.save(`ECAir_rapport_${safeFilenamePart(general.sae)}.pdf`);
  } catch {
    window.print();
  }
}
