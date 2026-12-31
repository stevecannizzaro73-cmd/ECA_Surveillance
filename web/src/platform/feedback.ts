// Sorties d'alarme, pilotées uniquement par l'état du moteur.
// Dans l'APK Android : tout est joué par Android (Alarmes.kt), sur le canal ALARME.
// Dans un navigateur (aperçu) : Web Audio et navigator.vibrate ; volume non contrôlable, flash indisponible.

import { signalRules } from '../core/profiles';
import type { AlarmSignal } from '../core/types';
import { androidBridge } from './android';

export type SoundName = AlarmSignal | 'start' | 'failure';

let ctx: AudioContext | null = null;

export const isNative = () => !!androidBridge();
export const audioState = () => (isNative() ? 'running' : ctx ? ctx.state : 'non initialisé');

/** Doit être appelé lors d'un geste de l'utilisateur (règle des navigateurs). */
export const unlockAudio = () => {
  if (isNative()) return;
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
};

const beep = (freq: number, ms: number, delayMs: number, gain: number) => {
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

// Motifs PROVISOIRES (Q-07), identiques à ios/outils/generer-sons.py et Alarmes.kt :
// [fréquence Hz, durée ms, départ ms, amplitude]
const intermediate = [[1046, 160, 0, 0.9], [1046, 160, 260, 0.9], [1046, 160, 520, 0.9]];
const sounds: Record<SoundName, number[][]> = {
  first: intermediate,
  second: intermediate,
  critical: [[1318, 380, 0, 0.9], [988, 380, 420, 0.9]],
  start: [[784, 110, 0, 0.6], [1175, 160, 140, 0.6]],
  failure: [[330, 600, 0, 0.9], [330, 600, 900, 0.9]]
};
/** Vibrations par salve : 3 à 10 min, 2 à 20 min, 1 par seconde à 30 min. */
const buzzes: Record<AlarmSignal, number> = { first: 3, second: 2, critical: 1 };

export const canVibrate = () => {
  const android = androidBridge();
  if (android) return android.hasVibrator();
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
};
export const hasFlash = () => androidBridge()?.hasFlash() ?? false;
export const testFlash = () => androidBridge()?.testFlash();

/** `times` vibrations de 0,4 s. */
export const buzz = (times: number) => {
  const android = androidBridge();
  if (android) android.buzz(times);
  else if (canVibrate()) navigator.vibrate(Array.from({ length: times * 2 - 1 }, (_, i) => (i % 2 ? 200 : 400)));
};

/** Joue un son `1 + repeats` fois (démarrage d'une équipe, tests). */
export const playOnce = (name: SoundName, repeats = 0) => {
  const android = androidBridge();
  if (android) { android.playOnce(name, repeats); return; }
  const period = name in signalRules ? signalRules[name as AlarmSignal].periodMs : 0;
  for (let i = 0; i <= repeats; i++) for (const [f, ms, at, g] of sounds[name]) beep(f, ms, at + i * period, g);
};

let loopTimer: number | null = null;
let current = '';

/** Signal global : le plus urgent parmi les alarmes NON acquittées. Null = silence. */
export const setAlarm = (signal: AlarmSignal | null, vibrate: boolean, flash: boolean, text: string) => {
  const wanted = JSON.stringify([signal, vibrate, flash, text]);
  if (wanted === current) return;
  current = wanted;
  const android = androidBridge();
  if (android) { android.setAlarm(signal ?? '', vibrate, flash, text); return; }
  if (loopTimer !== null) window.clearInterval(loopTimer);
  loopTimer = null;
  if (canVibrate()) navigator.vibrate(0);
  if (!signal) return;
  const run = () => { playOnce(signal); if (vibrate) buzz(buzzes[signal]); };
  run();
  loopTimer = window.setInterval(run, signalRules[signal].periodMs);
};

/** Défaillances à signaler pendant une surveillance (lisibles dans l'APK uniquement). */
export const outputFault = (): 'sound' | 'volume' | null => {
  const android = androidBridge();
  if (!android) return null;
  return android.soundFailed() ? 'sound' : android.volumePercent() < 50 ? 'volume' : null;
};

/** Horloge interne : dans l'APK, elle continue en veille ; dans un navigateur, elle peut s'arrêter. */
export const monoNow = () => androidBridge()?.elapsedRealtime() ?? performance.now();

// ---------------------------------------------------------------- appareil

type WakeLockSentinelLike = { release: () => Promise<void>; released?: boolean };
let wakeLock: WakeLockSentinelLike | null = null;

let nativeScreenOn = false;
export const wakeLockSupported = () => !!androidBridge() || (typeof navigator !== 'undefined' && 'wakeLock' in navigator);

/** Équipe à surveiller : écran maintenu allumé ; dans l'APK, app active écran verrouillé et volume au maximum. */
export const setWatching = async (on: boolean) => {
  const android = androidBridge();
  if (android) { android.setWatching(on); nativeScreenOn = on; return; }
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
