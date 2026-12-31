// Essai de l'APK sur un émulateur Android (lancé par .github/workflows/android-test.yml).
// Mode démo ×30 : 10 min = 20 s. Vérifie ce que les tests du moteur ne voient pas : son sur le canal
// alarme écran éteint, volume, service, vibreur, puis notification de secours une fois l'app arrêtée.
// Usage : node android-test/essai/emulateur.mjs <apk>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PKG = 'ch.cannizzaro.ecasurveillance.test';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6 });
const sh = (c) => adb('shell', c);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, fn, seconds = 30) => {
  let last = 'réponse vide';
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(500)) {
    const v = await Promise.resolve().then(fn).catch((e) => { last = String(e.message ?? e).split('\n')[0]; return null; });
    if (v) { console.log(`OK   ${what}`); return v; }
  }
  throw new Error(`ÉCHEC : ${what} (${last})`);
};
const shot = (name) => writeFileSync(`${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));

/** Exécute du JavaScript dans la page de l'app (inspection autorisée : APK de débogage). */
const page = async (expression, method = 'Runtime.evaluate') => {
  const pid = sh(`pidof ${PKG}`).trim();
  adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
  const [target] = await (await fetch('http://127.0.0.1:9222/json')).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  // Page remplacée pendant l'ouverture de l'app : sans réponse, échouer (et réessayer) au lieu d'attendre toujours.
  const answer = new Promise((ok, ko) => {
    ws.onmessage = (m) => ok(JSON.parse(m.data));
    ws.onclose = () => ko(new Error('page fermée sans réponse'));
    setTimeout(() => ko(new Error('page sans réponse après 10 s')), 10000).unref();
  });
  ws.send(JSON.stringify({ id: 1, method, params: method !== 'Runtime.evaluate' ? {} : { expression, awaitPromise: true, returnByValue: true } }));
  const r = await answer;
  ws.close();
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
};
const button = (text) => `[...document.querySelectorAll('button')].find((b) => b.textContent.includes(${JSON.stringify(text)}))`;

/** Tablette Samsung de 11 pouces (1920 × 1200, densité 240), dans les deux sens : tout doit tenir à l'écran. */
const onSamsung11 = async (what, selector) => {
  for (const [sense, size, w] of [['paysage', '1920x1200', 1280], ['portrait', '1200x1920', 800]]) {
    sh(`wm size ${size}`); sh('wm density 240');
    await until(`11 pouces ${sense} : ${what}`, () => page(`innerWidth === ${w} && (() => {
      const all = [...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.getBoundingClientRect());
      return all.length > 0 && all.every((r) => r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight);
    })()`), 15);
    shot(`essai-11-pouces-${sense}-${what.split(' ')[0]}`);
  }
  sh('wm size reset'); sh('wm density reset');
};

/** Son actif sur le canal alarme (lecteur de l'app en cours). */
const ringing = () => sh('dumpsys audio').split('\n').some((l) => l.includes('AudioPlaybackConfiguration') && l.includes('USAGE_ALARM') && l.includes('state:started'));

adb('install', '-r', process.argv[2]);
sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`);
sh('cmd media_session volume --stream 4 --set 2');
sh('logcat -c');
sh(`am start -W -n ${PKG}/.MainActivity`);

try {
  await until('app ouverte, version affichée', () => page("document.querySelector('.app-foot')?.textContent"), 60);
  await until('déclaration juridique au premier lancement', () => page(`!!${button('J’ACCEPTE')} && !document.querySelector('.sheet-close')`), 10);
  await onSamsung11('déclaration et J’ACCEPTE', '.sheet-head, .sheet-foot button');
  await page(`${button('J’ACCEPTE')}.click()`);
  // Un seul nom saisi, comme le ferait la fiche de préparation, puis démarrage par appui maintenu.
  await page("localStorage.setItem('eca-mode-demo','1'); location.reload()");
  await until('mode démo', () => page("!!document.querySelector('.proto-bar')"));
  if (await page(`!!${button('J’ACCEPTE')}`)) throw new Error('ÉCHEC : déclaration redemandée après accord');
  await page(`${button('INSCRIRE')}.click()`);
  await wait(500);
  await page(`(() => { const i = document.querySelector('.input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Muller'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await page(`(async () => { const b = [...document.querySelectorAll('.sheet button')].find((x) => x.textContent.includes('DÉMARRER')); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); })()`);
  await until('un nom et « Porteur 2 »', () => page("[...document.querySelectorAll('.tag-name')].map((x) => x.textContent.trim()).join() === 'Muller,Porteur 2'"));
  await page("[...document.querySelectorAll('.tag')][1].click()");
  await wait(500);
  await page(`(() => { const i = document.querySelector('.sheet .input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Rochat'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await wait(300);
  await page(`${button('ENREGISTRER LE NOM')}.click()`);
  await until('nom inscrit pendant la surveillance', () => page("[...document.querySelectorAll('.tag-name')][1].textContent.trim() === 'Rochat'"), 5);
  shot('essai-engagee');
  await until('service de surveillance actif', () => sh(`dumpsys activity services ${PKG}`).includes('isForeground=true'), 10);
  await until('volume des alarmes au maximum', () => page('ECAAndroid.volumePercent() === 100'), 10);

  sh('input keyevent KEYCODE_SLEEP');
  await until('écran éteint', () => /mWakefulness=(Asleep|Dozing)/.test(sh('dumpsys power')), 10);
  if (ringing()) throw new Error('ÉCHEC : sonne avant 10 min');
  await until('alarme de 10 min sonne écran éteint', ringing, 30);
  await until('notification d’alarme', () => sh('dumpsys notification --noredact').includes('10 min écoulées'), 10);
  await until('alarme de 30 min écran éteint', () => page("document.body.textContent.includes('Fin du temps de surveillance')"), 60);
  console.log('Vibreur :', sh('dumpsys vibrator_manager').split('\n').find((l) => /USAGE_ALARM/.test(l))?.trim() ?? 'aucune trace');

  sh('input keyevent KEYCODE_WAKEUP');
  sh('wm dismiss-keyguard');
  await wait(1500);
  shot('essai-alarme');
  await page(`${button('ACQUITTER')}.click()`);
  await until('silence après acquittement', () => !ringing(), 3);
  await until('rappel après 2 min', ringing, 12);
  await page(`${button('ACQUITTER')}.click()`);

  // App arrêtée brutalement : seule la notification programmée reste.
  await wait(500);
  sh(`run-as ${PKG} kill -9 $(pidof ${PKG})`);
  await until('notification de secours, app arrêtée', () => /channel=secours_critique/.test(sh('dumpsys notification --noredact')), 40);
  sh(`am start -W -n ${PKG}/.MainActivity`);
  await until('engagement repris à la réouverture', () => page("document.body.textContent.includes('Rochat')"), 40);
  shot('essai-reprise');
  // Page arrêtée par Android (mémoire) : l'app doit se recharger seule, sans écran vide.
  await page("window.avantArret = true");
  await page('', 'Page.crash').catch(() => null);
  await until('page rechargée après son arrêt, engagement repris', () => page("!window.avantArret && document.body.textContent.includes('Rochat')"), 40);
  await onSamsung11('tableau, porteurs et commandes', '.app-head button, .card, .tag, .card button');
  await page("document.querySelector('[aria-label=\"Tester les alarmes\"]').click()");
  await until('panneau : 2 essais à confirmer', () => page("[...document.querySelectorAll('.caps button')].filter((b) => b.textContent.includes('ENTENDU')).length === 2"), 5);
  await page(`${button('ENTENDU')}.click()`);
  await until('essai confirmé avec la date', () => page("document.querySelector('.caps').textContent.includes('Essai confirmé sur cet appareil le ') && document.querySelectorAll('.caps .cap-ok button').length === 1"), 5);
} catch (e) {
  try { shot('essai-echec'); } catch { /* rien */ }
  console.log(adb('logcat', '-d', '-t', '600', 'AndroidRuntime:E', 'chromium:I', 'cr_:I', 'ActivityManager:I', 'ActivityTaskManager:I', 'WebViewFactory:I', 'WebViewUpdateService:I', 'libc:F', 'DEBUG:F', '*:S'));
  console.log(sh(`logcat -d -b events | grep -E 'am_(kill|proc_died|crash|anr|proc_start)' | tail -40; ps -A | grep cannizzaro; dumpsys window | grep mCurrentFocus`));
  console.error(e);
  process.exit(1);
}
