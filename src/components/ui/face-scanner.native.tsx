import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { CommonResolutions, usePhotoOutput, type CameraDevice, type PhotoFile } from 'react-native-vision-camera';
import { Camera, type Face } from 'react-native-vision-camera-face-detector';

import { ThemedText } from '@/components/themed-text';
import { Brand, Fonts, Radius, Spacing, WelcomeColors } from '@/constants/theme';
import { observeBlink, type BlinkProgress } from '@/services/face-blink';
import { removeFacePhoto } from '@/services/face-photo.native';

// The detector creates a new native output when its wrapper renders. Keep
// guide updates outside the camera so they do not reconfigure the session.
const ScannerCamera = memo(Camera);

type Instruction = 'align' | 'alone' | 'steady' | 'blink' | 'capture';
const instructions: Record<Instruction, string> = {
  align: 'Center your face inside the circle.',
  alone: 'Make sure only your face is in view.',
  steady: 'Look straight ahead and hold still.',
  blink: 'Blink once to take your selfie.',
  capture: 'Taking your selfie…',
};

export function FaceCaptureFrame({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return <View style={[styles.preview, { width, height }]}>{children}</View>;
}

export function FaceScanner({ device, size, previewHeight, preparingPhoto, onPhoto, onFailure }: {
  device: CameraDevice;
  size: number;
  previewHeight: number;
  preparingPhoto: boolean;
  onPhoto: (photo: PhotoFile) => void;
  onFailure: (message: string) => void;
}) {
  const output = usePhotoOutput({
    targetResolution: CommonResolutions.HD_4_3,
    containerFormat: 'jpeg',
    qualityPrioritization: 'speed',
  });
  const outputs = useMemo(() => [output], [output]);
  const [instruction, setInstruction] = useState<Instruction>('align');
  const blink = useRef<BlinkProgress | null>(null);
  const capturing = useRef(false);
  const mounted = useRef(false);
  const started = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timeout.current);
    };
  }, []);

  const capture = useCallback(async () => {
    capturing.current = true;
    setInstruction('capture');
    let timedOut = false;
    timeout.current = setTimeout(() => {
      timedOut = true;
      onFailure('The camera took too long to capture. Try scanning again.');
    }, 8000);
    try {
      const photo = await output.capturePhotoToFile({ flashMode: 'off' }, {});
      if (mounted.current && !timedOut) onPhoto(photo);
      else removeFacePhoto(`file://${photo.filePath}`);
    } catch {
      if (mounted.current && !timedOut) onFailure('We couldn’t take the selfie. Try scanning again.');
    } finally {
      clearTimeout(timeout.current);
    }
  }, [onFailure, onPhoto, output]);

  const onFacesDetected = useCallback((faces: Face[]) => {
    function reset(next: Instruction) {
      blink.current = null;
      setInstruction(next);
    }

    if (!mounted.current || !started.current || capturing.current) return;
    if (faces.length !== 1) {
      reset(faces.length === 0 ? 'align' : 'alone');
      return;
    }

    const face = faces[0];
    const { width, height, x, y } = face.bounds;
    const centerX = (x + width / 2) / size;
    const centerY = (y + height / 2) / previewHeight;
    const faceWidth = width / size;
    if (!Number.isFinite(centerX + centerY + faceWidth) ||
        Math.hypot(centerX - 0.5, centerY - 0.5) > 0.19 || faceWidth < 0.25 || faceWidth > 0.7) {
      reset('align');
      return;
    }
    const leftEye = face.leftEyeOpenProbability;
    const rightEye = face.rightEyeOpenProbability;
    if (Math.abs(face.yawAngle) > 18 || Math.abs(face.rollAngle) > 18 || Math.abs(face.pitchAngle) > 20 ||
        leftEye == null || rightEye == null || leftEye < 0 || rightEye < 0) {
      reset('steady');
      return;
    }

    const result = observeBlink(blink.current, {
      x: centerX, y: centerY, width: faceWidth, trackingId: face.trackingId, leftEye, rightEye,
    }, Date.now());
    blink.current = result.progress;
    if (result.capture) void capture();
    else setInstruction(result.ready ? 'blink' : 'steady');
  }, [capture, previewHeight, size]);

  const onPreviewStarted = useCallback(() => { started.current = true; }, []);
  const onPreviewStopped = useCallback(() => {
    started.current = false;
    blink.current = null;
  }, []);
  const onCameraError = useCallback(() => {
    if (mounted.current) onFailure('The camera couldn’t scan your face. Try again.');
  }, [onFailure]);

  return (
    <View style={styles.scanner}>
      <FaceCaptureFrame width={size} height={previewHeight}>
        <ScannerCamera style={StyleSheet.absoluteFill} device={device} isActive outputs={outputs}
          implementationMode="compatible" resizeMode="cover" autoMode cameraFacing="front"
          mirrorMode="on" orientationSource="interface"
          performanceMode="fast" runClassifications trackingEnabled
          onPreviewStarted={onPreviewStarted} onPreviewStopped={onPreviewStopped}
          onFacesDetected={onFacesDetected}
          onError={onCameraError} />
        <View pointerEvents="none" style={[styles.guide, {
          width: size * 0.77, height: size * 0.77,
          borderColor: instruction === 'blink' || instruction === 'capture' ? Brand.green : 'rgba(255, 255, 255, 0.88)',
        }]} />
        <View pointerEvents="none" style={styles.live}>
          <View style={styles.liveDot} />
          <ThemedText variant="caption" style={styles.liveText}>Camera on</ThemedText>
        </View>
      </FaceCaptureFrame>
      <View style={styles.prompt}>
        <ThemedText variant="bodyStrong" accessibilityLiveRegion="polite" style={styles.instruction}>
          {preparingPhoto ? 'Preparing your selfie…' : instructions[instruction]}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scanner: { alignItems: 'center', gap: Spacing.compact },
  preview: { alignItems: 'center', justifyContent: 'center', borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: WelcomeColors.ink },
  guide: { borderWidth: 2, borderRadius: Radius.pill },
  live: { position: 'absolute', top: Spacing.compact, left: Spacing.compact, backgroundColor: 'rgba(11, 27, 51, 0.82)', borderRadius: Radius.pill, flexDirection: 'row', alignItems: 'center', paddingVertical: 5, paddingHorizontal: 9, gap: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#88EAB7' },
  liveText: { color: WelcomeColors.surface, fontFamily: Fonts.semibold },
  prompt: { minHeight: 44, justifyContent: 'center', width: '100%', paddingHorizontal: Spacing.two },
  instruction: { color: WelcomeColors.ink, textAlign: 'center' },
});
