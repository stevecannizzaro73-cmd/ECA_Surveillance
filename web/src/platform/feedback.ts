// Sorties d'alarme du prototype WEB. Limites du navigateur :
// - son via Web Audio : volume système NON contrôlable, sortie audio non détectable ;
// - vibration : navigator.vibrate (Chrome Android uniquement, pas iOS) ;
// - flash LED : INDISPONIBLE dans un navigateur → sera natif Android (CameraManager.setTorchMode).
// Ces signaux sont des SIMULATIONS de principe, pas une alarme opérationnelle.

export type SoundLevel = 'critical' | 'intermediate' | null;

let ctx: AudioContext | null = null;
let loopTimer: number | null = null;
let currentLevel: SoundLevel = null;
let muted = false;

export const audioState = () => (ctx ? ctx.state : 'non initialisé');

/** Doit être appelé lors d'un geste de l'utilisateur (règle des navigateurs). */
export const unlockAudio = () => {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
};

const beep = (freq: number, ms: number, delayMs = 0, gain = 0.9) => {
  if (!ctx || muted) return;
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

export const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
const vibrate = (pattern: number[]) => {
  if (canVibrate() && !muted) navigator.vibrate(pattern);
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
  if (typeof navigator !== 'undefined' && canVibrate()) navigator.vibrate(0);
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

export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

export const keepScreenOn = async (on: boolean) => {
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
export const screenLockActive = () => !!wakeLock && !wakeLock.released;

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
