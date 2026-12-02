import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { NativeSyntheticEvent, ViewProps } from 'react-native';

export type CameraStatus = 'align' | 'ready' | 'capturing';

type CameraProps = ViewProps & {
  onCameraStatus: (event: NativeSyntheticEvent<{ status: CameraStatus }>) => void;
  onCapture: (event: NativeSyntheticEvent<{ uri: string }>) => void;
  onCameraError: (event: NativeSyntheticEvent<{ message: string }>) => void;
};

const module = requireOptionalNativeModule<{
  captureVersion?(): number;
  isAvailable(): boolean;
  removeCapture(uri: string): void;
}>('BlinkCamera');

const supportsAutomaticCapture = module?.captureVersion?.() === 2;
export const BlinkCamera = supportsAutomaticCapture ? requireNativeView<CameraProps>('BlinkCamera') : null;

export function blinkCameraAvailable() {
  return supportsAutomaticCapture && (module?.isAvailable() ?? false);
}

export function removeBlinkPhoto(uri: string) {
  module?.removeCapture(uri);
}
