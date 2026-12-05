import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

export function useMonitoringData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  focused: boolean,
  interval?: number,
) {
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const request = useRef<{ controller: AbortController; done: Promise<void> } | null>(null);
  const hasLoaded = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const refresh = useCallback(() => {
    if (!focused || !active) return Promise.resolve();
    if (request.current) return request.current.done;
    const controller = new AbortController();
    const done = Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      if (!hasLoaded.current) setLoading(true);
      try {
        const result = await load(controller.signal);
        if (!controller.signal.aborted) {
          hasLoaded.current = true;
          setData(result);
          setError(undefined);
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Could not load this data.');
        }
      } finally {
        if (request.current?.controller === controller) {
          request.current = null;
          setLoading(false);
        }
      }
    });
    request.current = { controller, done };
    return done;
  }, [active, focused, load]);

  useEffect(() => {
    if (!focused || !active) return;
    const initial = setTimeout(() => { void refresh(); }, 0);
    const timer = interval ? setInterval(() => { void refresh(); }, interval) : undefined;
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      request.current?.controller.abort();
      request.current = null;
    };
  }, [active, focused, interval, refresh]);

  const updateData = useCallback((update: (current: T | undefined) => T | undefined) => {
    request.current?.controller.abort();
    request.current = null;
    setData(update);
  }, []);

  return { data, error, loading, refresh, updateData };
}
