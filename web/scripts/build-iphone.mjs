// Prépare la version iPhone (web app installable depuis Safari) à partir de dist/index.html.
// Résultat : dist-iphone/ (index.html + manifeste + icônes + service worker hors ligne).
// Usage (dans web/) : npm run build && node scripts/build-iphone.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(web, 'dist-iphone');
const version = JSON.parse(readFileSync(join(web, 'package.json'), 'utf8')).version;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const head = `
    <link rel="manifest" href="manifest.webmanifest" />
    <link rel="apple-touch-icon" href="icon-180.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="ECA Surv." />
    <script>
      if ('serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
      }
    </script>
`;
let html = readFileSync(join(web, 'dist', 'index.html'), 'utf8');
if (!html.includes('</head>')) throw new Error('dist/index.html sans </head>');
html = html
  .replace(/<meta name="theme-color"[^>]*>/, '<meta name="theme-color" content="#ffffff" />')
  .replace('</head>', head + '  </head>');
writeFileSync(join(out, 'index.html'), html);

for (const f of ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) copyFileSync(join(web, 'ios', f), join(out, f));
writeFileSync(join(out, 'sw.js'), readFileSync(join(web, 'ios', 'sw.js'), 'utf8').replace('__VERSION__', version));
writeFileSync(join(out, '.nojekyll'), '');
console.log(`Version iPhone V${version} prête dans dist-iphone/`);
