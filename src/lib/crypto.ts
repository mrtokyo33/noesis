import { get, set } from 'idb-keyval';

const KEY_STORE = 'noesis:device-key';

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function uuid(): string {
  return crypto.randomUUID();
}

/**
 * Guest-first identity: a non-extractable ECDSA P-256 key pair generated on the
 * first visit and kept in IndexedDB. The public key identifies the device to the
 * sync server; the private key never leaves the browser.
 */
export async function getDeviceKey(): Promise<CryptoKeyPair> {
  const existing = await get<CryptoKeyPair>(KEY_STORE);
  if (existing) return existing;
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
    'verify',
  ]);
  await set(KEY_STORE, pair);
  return pair;
}

export async function exportPublicKey(pair: CryptoKeyPair): Promise<JsonWebKey> {
  return crypto.subtle.exportKey('jwk', pair.publicKey);
}

export async function signPayload(pair: CryptoKeyPair, payload: string): Promise<string> {
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    pair.privateKey,
    new TextEncoder().encode(payload),
  );
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

/** Stable JSON (sorted keys) so hashes are reproducible server-side. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}
