import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build = un seul fichier HTML autonome (polices et scripts intégrés),
// ouvrable hors ligne par double-clic, sans serveur ni Internet.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: { outDir: 'dist', assetsInlineLimit: 100_000_000 }
});
