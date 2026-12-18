import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import pkg from './package.json';

// Build = un seul fichier HTML autonome (polices et scripts intégrés),
// ouvrable hors ligne par double-clic, sans serveur ni Internet.
export default defineConfig({
  base: './',
  // Numéro de version unique : web/package.json (affiché dans l'en-tête et les Réglages).
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), viteSingleFile()],
  build: { outDir: 'dist', assetsInlineLimit: 100_000_000 }
});
