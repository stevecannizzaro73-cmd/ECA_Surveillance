package ch.cannizzaro.ecasurveillance.test

import android.annotation.SuppressLint
import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.ContentValues
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import java.io.File

/**
 * APK de TEST : affiche le prototype web (web/dist/index.html, embarqué) en plein écran,
 * hors ligne. Ce n'est pas l'application native finale (phase 3, décision D-14).
 * Le prototype appelle les fonctions natives via l'objet JavaScript « ECAAndroid ».
 */
class MainActivity : Activity() {

    companion object {
        /** L'app (et donc son moteur) tourne : les notifications de secours sont inutiles. */
        @Volatile var alive = false
            private set
    }

    private lateinit var webView: WebView
    private val alarmes by lazy { Alarmes(applicationContext) }
    private val handler = Handler(Looper.getMainLooper())
    private var watching = false
    private var pageLost = false

    /**
     * App masquée ou écran verrouillé : Android ralentit les minuteries de la page.
     * Le moteur est alors appelé chaque seconde d'ici (le service garde l'appareil éveillé).
     */
    private val beat = object : Runnable {
        override fun run() {
            if (!watching || pageLost) return
            webView.evaluateJavascript("window.ecaBattement&&window.ecaBattement()", null)
            handler.postDelayed(this, 1000)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        alive = true
        Notifications.createChannels(this)
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)

        // Origine https stable : les données (localStorage) sont conservées d'un lancement à l'autre.
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        // Inspection par câble USB, dans les versions d'essai uniquement (utilisée par essai/emulateur.mjs).
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.textZoom = 100
            // Page aussi importante que l'app, même masquée : Android ne doit pas l'arrêter pour gagner de la mémoire.
            setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (request.url.host == "appassets.androidplatform.net") return false
                    // Liens externes (mailto:, etc.) : ouverts par le système, jamais dans l'app.
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                    return true
                }

                /** La page s'est arrêtée : l'app est rechargée, l'engagement enregistré est repris. */
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    pageLost = true
                    recreate()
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
        if (!pageLost) webView.saveState(outState)
    }

    override fun onStart() {
        super.onStart()
        handler.removeCallbacks(beat)
    }

    override fun onStop() {
        super.onStop()
        handler.removeCallbacks(beat)
        beat.run()
    }

    override fun onDestroy() {
        handler.removeCallbacks(beat)
        alarmes.stop()
        webView.destroy()
        if (!isChangingConfigurations) {
            alive = false
            stopService(Intent(this, SurveillanceService::class.java))
        }
        super.onDestroy()
    }

    // Les chronomètres et alarmes continuent si l'app passe en arrière-plan : on ne met
    // volontairement PAS la WebView en pause (webView.onPause / pauseTimers ne sont pas appelés).

    @Deprecated("Bouton retour")
    override fun onBackPressed() {
        // Évite de quitter la surveillance par erreur.
        Toast.makeText(this, "Pour quitter, utilisez le bouton Accueil.", Toast.LENGTH_SHORT).show()
    }

    private fun service(alarm: String) = Intent(this, SurveillanceService::class.java).putExtra("alarm", alarm)

    /** Fonctions appelées par la page (web/src/platform/android.ts), hors du fil principal. */
    private inner class Bridge {
        @JavascriptInterface
        fun setAlarm(signal: String, vibrate: Boolean, flash: Boolean, text: String) = runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            alarmes.setAlarm(signal, vibrate, flash)
            if (watching) Notifications.showOngoing(this@MainActivity, text)
        }

        @JavascriptInterface
        fun setWatching(on: Boolean) = runOnUiThread {
            if (isDestroyed || on == watching) return@runOnUiThread
            watching = on
            alarmes.setWatching(on)
            if (on) {
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                // Refusé seulement si l'app n'est pas à l'écran : la page est alors déjà active.
                runCatching { ContextCompat.startForegroundService(this@MainActivity, service("")) }
            } else {
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                stopService(service(""))
            }
        }

        @JavascriptInterface
        fun playOnce(sound: String, repeats: Int) = runOnUiThread { alarmes.playOnce(sound, repeats) }

        @JavascriptInterface
        fun buzz(times: Int) = runOnUiThread { alarmes.buzz(times) }

        @JavascriptInterface
        fun testFlash() = runOnUiThread { alarmes.testFlash() }

        @JavascriptInterface
        fun hasVibrator(): Boolean = alarmes.hasVibrator

        @JavascriptInterface
        fun hasFlash(): Boolean = alarmes.hasFlash

        @JavascriptInterface
        fun volumePercent(): Int = alarmes.volumePercent

        @JavascriptInterface
        fun headphones(): Boolean = alarmes.headphones

        @JavascriptInterface
        fun soundFailed(): Boolean = alarmes.failed

        @JavascriptInterface
        fun notificationsAllowed(): Boolean = getSystemService(NotificationManager::class.java).areNotificationsEnabled()

        @SuppressLint("HardwareIds") // jamais transmis : lie un essai confirmé à cet appareil
        @JavascriptInterface
        fun deviceId(): String = Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID) ?: ""

        @JavascriptInterface
        fun schedule(json: String) = runOnUiThread { Notifications.schedule(applicationContext, json) }

        @JavascriptInterface
        fun elapsedRealtime(): Double = SystemClock.elapsedRealtime().toDouble()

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
