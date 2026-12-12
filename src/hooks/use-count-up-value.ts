import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useReducedMotion,
  useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const STEPS = 18;
const DURATION_MS = 550;

export function useCountUpValue(value: number | null, live: boolean) {
  const reduceMotion = useReducedMotion();
  const target = value !== null && Number.isFinite(value) ? value : null;
  const initial = live && !reduceMotion && target !== null ? 0 : target;
  const [display, setDisplay] = useState<number | null>(initial);
  const displayRef = useRef<number | null>(initial);
  const lastTarget = useRef<number | null>(null);
  const wasLive = useRef(false);
  const activeRun = useRef(0);
  const progress = useSharedValue(1);
  const from = useSharedValue(0);
  const to = useSharedValue(0);
  const run = useSharedValue(0);

  const publish = useCallback((next: number, generation: number) => {
    if (activeRun.current !== generation) return;
    displayRef.current = next;
    setDisplay(next);
  }, []);

  useAnimatedReaction(
    () => ({ step: Math.round(progress.get() * STEPS), generation: run.get() }),
    (current, previous) => {
      if (current.generation === 0 || (current.step === previous?.step && current.generation === previous.generation)) return;
      const next = from.get() + (to.get() - from.get()) * current.step / STEPS;
      scheduleOnRN(publish, next, current.generation);
    },
    [publish],
  );

  useEffect(() => {
    const generation = ++activeRun.current;
    cancelAnimation(progress);
    const alreadyShown = !wasLive.current && lastTarget.current === target && displayRef.current === target;
    lastTarget.current = target;
    if (target === null || !live || reduceMotion) {
      wasLive.current = false;
      displayRef.current = target;
      from.set(target ?? 0);
      to.set(target ?? 0);
      progress.set(1);
      run.set(generation);
    } else if (alreadyShown) {
      wasLive.current = true;
      from.set(target);
      to.set(target);
      progress.set(1);
      run.set(generation);
    } else {
      const start = wasLive.current ? displayRef.current ?? 0 : 0;
      wasLive.current = true;
      displayRef.current = start;
      from.set(start);
      to.set(target);
      progress.set(0);
      run.set(generation);
      progress.set(withTiming(1, {
        duration: DURATION_MS,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
        reduceMotion: ReduceMotion.System,
      }));
    }
    return () => {
      activeRun.current = generation + 1;
      cancelAnimation(progress);
    };
  }, [target, live, reduceMotion, progress, from, to, run]);

  return display;
}
