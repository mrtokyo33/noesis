import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { About } from '@/lib/aboutMe';

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  level: number;
  /** Shop avatar frame the user wears (cosmetic). */
  frame?: string | null;
}

export interface Me extends PublicUser {
  bio: string;
  xp: number;
  streak: number;
  bestStreak: number;
  /** Recent days with a completed battery (as last reported by any device). */
  streakDays?: string[];
  /** Arena rating per game as the rankings see it (older servers omit it). */
  arena?: Record<string, { r: number; n: number }>;
  createdAt: string;
  email: string | null;
  hasPassword: boolean;
  providers: string[];
  incomingRequests: number;
  /** Optional profile answers and quiz result (older servers omit it). */
  about?: About;
}

interface AuthState {
  /** Bearer token for the Noesis API (kept in localStorage). */
  token: string | null;
  me: Me | null;
  setSession: (token: string, me: Me | null) => void;
  setMe: (me: Me) => void;
  clear: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      me: null,
      setSession: (token, me) => set({ token, me }),
      setMe: (me) => set({ me }),
      clear: () => set({ token: null, me: null }),
    }),
    {
      name: 'noesis-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ token, me }) => ({ token, me }),
    },
  ),
);
