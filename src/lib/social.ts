import { API_URL, ApiError, api } from './api';
import type { TFn } from './i18n';
import { useAuth, type Me, type PublicUser } from '@/store/useAuth';
import type { About } from './aboutMe';

export type Relation = 'self' | 'none' | 'friends' | 'outgoing' | 'incoming';
export type OAuthProvider = 'google' | 'github';

export interface ArenaSummary {
  r: number;
  n: number;
}

export interface Profile {
  user: PublicUser & {
    bio: string;
    xp: number;
    streak: number;
    bestStreak: number;
    createdAt: string;
    banner?: string | null;
    arena?: Partial<Record<string, ArenaSummary>>;
    streakDays?: string[];
    shieldDays?: string[];
    about?: About;
  };
  relation: Relation;
  friendsCount: number;
  sessions: number;
  games: { gameId: string; n: number; best: number; avg: number }[];
  history: { date: string; index: number }[];
}

export interface FriendLists {
  friends: (PublicUser & { since: string })[];
  incoming: (PublicUser & { since: string })[];
  outgoing: (PublicUser & { since: string })[];
}

export type Board = 'daily' | 'xp' | 'streak' | 'arena';
export interface Leaderboard {
  board: Board;
  date: string;
  game?: string;
  entries: { rank: number; score: number; user: PublicUser; me: boolean }[];
}

// ── Auth ───────────────────────────────────────────────────────────────
interface SessionResponse {
  token: string;
  user: Me;
}

export async function signup(input: {
  email: string;
  username: string;
  password: string;
  displayName: string;
}): Promise<Me> {
  const r = await api<SessionResponse>('/api/v1/auth/signup', { body: input });
  useAuth.getState().setSession(r.token, r.user);
  return r.user;
}

export async function login(identifier: string, password: string): Promise<Me> {
  const r = await api<SessionResponse>('/api/v1/auth/login', { body: { identifier, password } });
  useAuth.getState().setSession(r.token, r.user);
  return r.user;
}

export async function logout(): Promise<void> {
  await api('/api/v1/auth/logout', { method: 'POST' }).catch(() => undefined);
  useAuth.getState().clear();
}

export async function refreshMe(): Promise<Me | null> {
  if (!useAuth.getState().token) return null;
  const me = await api<Me>('/api/v1/me');
  useAuth.getState().setMe(me);
  return me;
}

export const getProviders = () =>
  api<{ accounts: boolean; google: boolean; github: boolean }>('/api/v1/auth/providers');

export const checkUsername = (u: string) =>
  api<{ available: boolean; reason?: string }>(
    `/api/v1/auth/check-username?u=${encodeURIComponent(u)}`,
  );

/** Leaves the app for the provider; it comes back to /auth/callback#token=… */
export function startOAuth(provider: OAuthProvider, after?: string): void {
  if (after) sessionStorage.setItem('noesis:after-login', after);
  const ret = `${window.location.origin}/auth/callback`;
  window.location.assign(
    `${API_URL}/api/v1/auth/oauth/${provider}/start?return=${encodeURIComponent(ret)}`,
  );
}

/** Links Google/GitHub to the signed-in account; comes back to /auth/callback#linked=… */
export async function linkOAuth(provider: OAuthProvider): Promise<void> {
  const r = await api<{ url: string }>(`/api/v1/auth/oauth/${provider}/link`, {
    body: { return: `${window.location.origin}/auth/callback` },
  });
  window.location.assign(r.url);
}

export const unlinkOAuth = (provider: OAuthProvider) =>
  saveMe(api<Me>(`/api/v1/auth/identities/${provider}`, { method: 'DELETE' }));

export const setPassword = (password: string, current?: string) =>
  saveMe(api<Me>('/api/v1/auth/password', { method: 'PUT', body: { password, current } }));

// ── Profile ────────────────────────────────────────────────────────────
async function saveMe(p: Promise<Me>): Promise<Me> {
  const me = await p;
  useAuth.getState().setMe(me);
  return me;
}

export const updateMe = (patch: {
  username?: string;
  displayName?: string;
  bio?: string;
  about?: Partial<About>;
}) => saveMe(api<Me>('/api/v1/me', { method: 'PATCH', body: patch }));
export const uploadAvatar = (image: string) =>
  saveMe(api<Me>('/api/v1/me/avatar', { method: 'PUT', body: { image } }));
export const removeAvatar = () => saveMe(api<Me>('/api/v1/me/avatar', { method: 'DELETE' }));

export async function deleteAccount(): Promise<void> {
  await api('/api/v1/me', { method: 'DELETE' });
  useAuth.getState().clear();
}

export const getProfile = (username: string) =>
  api<Profile>(`/api/v1/users/${encodeURIComponent(username)}`);
export const searchUsers = (q: string) =>
  api<{ users: (PublicUser & { relation: Relation })[] }>(
    `/api/v1/users?q=${encodeURIComponent(q)}`,
  );

// ── Friends & rankings ─────────────────────────────────────────────────
export const getFriends = () => api<FriendLists>('/api/v1/friends');
export const addFriend = (id: string) =>
  api<{ relation: Relation }>(`/api/v1/friends/${id}`, { method: 'POST' });
export const removeFriend = (id: string) =>
  api<{ relation: Relation }>(`/api/v1/friends/${id}`, { method: 'DELETE' });

export const getLeaderboard = (board: Board, scope: 'global' | 'friends', game?: string) =>
  api<Leaderboard>(
    `/api/v1/leaderboard?board=${board}&scope=${scope}${game ? `&game=${encodeURIComponent(game)}` : ''}`,
  );

/** Human message for an API failure, in the current language. */
export function errText(t: TFn, e: unknown): string {
  const key = `err.${e instanceof ApiError ? e.code : 'generic'}`;
  const msg = t(key);
  return msg === key ? t('err.generic') : msg;
}
