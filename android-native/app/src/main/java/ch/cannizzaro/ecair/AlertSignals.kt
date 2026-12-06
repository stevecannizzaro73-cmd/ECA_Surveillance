package ch.cannizzaro.ecair

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import kotlinx.coroutines.delay

internal class AlertSignals(private val context: Context) {
    @Suppress("DEPRECATION")
    private fun vibrator(): Vibrator? = if (Build.VERSION.SDK_INT >= 31) {
        context.getSystemService(VibratorManager::class.java)?.defaultVibrator
    } else context.getSystemService(Vibrator::class.java)

    private val camera = context.getSystemService(CameraManager::class.java)
    val torchId: String?
        get() {
            val manager = camera ?: return null
            return runCatching {
                manager.cameraIdList.firstOrNull { id ->
                    val properties = manager.getCameraCharacteristics(id)
                    properties[CameraCharacteristics.FLASH_INFO_AVAILABLE] == true &&
                        properties[CameraCharacteristics.LENS_FACING] == CameraCharacteristics.LENS_FACING_BACK
                }
            }.getOrNull()
        }

    suspend fun play(type: AlertType, sound: Boolean, vibration: Boolean, flash: Boolean) {
        val audio = context.getSystemService(AudioManager::class.java)
        val audible = sound && audio?.ringerMode == AudioManager.RINGER_MODE_NORMAL
        val tone = if (audible) runCatching { ToneGenerator(AudioManager.STREAM_NOTIFICATION, 75) }.getOrNull() else null
        val device = if (vibration) vibrator()?.takeIf { it.hasVibrator() } else null
        val torch = if (flash) torchId else null
        var torchOn = false
        try {
            repeat(5) {
                tone?.startTone(
                    if (type == AlertType.CRITICAL) ToneGenerator.TONE_PROP_NACK else ToneGenerator.TONE_PROP_BEEP2,
                    350
                )
                device?.vibrate(VibrationEffect.createOneShot(350, VibrationEffect.DEFAULT_AMPLITUDE))
                if (torch != null && !torchOn) {
                    torchOn = runCatching { camera?.setTorchMode(torch, true) }.isSuccess
                }
                delay(350)
                if (torch != null && torchOn) {
                    torchOn = runCatching { camera?.setTorchMode(torch, false) }.isFailure
                }
                delay(850)
            }
        } finally {
            if (torch != null && torchOn) runCatching { camera?.setTorchMode(torch, false) }
            tone?.release()
            device?.cancel()
        }
    }
}
