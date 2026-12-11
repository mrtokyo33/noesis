import { describe, expect, it, vi } from 'vitest';

/**
 * Two devices (phone and PC) on one account, each with its own IndexedDB and app modules,
 * against an in-memory server that follows the same rules as server/src/state.ts.
 */
const h = vi.hoisted(() => ({
  device: 'phone',
  dbs: new Map<string, Map<string, unknown>>(),
  user: 'user-1',
  accounts: new Map<string, { rev: number; state: unknown; puts: number }>(),
  get server() {
    if (!this.accounts.has(this.user))
      this.accounts.set(this.user, { rev: 0, state: null, puts: 0 });
    return this.accounts.get(this.user) as { rev: number; state: unknown; puts: number };
  },
}));

vi.mock('idb-keyval', () => {
  const db = () => {
    if (!h.dbs.has(h.device)) h.dbs.set(h.device, new Map());
    return h.dbs.get(h.device) as Map<string, unknown>;
  };
  return {
    get: async (k: string) => db().get(k),
    set: async (k: string, v: unknown) => void db().set(k, v),
    del: async (k: string) => void db().delete(k),
  };
});

vi.mock('@/lib/api', () => ({
  API_URL: 'http://test',
  cloudAvailable: () => true,
  ApiError: class extends Error {},
  avatarSrc: () => null,
  api: async (path: string, opts: { method?: string; body?: unknown } = {}) => {
    const s = h.server;
    const user = h.user;
    if (path.startsWith('/api/v1/sync/state')) {
      if (opts.method === 'PUT') {
        const body = opts.body as { baseRev: number; state: unknown; user?: string };
        const { baseRev, state } = body;
        if ((body.user && body.user !== user) || baseRev !== s.rev)
          return { user, rev: s.rev, ok: false, state: s.state };
        s.rev++;
        s.puts++;
        s.state = JSON.parse(JSON.stringify(state)); // what jsonb gives back
        return { user, rev: s.rev, ok: true };
      }
      const known = new URL(path, 'http://x').searchParams.get('rev');
      if (!s.state) return { user, rev: 0, state: null };
      if (known !== null && Number(known) === s.rev) return { user, rev: s.rev, unchanged: true };
      return { user, rev: s.rev, state: s.state };
    }
    if (path === '/api/v1/sync/merge') return { records: [], accepted: 0, rejected: [] };
    throw new Error(`unexpected ${path}`);
  },
}));

type Store = typeof import('@/store/useNoesis').useNoesis;
interface Device {
  name: string;
  store: Store;
  sync: () => Promise<void>;
}

async function boot(name: string): Promise<Device> {
  h.device = name;
  vi.resetModules();
  const { useNoesis } = await import('@/store/useNoesis');
  const { useAuth } = await import('@/store/useAuth');
  const sync = await import('@/lib/sync');
  await useNoesis.persist.rehydrate();
  useAuth.setState({ token: 'token' });
  return {
    name,
    store: useNoesis,
    sync: async () => {
      h.device = name;
      await sync.syncNow();
    },
  };
}

const view = (d: Device) => {
  const s = d.store.getState();
  return { xp: s.xp, ps: s.ps, owned: s.cosmetics.owned };
};

describe('automatic account sync between two devices', () => {
  it('keeps phone and PC on the same progress, merging concurrent changes', async () => {
    const phone = await boot('phone');
    phone.store.setState({ xp: 100, ps: 5 });
    await phone.sync();
    expect(h.server.rev).toBe(1);

    // The PC had played a little as a guest before signing in: nothing is counted twice.
    const pc = await boot('pc');
    pc.store.setState({ xp: 30, ps: 2 });
    await pc.sync();
    expect(view(pc)).toMatchObject({ xp: 100, ps: 5 });

    // PC plays and buys; the phone picks it up on its next pass.
    pc.store.setState((s) => ({
      xp: s.xp + 20,
      ps: s.ps - 3,
      cosmetics: { ...s.cosmetics, owned: ['frame:a'] },
    }));
    await pc.sync();
    await phone.sync();
    expect(view(phone)).toEqual({ xp: 120, ps: 2, owned: ['frame:a'] });

    // Both change before syncing: phone earns XP, PC spends a point. Nothing is lost.
    phone.store.setState((s) => ({ xp: s.xp + 10 }));
    pc.store.setState((s) => ({ ps: s.ps - 1 }));
    await phone.sync();
    await pc.sync(); // conflict → merge → push
    await phone.sync();
    expect(view(pc)).toMatchObject({ xp: 130, ps: 1 });
    expect(view(phone)).toMatchObject({ xp: 130, ps: 1 });

    // A pass with nothing new on either side writes nothing.
    const puts = h.server.puts;
    await phone.sync();
    await pc.sync();
    expect(h.server.puts).toBe(puts);
  });

  it('never writes a stale base from one account into another', async () => {
    h.user = 'user-a';
    const phone = await boot('phone-2');
    phone.store.setState({ xp: 50, ps: 4 });
    await phone.sync();
    const a = h.server;
    expect(a.rev).toBe(1);

    // Another account already has progress; the phone switches to it with a pending change.
    h.user = 'user-b';
    h.server.rev = 3;
    h.server.state = { xp: 500, ps: 9 };
    phone.store.setState((s) => ({ xp: s.xp + 5 }));
    await phone.sync();

    // Account B's own progress shows (nothing of A's is written into it), A is untouched.
    expect(view(phone)).toMatchObject({ xp: 500, ps: 9 });
    expect(h.server.rev).toBe(3);
    expect(a).toMatchObject({ rev: 1, puts: 1 });
  });

  it('keeps the account progress in the account and the guest progress on the device', async () => {
    h.user = 'user-c';
    h.server.rev = 2;
    h.server.state = { xp: 800, ps: 12 };

    h.device = 'tablet';
    vi.resetModules();
    const { useNoesis: store } = await import('@/store/useNoesis');
    const { useAuth } = await import('@/store/useAuth');
    const sync = await import('@/lib/sync');
    await store.persist.rehydrate();
    useAuth.setState({ token: null, me: null });
    const stop = sync.watchAccount();
    const tablet = { name: 'tablet', store, sync: () => sync.syncNow() };

    // Plays as a guest, then signs in: the account's progress shows, the guest's is kept aside.
    await vi.waitFor(async () => expect(await getOwner()).toBe('guest'));
    store.setState({ xp: 40, ps: 3 });
    useAuth.setState({ token: 'token' });
    await tablet.sync();
    expect(view(tablet)).toMatchObject({ xp: 800, ps: 12 });
    expect(h.server.state).toMatchObject({ xp: 800, ps: 12 });

    store.setState((s) => ({ xp: s.xp + 10 }));
    await tablet.sync();
    expect(h.server.state).toMatchObject({ xp: 810 });

    // Signing out brings the guest progress back; signing in again, the account's.
    useAuth.setState({ token: null });
    await vi.waitFor(() => expect(view(tablet)).toMatchObject({ xp: 40, ps: 3 }));
    useAuth.setState({ token: 'token' });
    await tablet.sync();
    expect(view(tablet)).toMatchObject({ xp: 810, ps: 12 });

    // XP and streak the server kept for the profile (from before automatic sync) come back
    // once, only ever up.
    const me = { id: 'user-c', xp: 5000, streak: 0, bestStreak: 9 } as never;
    useAuth.setState({ me });
    await tablet.sync();
    await tablet.sync();
    expect(store.getState().xp).toBe(5000);
    expect(store.getState().streak.best).toBe(9);
    expect(h.server.state).toMatchObject({ xp: 5000 });
    useAuth.setState({ me: { ...(me as object), xp: 9000 } as never });
    await tablet.sync();
    expect(store.getState().xp).toBe(5000);
    stop();
  });
});

async function getOwner(): Promise<unknown> {
  const { get } = await import('idb-keyval');
  return get('noesis-owner');
}
