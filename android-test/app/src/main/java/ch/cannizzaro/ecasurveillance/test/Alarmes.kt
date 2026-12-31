package ch.cannizzaro.ecasurveillance.test

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Sorties d'alarme, pilotées uniquement par l'état du moteur (mêmes règles que l'app iPhone).
 * Toutes les méthodes s'appellent depuis le fil principal, sauf les lectures d'état.
 * - son : canal ALARME, audible en mode silencieux ; boucle jouée par Android, sans minuterie ;
 * - volume : au maximum au démarrage d'une équipe et à chaque alarme, sauf avec des écouteurs (D-36) ;
 * - vibreur et flash : même rythme que le son.
 */
class Alarmes(private val context: Context) {

    /** Un bip : fréquence (Hz), durée (ms), départ (ms), amplitude. */
    private class Bip(val freq: Double, val ms: Int, val at: Int, val gain: Double)

    // Motifs PROVISOIRES (Q-07), identiques à ios/outils/generer-sons.py et à web/src/platform/feedback.ts.
    private val salve = listOf(Bip(1046.0, 160, 0, .9), Bip(1046.0, 160, 260, .9), Bip(1046.0, 160, 520, .9))
    private val critique = listOf(Bip(1318.0, 380, 0, .9), Bip(988.0, 380, 420, .9))

    /** Motif et durée d'une période (ms) : 4 s à 10 min, 2 s à 20 min, continu à 30 min (D-37). */
    private fun sound(name: String): Pair<List<Bip>, Int>? = when (name) {
        "first" -> salve to 4000
        "second" -> salve to 2000
        "critical" -> critique to 850
        "start" -> listOf(Bip(784.0, 110, 0, .6), Bip(1175.0, 160, 140, .6)) to 400
        "failure" -> listOf(Bip(330.0, 600, 0, .9), Bip(330.0, 600, 900, .9)) to 1600
        else -> null
    }

    private val rate = 22_050
    private val audio = context.getSystemService(AudioManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

    private var signal = ""
    private var vibrate = false
    private var flash = false
    private var loop: AudioTrack? = null
    private var watching = false

    @Volatile var failed = false
        private set

    // ------------------------------------------------------------ état voulu

    fun setAlarm(signal: String, vibrate: Boolean, flash: Boolean) {
        val changed = signal != this.signal
        val vibrationChanged = changed || vibrate != this.vibrate
        val flashChanged = changed || flash != this.flash
        this.signal = signal
        this.vibrate = vibrate
        this.flash = flash
        if (changed) {
            handler.removeCallbacks(check)
            stopLoop()
            if (signal.isNotEmpty()) check.run()
        }
        if (vibrationChanged) loopVibration(if (vibrate) signal else "")
        if (flashChanged) runTorch(if (flash) signal else "")
        if (changed && signal.isEmpty() && !watching) restoreVolume()
    }

    fun setWatching(on: Boolean) {
        watching = on
        if (on) raiseVolume() else if (signal.isEmpty()) restoreVolume()
    }

    fun stop() {
        watching = false
        setAlarm("", vibrate = false, flash = false)
        restoreVolume()
    }

    /** Chaque seconde pendant une alarme : volume remis au maximum, son relancé s'il s'est arrêté. */
    private val check = object : Runnable {
        override fun run() {
            if (signal.isEmpty()) return
            raiseVolume()
            if (loop?.playState != AudioTrack.PLAYSTATE_PLAYING) {
                stopLoop()
                loop = runCatching { play(signal, -1) }.getOrNull()
                failed = loop?.playState != AudioTrack.PLAYSTATE_PLAYING
            }
            handler.postDelayed(this, 1000)
        }
    }

    // ------------------------------------------------------------ son

    fun playOnce(name: String, repeats: Int) {
        val period = sound(name)?.second ?: return
        raiseVolume()
        val track = runCatching { play(name, repeats) }.getOrNull()
        failed = track?.playState != AudioTrack.PLAYSTATE_PLAYING
        handler.postDelayed({
            release(track)
            if (!watching && signal.isEmpty()) restoreVolume()
        }, period * (repeats + 1L) + 300)
    }

    /** Joue `repeats` répétitions (-1 : sans fin). */
    private fun play(name: String, repeats: Int): AudioTrack {
        val (bips, ms) = sound(name)!!
        val pcm = render(bips, ms)
        val track = AudioTrack.Builder()
            .setAudioAttributes(attributes)
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(rate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(pcm.size * 2)
            .build()
        track.write(pcm, 0, pcm.size)
        if (repeats != 0) track.setLoopPoints(0, pcm.size, repeats)
        track.play()
        return track
    }

    /** Onde carrée, avec attaque et fin douces pour éviter les clics. */
    private fun render(bips: List<Bip>, totalMs: Int): ShortArray {
        val pcm = ShortArray(rate * totalMs / 1000)
        for (b in bips) {
            val start = rate * b.at / 1000
            val length = rate * b.ms / 1000
            val period = rate / b.freq
            for (i in 0 until length) {
                if (start + i >= pcm.size) break
                val env = minOf(1.0, i / (rate * .01), (length - i) / (rate * .02))
                val wave = if (i % period < period / 2) 1 else -1
                pcm[start + i] = (wave * env * b.gain * 32_000).toInt().toShort()
            }
        }
        return pcm
    }

    private fun stopLoop() {
        release(loop)
        loop = null
    }

    private fun release(track: AudioTrack?) {
        track ?: return
        runCatching { track.stop() }
        track.release()
    }

    // ------------------------------------------------------------ volume

    /** Volume choisi par l'utilisateur, remis à la fin de la surveillance. */
    private var previousVolume: Int? = null
    private val maxVolume get() = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM)
    private val currentVolume get() = audio.getStreamVolume(AudioManager.STREAM_ALARM)

    val volumePercent: Int get() = currentVolume * 100 / maxVolume.coerceAtLeast(1)

    val headphones: Boolean
        get() = audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any {
            it.type in setOf(
                AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_USB_HEADSET,
                AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_HEARING_AID,
                26 /* TYPE_BLE_HEADSET, Android 12 */
            )
        }

    /** Pas de volume forcé avec des écouteurs : risque pour l'audition. */
    private fun raiseVolume() {
        runCatching {
            if (headphones || currentVolume >= maxVolume) return
            if (previousVolume == null) previousVolume = currentVolume
            audio.setStreamVolume(AudioManager.STREAM_ALARM, maxVolume, 0)
        }
    }

    private fun restoreVolume() {
        val previous = previousVolume ?: return
        previousVolume = null
        // Si l'utilisateur a changé le volume entre-temps, son choix est gardé.
        runCatching { if (currentVolume >= maxVolume) audio.setStreamVolume(AudioManager.STREAM_ALARM, previous, 0) }
    }

    // ------------------------------------------------------------ vibreur

    private val vibrator: Vibrator =
        if (Build.VERSION.SDK_INT >= 31) context.getSystemService(VibratorManager::class.java).defaultVibrator
        else @Suppress("DEPRECATION") context.getSystemService(Vibrator::class.java)

    /** Faux sur les tablettes sans vibreur. */
    val hasVibrator: Boolean get() = vibrator.hasVibrator()

    /** Une salve de vibrations de 0,4 s, complétée par une pause jusqu'à `periodMs`. */
    private fun burst(times: Int, periodMs: Long): LongArray {
        val t = LongArray(times * 2 + 1) { if (it == 0) 0L else if (it % 2 == 1) 400L else 200L }
        t[times * 2] = (periodMs - (times * 600L - 200L)).coerceAtLeast(0)
        return t
    }

    // L'usage « alarme » autorise la vibration écran verrouillé et en mode silencieux.
    @Suppress("DEPRECATION")
    private fun vibrate(timings: LongArray, repeat: Int) {
        if (hasVibrator) runCatching { vibrator.vibrate(VibrationEffect.createWaveform(timings, repeat), attributes) }
    }

    fun buzz(times: Int) {
        if (times < 1 || (vibrate && signal.isNotEmpty())) return // ne pas interrompre la vibration d'une alarme
        vibrate(burst(times, 0), -1)
    }

    private fun loopVibration(signal: String) {
        when (signal) {
            "first" -> vibrate(burst(3, 4000), 0)
            "second" -> vibrate(burst(2, 2000), 0)
            "critical" -> vibrate(burst(1, 1000), 0)
            else -> vibrator.cancel()
        }
    }

    // ------------------------------------------------------------ flash

    private val camera = context.getSystemService(CameraManager::class.java)
    private val torchId: String? by lazy {
        runCatching {
            camera.cameraIdList.firstOrNull { camera.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true }
        }.getOrNull()
    }
    val hasFlash: Boolean get() = torchId != null

    private var torchSignal = ""
    private var torchStep = 0
    private var torchOn = false

    /** Un pas dure 0,5 s, soit au plus 1 éclat par seconde (pas de clignotement rapide). */
    private val torchBeat = object : Runnable {
        override fun run() {
            val lit = when (torchSignal) {
                "first" -> torchStep % 8 < 2
                "second" -> torchStep % 4 < 2
                "critical" -> torchStep % 2 == 0
                else -> return
            }
            torch(lit)
            torchStep++
            handler.postDelayed(this, 500)
        }
    }

    private fun runTorch(signal: String) {
        handler.removeCallbacks(torchBeat)
        torchSignal = signal
        torchStep = 0
        if (signal.isEmpty() || !hasFlash) torch(false) else torchBeat.run()
    }

    /** Test : 3 éclats. */
    fun testFlash() {
        if (torchSignal.isNotEmpty()) return
        runTorch("critical")
        // Une vraie alarme a pu commencer entre-temps : on revient à l'état voulu.
        handler.postDelayed({ runTorch(if (flash) signal else "") }, 3000)
    }

    private fun torch(on: Boolean) {
        val id = torchId ?: return
        if (on == torchOn) return
        torchOn = runCatching { camera.setTorchMode(id, on); on }.getOrDefault(false)
    }
}
