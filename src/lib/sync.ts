import { exportPublicKey, getDeviceKey, signPayload, canonicalJson } from './crypto';
import type { CognitiveSessionRecord } from './records';

export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const cloudAvailable = (): boolean => API_URL.length > 0;

export type AuthProvider = 'apple' | 'google' | 'github' | 'passkey' | 'magic-link';

/** Starts the OAuth / passkey / magic-link flow on the sync server. */
export function startLink(provider: AuthProvider, deviceId: string): void {
  if (!cloudAvailable()) return;
  const url = new URL(`${API_URL}/api/v1/auth/${provider}`);
  url.searchParams.set('device', deviceId);
  url.searchParams.set('return', window.location.origin + '/settings');
  window.location.assign(url.toString());
}

export interface MergeResponse {
  records: CognitiveSessionRecord[];
  accepted: number;
  rejected: { sessionId: string; reason: string }[];
}

/** POST /api/v1/sync/merge — union-by-sessionId (CRDT-like grow-only set). */
export async function mergeHistory(
  deviceId: string,
  records: CognitiveSessionRecord[],
): Promise<MergeResponse> {
  const pair = await getDeviceKey();
  const body = { deviceId, publicKey: await exportPublicKey(pair), records };
  const payload = canonicalJson(body);
  const res = await fetch(`${API_URL}/api/v1/sync/merge`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Noesis-Signature': await signPayload(pair, payload),
    },
    body: payload,
  });
  if (!res.ok) throw new Error(`sync failed: ${res.status}`);
  return (await res.json()) as MergeResponse;
}
