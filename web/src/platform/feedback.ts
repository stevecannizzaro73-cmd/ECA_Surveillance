// Sorties d'alarme du prototype WEB. Limites du navigateur :
// - son via Web Audio : volume système NON contrôlable, sortie audio non détectable ;
// - vibration : navigator.vibrate (Chrome Android uniquement, pas iOS) ;
// - flash LED : INDISPONIBLE dans un navigateur → sera natif Android (CameraManager.setTorchMode).
// Ces signaux sont des SIMULATIONS de principe, pas une alarme opérationnelle.

import { androidBridge } from './android';

export type SoundLevel = 'critical' | 'intermediate' | null;

let ctx: AudioContext | null = null;
let loopTimer: number | null = null;
let currentLevel: SoundLevel = null;
let muted = false;

// Dans l'APK de test, les bips sont joués par Android sur le canal ALARME.
export const nativeAlarmSound = () => !!androidBridge();
export const audioState = () => (nativeAlarmSound() ? 'running' : ctx ? ctx.state : 'non initialisé');
export const alarmVolume = () => androidBridge()?.alarmVolume() ?? null;

/** iPhone / iPad (Safari ou app installée depuis Safari). */
export const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// iPhone : par défaut, le son web est coupé par le bouton « silencieux ».
// La session audio « playback » (Safari 17+) le fait sonner quand même.
const preferPlaybackSession = () => {
  try {
    const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (s && s.type !== 'playback') s.type = 'playback';
  } catch {
    /* non pris en charge */
  }
};
export const playbackSessionSupported = () =>
  typeof navigator !== 'undefined' && 'audioSession' in navigator;

/** Doit être appelé lors d'un geste de l'utilisateur (règle des navigateurs). */
export const unlockAudio = () => {
  if (nativeAlarmSound()) return;
  try {
    preferPlaybackSession();
    if (!ctx) ctx = new AudioContext();
    if (ctx.state !== 'running') void ctx.resume();
  } catch {
    ctx = null;
  }
};

// Retour au premier plan (iPhone : le son est suspendu quand l'app passe en arrière-plan).
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') {
      try { void ctx.resume(); } catch { /* reprise au prochain toucher */ }
    }
  });
}

const beep = (freq: number, ms: number, delayMs = 0, gain = 0.9) => {
  if (muted) return;
  const android = androidBridge();
  if (android) { android.beep(freq, ms, delayMs, gain); return; }
  if (!ctx) return;
  const t0 = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.setValueAtTime(gain, t0 + ms / 1000 - 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + ms / 1000 + 0.02);
};

// Dans l'APK de test, la vibration passe par le vibreur Android (la WebView ne l'offre pas).
export const canVibrate = () => {
  const android = androidBridge();
  if (android) return android.hasVibrator();
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
};
export const vibrateNow = (pattern: number[]) => {
  const android = androidBridge();
  if (android) { if (android.hasVibrator()) android.vibrate(JSON.stringify(pattern)); }
  else if (canVibrate()) navigator.vibrate(pattern);
};
export const stopVibration = () => {
  const android = androidBridge();
  if (android) android.cancelVibration();
  else if (canVibrate()) navigator.vibrate(0);
};
const vibrate = (pattern: number[]) => {
  if (!muted) vibrateNow(pattern);
};

// Motifs PROVISOIRES (à valider, question Q-07)
export const patterns = {
  intermediate: () => {
    beep(1046, 160, 0);
    beep(1046, 160, 260);
    beep(1046, 160, 520);
    vibrate([300, 150, 300, 150, 300]);
  },
  critical: () => {
    beep(1318, 380, 0);
    beep(988, 380, 420);
    vibrate([700, 200]);
  },
  start: () => {
    beep(784, 110, 0, 0.6);
    beep(1175, 160, 140, 0.6);
    vibrate([80, 60, 80]);
  },
  failure: () => {
    beep(330, 600, 0);
    beep(330, 600, 900);
    vibrate([1000, 400, 1000]);
  }
};

/** Pilote le signal sonore global selon la plus haute alarme NON acquittée. */
export const setSoundLevel = (level: SoundLevel) => {
  if (level === currentLevel) return;
  currentLevel = level;
  if (loopTimer !== null) {
    window.clearInterval(loopTimer);
    loopTimer = null;
  }
  stopVibration();
  if (!level) return;
  // critique : signal persistant ; intermédiaire : salve répétée toutes les 8 s
  const run = level === 'critical' ? patterns.critical : patterns.intermediate;
  run();
  loopTimer = window.setInterval(run, level === 'critical' ? 850 : 8000);
};

export const setMuted = (m: boolean) => {
  muted = m;
};

// ---------------------------------------------------------------- appareil

type WakeLockSentinelLike = { release: () => Promise<void>; released?: boolean };
let wakeLock: WakeLockSentinelLike | null = null;

let nativeScreenOn = false;
export const wakeLockSupported = () => !!androidBridge() || (typeof navigator !== 'undefined' && 'wakeLock' in navigator);

export const keepScreenOn = async (on: boolean) => {
  const android = androidBridge();
  if (android) { android.setKeepScreenOn(on); nativeScreenOn = on; return; }
  try {
    if (on && !wakeLock && wakeLockSupported()) {
      wakeLock = await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock.request('screen');
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
};
export const screenLockActive = () => nativeScreenOn || (!!wakeLock && !wakeLock.released);

export type BatteryInfo = { level: number; charging: boolean } | null;

export const readBattery = async (): Promise<BatteryInfo> => {
  try {
    const nav = navigator as unknown as { getBattery?: () => Promise<{ level: number; charging: boolean }> };
    if (!nav.getBattery) return null;
    const b = await nav.getBattery();
    return { level: b.level, charging: b.charging };
  } catch {
    return null;
  }
};
