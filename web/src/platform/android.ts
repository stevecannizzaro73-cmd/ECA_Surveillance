// Pont vers l'APK de test Android (coque WebView, dossier android-test/).
// Absent dans un navigateur : toutes les fonctions retombent alors sur les API web.
// Côté natif : Pont dans MainActivity.kt, sorties d'alarme dans Alarmes.kt.

type Bridge = {
  /** Signal continu jusqu'au prochain appel ('' = arrêt) : son, vibreur, flash. `text` : notification affichée. */
  setAlarm: (signal: string, vibrate: boolean, flash: boolean, text: string) => void;
  /** Équipe à surveiller : écran allumé, volume au maximum, app maintenue active écran verrouillé. */
  setWatching: (on: boolean) => void;
  /** Son joué une fois (démarrage, tests) : first, second, critical, start, failure. */
  playOnce: (sound: string, repeats: number) => void;
  buzz: (times: number) => void;
  testFlash: () => void;
  hasVibrator: () => boolean;
  hasFlash: () => boolean;
  /** Volume du canal alarme, de 0 à 100. */
  volumePercent: () => number;
  headphones: () => boolean;
  soundFailed: () => boolean;
  notificationsAllowed: () => boolean;
  /** Identifiant de l'appareil, gardé localement : lie un essai confirmé à cet appareil. */
  deviceId: () => string;
  /** Remplace les notifications de secours : [{title, body, critical, at}]. */
  schedule: (json: string) => void;
  /** Horloge interne (ms) : continue en veille et ignore les changements d'heure. */
  elapsedRealtime: () => number;
  sharePdf: (base64: string, fileName: string, subject: string, body: string) => void;
  savePdf: (base64: string, fileName: string) => boolean;
};

export const androidBridge = (): Bridge | null =>
  typeof window !== 'undefined' ? ((window as unknown as { ECAAndroid?: Bridge }).ECAAndroid ?? null) : null;

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
