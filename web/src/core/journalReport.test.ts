import { describe, expect, it } from 'vitest';
import { buildJournalReport } from './journalReport';
import { journalPdf, toWinAnsi, wrap } from '../platform/pdf';
import { buildScenario } from './scenarios';
import swift from '../../../ios/ECASurveillance/Core/DeclarationJuridique.swift?raw';
import { acceptance, acceptedAt, LEGAL_REMINDER, LEGAL_SECTIONS, LEGAL_TITLE, LEGAL_VERSION } from './declarationJuridique';

describe('journal PDF', () => {
  const at = new Date(2026, 11, 18, 14, 5, 0).getTime();
  const session = buildScenario('alarm', at);
  const r = buildJournalReport(session, at, '0.0.5');

  it('liste les événements dans l’ordre chronologique avec version et avertissement', () => {
    expect(r.rows.length).toBe(session.journal.length);
    const times = [...session.journal].map((e) => e.at).sort((a, b) => a - b);
    expect(r.rows[0][0]).toBe(new Date(times[0]).toTimeString().slice(0, 8));
    expect(r.meta.join(' ')).toContain('V0.0.5');
    expect(r.meta).toContain(LEGAL_REMINDER);
    expect(r.meta.join(' ').toLowerCase()).not.toContain('prototype');
    expect(r.fileName).toBe('journal-eca-surveillance-2026-12-18-1405.pdf');
  });

  it('reprend mot pour mot la déclaration juridique de l’iPhone', () => {
    const sections = [...swift.matchAll(/\("([^"]*)",\s*"([^"]*)"\)/g)].map((m) => ({ title: m[1], text: m[2] }));
    expect(sections).toEqual(LEGAL_SECTIONS);
    expect(swift).toContain(`title = "${LEGAL_TITLE}"`);
    expect(swift).toContain(`reminder = "${LEGAL_REMINDER}"`);
    expect(swift).toContain(`static let version = ${LEGAL_VERSION}\n`);
  });

  it('redemande l’accord seulement si le texte change', () => {
    const saved = acceptance(at, 1);
    expect(acceptedAt(saved, 1)).toBe(at);
    expect(acceptedAt(saved, 2)).toBeNull();
    expect(acceptedAt(null)).toBeNull();
    expect(acceptedAt('n’importe quoi')).toBeNull();
  });

  it('produit un PDF bien formé', () => {
    const b = journalPdf(r);
    const s = String.fromCharCode(...b);
    expect(s.startsWith('%PDF-1.4')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
    const xref = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(xref, xref + 4)).toBe('xref');
  });

  it('encode les accents en WinAnsi et ne plante jamais', () => {
    expect(toWinAnsi('Équipe é ’ – ⚠ 漢')).toEqual([0xc9, 0x71, 0x75, 0x69, 0x70, 0x65, 0x20, 0xe9, 0x20, 0x92, 0x20, 0x96, 0x20, 0x21, 0x20, 0x3f]);
  });

  it('coupe les textes longs sans perte', () => {
    const t = 'Contrôle de pression complet pour tous les porteurs engagés '.repeat(4).trim();
    const lines = wrap(t, 200, 9.5);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((l) => String.fromCharCode(...l)).join(' ')).toBe(String.fromCharCode(...toWinAnsi(t)));
  });
});
