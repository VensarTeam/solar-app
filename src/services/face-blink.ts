type FaceSample = {
  x: number;
  y: number;
  width: number;
  trackingId?: number;
  leftEye: number;
  rightEye: number;
};

export type BlinkProgress = {
  anchor: FaceSample;
  lastSeen: number;
  openSince: number | null;
  closedSince: number | null;
};

export function observeBlink(previous: BlinkProgress | null, face: FaceSample, now: number) {
  const stable = previous && now - previous.lastSeen <= 350 &&
    previous.anchor.trackingId === face.trackingId &&
    Math.hypot(previous.anchor.x - face.x, previous.anchor.y - face.y) < 0.085 &&
    Math.abs(previous.anchor.width - face.width) < 0.085;
  const progress: BlinkProgress = stable
    ? { ...previous, lastSeen: now }
    : { anchor: face, lastSeen: now, openSince: null, closedSince: null };

  const eyesOpen = face.leftEye >= 0.65 && face.rightEye >= 0.65;
  const eyesClosed = face.leftEye <= 0.35 && face.rightEye <= 0.35;

  if (progress.closedSince !== null) {
    const elapsed = now - progress.closedSince;
    if (elapsed > 950) {
      progress.closedSince = null;
      progress.openSince = eyesOpen ? now : null;
    } else {
      return { progress, ready: true, capture: eyesOpen && elapsed >= 40 };
    }
  }

  const ready = progress.openSince !== null && now - progress.openSince >= 400;
  if (eyesOpen) {
    progress.openSince ??= now;
  } else if (eyesClosed && ready) {
    progress.closedSince = now;
  } else if (!ready) {
    progress.openSince = null;
  }
  return { progress, ready, capture: false };
}
