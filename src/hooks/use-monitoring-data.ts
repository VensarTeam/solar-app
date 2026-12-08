import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { monitoringErrorMessage } from '@/services/monitoring';

type Loader<T> = (signal: AbortSignal) => Promise<T>;

type Resource<T> = {
  load: Loader<T>;
  data?: T;
  error?: string;
  fetching: boolean;
};

const MAX_RETRY_DELAY = 120_000;

export function useMonitoringData<T>(
  load: Loader<T>,
  focused: boolean,
  interval?: number,
) {
  const [active, setActive] = useState(() => AppState.currentState === null || AppState.currentState === 'active');
  const [resource, setResource] = useState<Resource<T>>({ load, fetching: false });
  const request = useRef<{ controller: AbortController; done: Promise<void> } | null>(null);
  const failures = useRef(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const refresh = useCallback(() => {
    if (!focused || !active) return Promise.resolve();
    if (request.current) return request.current.done;
    const controller = new AbortController();
    setResource((current) => current.load === load
      ? { ...current, fetching: true } : { load, fetching: true });

    const done = Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      try {
        const data = await load(controller.signal);
        if (!controller.signal.aborted) {
          failures.current = 0;
          setResource({ load, data, fetching: false });
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          failures.current += 1;
          setResource((current) => ({
            load,
            data: current.load === load ? current.data : undefined,
            error: monitoringErrorMessage(cause),
            fetching: false,
          }));
        }
      } finally {
        if (request.current?.controller === controller) request.current = null;
      }
    });
    request.current = { controller, done };
    return done;
  }, [active, focused, load]);

  useEffect(() => {
    failures.current = 0;
  }, [load]);

  useEffect(() => {
    if (!focused || !active) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      await refresh();
      if (!disposed && interval) {
        const delay = Math.max(interval, Math.min(MAX_RETRY_DELAY, interval * 2 ** Math.min(failures.current, 3)));
        timer = setTimeout(() => { void poll(); }, delay);
      }
    }
    timer = setTimeout(() => { void poll(); }, 0);
    return () => {
      disposed = true;
      clearTimeout(timer);
      request.current?.controller.abort();
      request.current = null;
      setResource((current) => current.load === load && current.fetching
        ? { ...current, fetching: false } : current);
    };
  }, [active, focused, interval, load, refresh]);

  const updateData = useCallback((update: (current: T | undefined) => T | undefined) => {
    request.current?.controller.abort();
    request.current = null;
    setResource((current) => ({
      load, data: update(current.load === load ? current.data : undefined), fetching: false,
    }));
  }, [load]);

  const current = resource.load === load ? resource : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: current?.data === undefined && !current?.error,
    fetching: current?.fetching ?? false,
    refresh,
    updateData,
  };
}
