package ch.cannizzaro.ecasurveillance.test

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import java.io.File

/**
 * APK de TEST : affiche le prototype web (web/dist/index.html, embarqué) en plein écran,
 * hors ligne. Ce n'est pas l'application native finale (phase 3, décision D-14).
 * Le prototype appelle les fonctions natives via l'objet JavaScript « ECAAndroid ».
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Origine https stable : les données (localStorage) sont conservées d'un lancement à l'autre.
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.textZoom = 100
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == "appassets.androidplatform.net") return false
                    // Liens externes (mailto:, etc.) : ouverts par le système, jamais dans l'app.
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "ECAAndroid")
        }
        setContentView(webView)
        if (savedInstanceState != null) webView.restoreState(savedInstanceState)
        else webView.loadUrl("https://appassets.androidplatform.net/assets/index.html")
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    // Les chronomètres et alarmes continuent si l'app passe en arrière-plan : on ne met
    // volontairement PAS la WebView en pause (webView.onPause / pauseTimers ne sont pas appelés).

    @Deprecated("Bouton retour")
    override fun onBackPressed() {
        // Évite de quitter la surveillance par erreur.
        Toast.makeText(this, "Pour quitter, utilisez le bouton Accueil.", Toast.LENGTH_SHORT).show()
    }

    // ------------------------------------------------------------------ son
    // Les bips sont joués par Android sur le canal ALARME (pas le canal média) :
    // ils suivent le volume des alarmes, porté au maximum au premier bip, et sonnent
    // en mode silencieux / vibreur (seul « Ne pas déranger » total peut les couper).

    private val sampleRate = 44_100
    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private val soundHandler = Handler(Looper.getMainLooper())
    private var alarmVolumeRaised = false

    private val alarmAttributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

    private fun raiseAlarmVolume() {
        if (alarmVolumeRaised) return
        alarmVolumeRaised = true
        runCatching {
            val max = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            if (audio.getStreamVolume(AudioManager.STREAM_ALARM) < max)
                audio.setStreamVolume(AudioManager.STREAM_ALARM, max, 0)
        }
    }

    /** Onde carrée (comme le prototype web), avec rampes de 10 ms pour éviter les clics. */
    private fun playTone(freq: Double, ms: Int, gain: Double) {
        val n = sampleRate * ms / 1000
        if (n <= 0) return
        val ramp = sampleRate / 100
        val pcm = ShortArray(n)
        val period = sampleRate / freq
        for (i in 0 until n) {
            val env = minOf(1.0, i / ramp.toDouble(), (n - i) / ramp.toDouble())
            val v = if ((i % period) < period / 2) 1.0 else -1.0
            pcm[i] = (v * env * gain.coerceIn(0.0, 1.0) * Short.MAX_VALUE * 0.8).toInt().toShort()
        }
        val track = AudioTrack.Builder()
            .setAudioAttributes(alarmAttributes)
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(n * 2)
            .build()
        track.write(pcm, 0, n)
        track.play()
        soundHandler.postDelayed({ runCatching { track.stop() }; track.release() }, ms + 200L)
    }

    private fun vibrator(): Vibrator =
        if (Build.VERSION.SDK_INT >= 31) (getSystemService(VibratorManager::class.java)).defaultVibrator
        else @Suppress("DEPRECATION") getSystemService(Vibrator::class.java)

    private inner class Bridge {
        @JavascriptInterface
        fun vibrate(patternJson: String) {
            val arr = JSONArray(patternJson)
            if (arr.length() == 0) return
            // Format web : [vibre, pause, vibre…] ; format Android : [attente, vibre, pause…]
            val timings = LongArray(arr.length() + 1)
            for (i in 0 until arr.length()) timings[i + 1] = arr.getLong(i).coerceAtLeast(0)
            if (timings.drop(1).all { it == 0L }) { vibrator().cancel(); return }
            vibrator().vibrate(VibrationEffect.createWaveform(timings, -1))
        }

        @JavascriptInterface
        fun beep(freq: Double, ms: Int, delayMs: Int, gain: Double) {
            soundHandler.postDelayed({
                raiseAlarmVolume()
                runCatching { playTone(freq, ms, gain) }
            }, delayMs.toLong().coerceAtLeast(0))
        }

        /** Volume des alarmes, ex. « 7 / 7 ». */
        @JavascriptInterface
        fun alarmVolume(): String = runCatching {
            "${audio.getStreamVolume(AudioManager.STREAM_ALARM)} / ${audio.getStreamMaxVolume(AudioManager.STREAM_ALARM)}"
        }.getOrDefault("inconnu")

        /** Faux sur les tablettes sans vibreur (Android renvoie alors un service factice). */
        @JavascriptInterface
        fun hasVibrator(): Boolean = vibrator().hasVibrator()

        @JavascriptInterface
        fun cancelVibration() = vibrator().cancel()

        @JavascriptInterface
        fun setKeepScreenOn(on: Boolean) = runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }

        @JavascriptInterface
        fun sharePdf(base64: String, fileName: String, subject: String, body: String) {
            val dir = File(cacheDir, "journaux").apply { mkdirs() }
            val file = File(dir, safeName(fileName))
            file.writeBytes(Base64.decode(base64, Base64.DEFAULT))
            val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "application/pdf"
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, subject)
                putExtra(Intent.EXTRA_TEXT, body)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread { startActivity(Intent.createChooser(send, "Envoyer le journal")) }
        }

        /**
         * Enregistre le PDF dans « Téléchargements » (Android 10+). Android 8–9 n'offre pas ce
         * dossier sans autorisation de stockage : on ouvre alors le menu Partager (Drive, Fichiers…).
         */
        @JavascriptInterface
        fun savePdf(base64: String, fileName: String): Boolean = runCatching {
            if (Build.VERSION.SDK_INT < 29) {
                sharePdf(base64, fileName, fileName, "")
                return@runCatching true
            }
            val bytes = Base64.decode(base64, Base64.DEFAULT)
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, safeName(fileName))
                put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)!!
            contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
            runOnUiThread { Toast.makeText(this@MainActivity, "PDF enregistré dans Téléchargements", Toast.LENGTH_SHORT).show() }
            true
        }.getOrDefault(false)

        private fun safeName(n: String) = n.replace(Regex("[^A-Za-z0-9._-]"), "_").ifBlank { "journal.pdf" }
    }
}
