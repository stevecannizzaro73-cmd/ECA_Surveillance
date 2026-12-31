import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import changelog from '../../CHANGELOG.md?raw';

// Garde-fou : chaque numéro de version livré doit avoir son entrée dans le CHANGELOG.
describe('numéro de version', () => {
  it('suit le format MAJEUR.MINEUR.CORRECTIF', () => {
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it('a une entrée dans CHANGELOG.md', () => {
    expect(changelog).toContain(`ECA Surveillance Android V${pkg.version} `);
  });
});
