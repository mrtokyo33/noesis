import { useAuth } from '@/store/useAuth';

export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const cloudAvailable = (): boolean => API_URL.length > 0;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

interface Options {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  /** Pre-serialised body (signed payloads must be sent byte-for-byte). */
  raw?: string;
}

/** JSON call to the Noesis API with the session token attached. */
export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  if (!cloudAvailable()) throw new ApiError(0, 'offline');
  const token = useAuth.getState().token;
  const body = opts.raw ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? (body ? 'POST' : 'GET'),
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...opts.headers,
      },
      body,
    });
  } catch {
    throw new ApiError(0, 'network');
  }
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) {
    // An expired or revoked session: drop it so the UI falls back to signed-out.
    if (res.status === 401 && token && data?.error === 'unauthorized') useAuth.getState().clear();
    throw new ApiError(res.status, data?.error ?? 'generic');
  }
  return data as T;
}

/** Avatar URLs from the API are relative to it; provider pictures are absolute. */
export function avatarSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith('/') ? `${API_URL}${url}` : url;
}
