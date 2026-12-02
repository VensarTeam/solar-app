import AVFoundation
import CoreImage
import ExpoModulesCore
import ImageIO
import Vision

public final class BlinkCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BlinkCamera")
    Function("captureVersion") { 2 }
    Function("isAvailable") {
      AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front) != nil
    }
    Function("removeCapture") { (uri: String) in
      guard let file = URL(string: uri), file.isFileURL,
            file.deletingLastPathComponent().standardizedFileURL.path == FileManager.default.temporaryDirectory.standardizedFileURL.path,
            file.lastPathComponent.hasPrefix("solar-blink-") else { return }
      try? FileManager.default.removeItem(at: file)
    }
    View(BlinkCameraView.self) {
      Events("onCameraStatus", "onCapture", "onCameraError")
    }
  }
}

final class BlinkCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  let onCameraStatus = EventDispatcher()
  let onCapture = EventDispatcher()
  let onCameraError = EventDispatcher()

  private let captureSession = AVCaptureSession()
  private let cameraQueue = DispatchQueue(label: "in.vensar.blink-camera", qos: .userInitiated)
  private lazy var preview = AVCaptureVideoPreviewLayer(session: captureSession)
  private let faceRequest = VNDetectFaceLandmarksRequest()
  private let imageContext = CIContext()
  private var configured = false
  private let blink = BlinkSequence()
  private var ready = false
  private var captured = false
  private var lastAnalysis: CFTimeInterval = 0
  private var openLeft: CGFloat?
  private var openRight: CGFloat?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    preview.videoGravity = .resizeAspectFill
    layer.addSublayer(preview)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    preview.frame = bounds
    CATransaction.commit()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    let attached = window != nil
    cameraQueue.async { [self] in
      if attached {
        startCamera()
      } else {
        captureSession.stopRunning()
        blink.reset()
        ready = false
        openLeft = nil
        openRight = nil
      }
    }
  }

  private func fail(_ message: String) {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.window != nil else { return }
      self.onCameraError(["message": message])
    }
  }

  private func startCamera() {
    guard !captureSession.isRunning, !captured else { return }
    if !configured {
      guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front),
            let input = try? AVCaptureDeviceInput(device: camera) else {
        fail("The front camera is unavailable.")
        return
      }
      let output = AVCaptureVideoDataOutput()
      output.alwaysDiscardsLateVideoFrames = true
      output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
      captureSession.beginConfiguration()
      guard captureSession.canAddInput(input), captureSession.canAddOutput(output) else {
        captureSession.commitConfiguration()
        fail("Could not start the front camera.")
        return
      }
      captureSession.sessionPreset = .hd1280x720
      captureSession.addInput(input)
      captureSession.addOutput(output)
      output.setSampleBufferDelegate(self, queue: cameraQueue)
      if let connection = output.connection(with: .video) {
        if connection.isVideoOrientationSupported { connection.videoOrientation = .portrait }
        if connection.isVideoMirroringSupported {
          connection.automaticallyAdjustsVideoMirroring = false
          connection.isVideoMirrored = false
        }
      }
      captureSession.commitConfiguration()
      configured = true
      DispatchQueue.main.async { [weak self] in
        if let connection = self?.preview.connection, connection.isVideoOrientationSupported {
          connection.videoOrientation = .portrait
        }
      }
    }
    captureSession.startRunning()
  }

  private func eyeRatio(_ region: VNFaceLandmarkRegion2D, in face: CGRect, frameAspect: CGFloat) -> CGFloat? {
    let points = region.normalizedPoints
    guard points.count >= 5 else { return nil }
    let xs = points.map(\.x)
    let ys = points.map(\.y)
    guard let xmin = xs.min(), let xmax = xs.max(), let ymin = ys.min(), let ymax = ys.max(),
          xmax > xmin, face.width > 0 else { return nil }
    return (ymax - ymin) * face.height * frameAspect / ((xmax - xmin) * face.width)
  }

  private func faceState(_ buffer: CVPixelBuffer) -> String {
    let aspect = CGFloat(CVPixelBufferGetHeight(buffer)) / CGFloat(CVPixelBufferGetWidth(buffer))
    let handler = VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up)
    guard (try? handler.perform([faceRequest])) != nil,
          let faces = faceRequest.results, faces.count == 1,
          let face = faces.first, face.boundingBox.width >= 0.19,
          abs(face.boundingBox.midX - 0.5) < 0.25,
          abs(face.boundingBox.midY - 0.5) < 0.25,
          abs(face.yaw?.doubleValue ?? 0) < 0.23,
          abs(face.roll?.doubleValue ?? 0) < 0.22,
          let left = face.landmarks?.leftEye, let right = face.landmarks?.rightEye,
          let l = eyeRatio(left, in: face.boundingBox, frameAspect: aspect),
          let r = eyeRatio(right, in: face.boundingBox, frameAspect: aspect) else {
      openLeft = nil
      openRight = nil
      return "missing"
    }
    if l > 0.16 && r > 0.16 && openLeft == nil {
      openLeft = l
      openRight = r
    }
    guard let baseLeft = openLeft, let baseRight = openRight else { return "unknown" }
    if l < baseLeft * 0.65 && r < baseRight * 0.65 { return "closed" }
    if l > baseLeft * 0.83 && r > baseRight * 0.83 {
      openLeft = baseLeft * 0.85 + l * 0.15
      openRight = baseRight * 0.85 + r * 0.15
      return "open"
    }
    return "unknown"
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    let now = CACurrentMediaTime()
    guard !captured, now - lastAnalysis >= 0.05,
          let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    lastAnalysis = now
    let state = faceState(buffer)
    if blink.observe(state, at: now * 1000) {
      captured = true
      emitStatus("capturing")
      savePhoto(buffer)
      return
    }
    let inFrame = state != "missing"
    if inFrame != ready {
      ready = inFrame
      emitStatus(inFrame ? "ready" : "align")
    }
  }

  private func emitStatus(_ status: String) {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.window != nil else { return }
      self.onCameraStatus(["status": status])
    }
  }

  private func savePhoto(_ buffer: CVPixelBuffer) {
    do {
      let url = FileManager.default.temporaryDirectory
        .appendingPathComponent("solar-blink-\(UUID().uuidString)").appendingPathExtension("jpg")
      try imageContext.writeJPEGRepresentation(
        of: CIImage(cvPixelBuffer: buffer), to: url,
        colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
        options: [CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String): 0.9]
      )
      DispatchQueue.main.async { [weak self] in
        guard let self, self.window != nil else {
          try? FileManager.default.removeItem(at: url)
          return
        }
        self.onCapture(["uri": url.absoluteString])
      }
    } catch {
      fail("Could not save the camera photo. Try again.")
    }
  }
}

final class BlinkSequence {
  private var lastSample: Double?
  private var openedAt: Double?
  private var closedAt: Double?

  func reset() {
    lastSample = nil
    openedAt = nil
    closedAt = nil
  }

  func observe(_ state: String, at time: Double) -> Bool {
    if state == "missing" {
      reset()
      return false
    }
    if let lastSample, time - lastSample > 280 || time <= lastSample { reset() }
    lastSample = time
    if state == "open" {
      let completed = closedAt.map { time - $0 <= 650 } ?? false
      if openedAt == nil || closedAt != nil { openedAt = time }
      closedAt = nil
      return completed
    }
    if let closedAt, time - closedAt > 650 {
      openedAt = nil
      self.closedAt = nil
    }
    if state == "closed", closedAt == nil {
      if let openedAt, time - openedAt >= 100 { closedAt = time }
      else { openedAt = nil }
    }
    return false
  }
}
