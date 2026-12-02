import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://solar-energy.vensar.in/dev/v1').replace(/\/$/, '');
const SESSION_KEY = 'vensar_solar_session';
const ONBOARDING_KEY = 'vensar_solar_onboarding_seen';

export type Session = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; mobile: string; username?: string };
};

export type Verification = {
  verificationToken: string;
  requiredVerification: 'face' | 'email_otp';
  maskedEmail?: string;
  user: { id: string; mobile: string };
};

async function read(key: string) {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string | null) {
  if (Platform.OS === 'web') {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, value);
}

export async function hasSeenOnboarding() {
  return (await read(ONBOARDING_KEY)) === 'true';
}

export async function markOnboardingSeen() {
  await write(ONBOARDING_KEY, 'true');
}

export async function loadSession(): Promise<Session | null> {
  try {
    const stored = await read(SESSION_KEY);
    if (!stored) return null;
    const value = JSON.parse(stored) as Session;
    return value?.refreshToken && value?.accessToken ? value : null;
  } catch {
    return null;
  }
}

export async function saveSession(session: Session | null) {
  await write(SESSION_KEY, session ? JSON.stringify(session) : null);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly requestId?: string) {
    super(message);
  }
}

export class ApiTransportError extends Error {
  constructor(readonly reason: 'timeout' | 'connection', readonly requestId?: string) {
    super(reason === 'timeout'
      ? 'The Vensar server took too long to respond.'
      : 'Could not reach the Vensar server.');
  }
}

export async function request<T>(path: string, init: RequestInit, timeoutMs = 15000): Promise<T> {
  const traceFace = path === '/auth/face/verify';
  const headers = new Headers(init.headers);
  const reference = traceFace ? `face-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` : undefined;
  if (reference) {
    headers.set('X-Request-ID', reference);
    if (__DEV__) {
      console.info(
        `[face-verification] curl --max-time 60 --request POST '${API_BASE_URL}${path}' ` +
        `--header 'X-Request-ID: ${reference}' --header 'Authorization: Bearer <REDACTED>' ` +
        "--form 'faceImage=@/path/to/face.jpg;type=image/jpeg'",
      );
    }
  }
  const started = Date.now();
  const controller = new AbortController();
  const abort = () => controller.abort();
  const signal = init.signal;
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, signal: controller.signal });
    const bodyText = await response.text();
    let body: unknown;
    try { body = JSON.parse(bodyText); } catch { body = null; }
    if (!response.ok || !isRecord(body) || body.success !== true || (!isRecord(body.data) && !Array.isArray(body.data))) {
      const details = isRecord(body) && isRecord(body.error) ? body.error : null;
      const message = details?.message ?? (isRecord(body) ? body.message : null);
      const serverId = details?.requestId ?? response.headers.get('X-Request-ID');
      const requestId = typeof serverId === 'string' && /^[A-Za-z0-9._:-]{1,96}$/.test(serverId)
        ? serverId : reference;
      const displayMessage = typeof message === 'string' && (!traceFace || response.status < 500)
        ? message : `Request failed (${response.status}).`;
      throw new ApiError(displayMessage, response.status, requestId);
    }
    return body.data as T;
  } catch (error) {
    if (signal?.aborted) throw error;
    const failure = error instanceof ApiError ? error : new ApiTransportError(timedOut ? 'timeout' : 'connection', reference);
    if (__DEV__ && traceFace) {
      const knownReason = failure instanceof ApiError && /^(Face verification failed|No face detected in the image|Invalid (or expired )?verification token)$/.test(failure.message)
        ? `: ${failure.message}` : '';
      const result = failure instanceof ApiError ? `HTTP ${failure.status}${knownReason}` : failure.reason;
      console.info(`[face-verification] ${result} in ${Date.now() - started}ms (reference ${failure.requestId ?? 'unavailable'})`);
    }
    throw failure;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export function login(mobile: string, password: string, method: Verification['requiredVerification'] = 'face') {
  return request<Verification>('/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-login-channel': method === 'email_otp' ? 'web' : 'mobile' },
    body: JSON.stringify({ mobile, password }),
  }, method === 'email_otp' ? 30000 : undefined);
}

export function verifyEmailOtp(token: string, otp: string, signal?: AbortSignal) {
  return request<Session>('/auth/email-otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ otp }),
    signal,
  });
}

export function resendEmailOtp(token: string, signal?: AbortSignal) {
  return request<{ maskedEmail: string }>('/auth/email-otp/resend', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, signal,
  }, 30000);
}

export async function verifyFace(verificationToken: string, photo: { uri: string; mimeType?: string | null; fileName?: string | null }, signal?: AbortSignal) {
  const form = new FormData();
  form.append('faceImage', {
    uri: photo.uri,
    name: photo.fileName || 'face.jpg',
    type: photo.mimeType || 'image/jpeg',
  } as unknown as Blob);
  return request<Session>('/auth/face/verify', {
    method: 'POST', headers: { Authorization: `Bearer ${verificationToken}` }, body: form, signal,
  }, 60000);
}

export async function refreshSession(session: Session): Promise<Session> {
  const tokens = await request<Pick<Session, 'accessToken' | 'refreshToken'>>('/auth/token/refresh', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  }, 8000);
  return { ...session, ...tokens };
}

export async function logout(refreshToken: string) {
  await request('/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) });
}
