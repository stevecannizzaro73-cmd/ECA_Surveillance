// Pont vers l'APK de test Android (coque WebView, dossier android-test/).
// Absent dans un navigateur : toutes les fonctions retombent alors sur les API web.
// Les fonctions natives exposées par la coque (objet window.ECAAndroid) :
//   beep(fréq, ms, délai, gain) / alarmVolume() — son sur le canal ALARME d'Android
//   vibrate(json) / hasVibrator() / cancelVibration() / setKeepScreenOn(bool)
//   sharePdf(base64, nomFichier, sujet, texte) / savePdf(base64, nomFichier) -> bool

type Bridge = {
  beep: (freq: number, ms: number, delayMs: number, gain: number) => void;
  alarmVolume: () => string;
  vibrate: (patternJson: string) => void;
  hasVibrator: () => boolean;
  cancelVibration: () => void;
  setKeepScreenOn: (on: boolean) => void;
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
