package expo.modules.blinkcamera

import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.SystemClock
import android.view.ViewGroup
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.io.File
import java.util.UUID

class BlinkCameraModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BlinkCamera")
    Function("captureVersion") { 2 }
    Function("isAvailable") {
      appContext.reactContext?.packageManager?.hasSystemFeature(PackageManager.FEATURE_CAMERA_FRONT) == true
    }
    Function("removeCapture") { uri: String ->
      val cache = appContext.reactContext?.cacheDir
      val file = Uri.parse(uri).path?.let { File(it) }
      if (cache != null && file != null && file.parentFile == cache && file.name.startsWith("solar-blink-")) {
        file.delete()
      }
    }
    View(BlinkCameraView::class) {
      Events("onCameraStatus", "onCapture", "onCameraError")
      OnViewDestroys { view: BlinkCameraView -> view.dispose() }
    }
  }
}

class BlinkCameraView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true

  private val onCameraStatus by EventDispatcher()
  private val onCapture by EventDispatcher()
  private val onCameraError by EventDispatcher()
  private val executor = ContextCompat.getMainExecutor(context)
  private val previewView = PreviewView(context).apply {
    scaleType = PreviewView.ScaleType.FILL_CENTER
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
  }
  private val detector = FaceDetection.getClient(
    FaceDetectorOptions.Builder()
      .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
      .setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_ALL)
      .setMinFaceSize(0.15f)
      .build()
  )
  private var provider: ProcessCameraProvider? = null
  private var preview: Preview? = null
  private var analysis: ImageAnalysis? = null
  private var photo: ImageCapture? = null
  private val blink = BlinkSequence()
  private var ready = false
  private var captured = false
  private var disposed = false
  private var generation = 0
  private var lastAnalysis = 0L

  init {
    addView(previewView, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    val owner = appContext.currentActivity as? LifecycleOwner
    if (owner == null) {
      fail("Could not open the camera in this window.")
      return
    }
    val version = ++generation
    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      if (disposed || !isAttachedToWindow || version != generation) return@addListener
      try {
        val rotation = display?.rotation ?: android.view.Surface.ROTATION_0
        val cameraProvider = future.get()
        provider = cameraProvider
        val livePreview = Preview.Builder().setTargetRotation(rotation).build()
        val frames = ImageAnalysis.Builder()
          .setTargetRotation(rotation)
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .build()
        val still = ImageCapture.Builder().setTargetRotation(rotation)
          .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build()
        preview = livePreview
        analysis = frames
        photo = still
        frames.setAnalyzer(executor) { frame -> readEyes(frame, version) }
        livePreview.setSurfaceProvider(previewView.surfaceProvider)
        cameraProvider.bindToLifecycle(owner, CameraSelector.DEFAULT_FRONT_CAMERA, livePreview, frames, still)
      } catch (error: Exception) {
        fail("Could not start the front camera.")
      }
    }, executor)
  }

  override fun onDetachedFromWindow() {
    generation++
    stopCamera()
    super.onDetachedFromWindow()
  }

  fun dispose() {
    disposed = true
    generation++
    stopCamera()
    detector.close()
  }

  private fun stopCamera() {
    analysis?.clearAnalyzer()
    provider?.unbind(*listOfNotNull(preview, analysis, photo).toTypedArray())
    preview = null
    analysis = null
    photo = null
    blink.reset()
    ready = false
  }

  @androidx.annotation.OptIn(markerClass = [ExperimentalGetImage::class])
  private fun readEyes(frame: ImageProxy, version: Int) {
    val now = SystemClock.elapsedRealtime()
    val image = frame.image
    if (image == null || now - lastAnalysis < 50 || captured || disposed) {
      frame.close()
      return
    }
    lastAnalysis = now
    val rotation = frame.imageInfo.rotationDegrees
    val width = if (rotation % 180 == 0) frame.width else frame.height
    val height = if (rotation % 180 == 0) frame.height else frame.width
    val input = InputImage.fromMediaImage(image, rotation)
    detector.process(input).addOnCompleteListener(executor) { result ->
      frame.close()
      if (version != generation || !isAttachedToWindow || disposed) return@addOnCompleteListener
      val face = if (result.isSuccessful) result.result.singleOrNull() else null
      val state = when {
        face == null -> "missing"
        face.boundingBox.width() < width * 0.19f -> "missing"
        kotlin.math.abs(face.boundingBox.exactCenterX() / width - 0.5f) >= 0.25f -> "missing"
        kotlin.math.abs(face.boundingBox.exactCenterY() / height - 0.5f) >= 0.25f -> "missing"
        kotlin.math.abs(face.headEulerAngleY) >= 13 || kotlin.math.abs(face.headEulerAngleZ) >= 13 -> "missing"
        else -> {
          val left = face.leftEyeOpenProbability
          val right = face.rightEyeOpenProbability
          when {
            left == null || right == null -> "unknown"
            left < 0.35f && right < 0.35f -> "closed"
            left > 0.70f && right > 0.70f -> "open"
            else -> "unknown"
          }
        }
      }
      if (blink.observe(state, now)) {
        onCameraStatus(mapOf("status" to "capturing"))
        takePhoto(version)
        return@addOnCompleteListener
      }
      val inFrame = state != "missing"
      if (ready != inFrame) {
        ready = inFrame
        onCameraStatus(mapOf("status" to if (inFrame) "ready" else "align"))
      }
    }
  }

  private fun takePhoto(version: Int) {
    val capture = photo
    if (capture == null) {
      fail("The camera stopped before it could take a photo.")
      return
    }
    captured = true
    val file = File(context.cacheDir, "solar-blink-${UUID.randomUUID()}.jpg")
    capture.takePicture(
      ImageCapture.OutputFileOptions.Builder(file).build(), executor,
      object : ImageCapture.OnImageSavedCallback {
        override fun onImageSaved(output: ImageCapture.OutputFileResults) {
          if (version != generation || !isAttachedToWindow) {
            file.delete()
            return
          }
          onCapture(mapOf("uri" to Uri.fromFile(file).toString()))
        }
        override fun onError(exception: ImageCaptureException) {
          file.delete()
          if (version == generation) fail("Could not save the camera photo. Try again.")
        }
      }
    )
  }

  private fun fail(message: String) {
    if (!disposed && isAttachedToWindow) onCameraError(mapOf("message" to message))
  }
}

internal class BlinkSequence {
  private var lastSample: Long? = null
  private var openedAt: Long? = null
  private var closedAt: Long? = null

  fun reset() {
    lastSample = null
    openedAt = null
    closedAt = null
  }

  fun observe(state: String, time: Long): Boolean {
    if (state == "missing") {
      reset()
      return false
    }
    if (lastSample?.let { time - it > 280 || time <= it } == true) reset()
    lastSample = time
    if (state == "open") {
      val completed = closedAt?.let { time - it <= 650 } ?: false
      if (openedAt == null || closedAt != null) openedAt = time
      closedAt = null
      return completed
    }
    if (closedAt?.let { time - it > 650 } == true) {
      openedAt = null
      closedAt = null
    }
    if (state == "closed" && closedAt == null) {
      if (openedAt?.let { time - it >= 100 } == true) closedAt = time
      else openedAt = null
    }
    return false
  }
}
