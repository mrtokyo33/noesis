import type { Pool } from 'pg';

export interface SessionRecord {
  sessionId: string;
  seedDate: string;
  gameId: string;
  rawMetrics: {
    reactionTimesMs: number[];
    accuracyRatio: number;
    actionSequence: string[];
    falseAlarms: number;
  };
  psychometrics: { thetaEstimated: number; standardError: number; tScore: number; zScore: number };
  clientTimestamp: number;
  signature: string;
}

export interface Store {
  /** Grow-only set union keyed by sessionId (CRDT G-Set): never overwrites. */
  merge(owner: string, records: SessionRecord[]): Promise<SessionRecord[]>;
  /** Moves every record of `from` (a device) to `to` (an account) once the device signs in. */
  claim(from: string, to: string): Promise<void>;
  norms(): Promise<Record<string, { n: number; meanT: number; sdT: number }>>;
}

export class MemoryStore implements Store {
  private byOwner = new Map<string, Map<string, SessionRecord>>();

  async merge(owner: string, records: SessionRecord[]) {
    const m = this.byOwner.get(owner) ?? new Map<string, SessionRecord>();
    for (const r of records) if (!m.has(r.sessionId)) m.set(r.sessionId, r);
    this.byOwner.set(owner, m);
    return [...m.values()].sort((a, b) => a.clientTimestamp - b.clientTimestamp);
  }

  async claim(from: string, to: string) {
    const src = this.byOwner.get(from);
    if (!src) return;
    const dst = this.byOwner.get(to) ?? new Map<string, SessionRecord>();
    for (const [id, r] of src) if (!dst.has(id)) dst.set(id, r);
    this.byOwner.set(to, dst);
    this.byOwner.delete(from);
  }

  async norms() {
    const acc = new Map<string, number[]>();
    for (const m of this.byOwner.values())
      for (const r of m.values())
        acc.set(r.gameId, [...(acc.get(r.gameId) ?? []), r.psychometrics.tScore]);
    return Object.fromEntries(
      [...acc].map(([g, ts]) => {
        const mean = ts.reduce((a, b) => a + b, 0) / ts.length;
        const sd = Math.sqrt(
          ts.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, ts.length - 1),
        );
        return [g, { n: ts.length, meanT: mean, sdT: sd }];
      }),
    );
  }
}

/** PostgreSQL store (see schema.sql). Used only when DATABASE_URL is set. */
export function createPgStore(pool: Pool): Store {
  return {
    async claim(from, to) {
      await pool.query('UPDATE session_records SET owner_id = $2 WHERE owner_id = $1', [from, to]);
    },
    async merge(owner, records) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const r of records) {
          await client.query(
            `INSERT INTO session_records (session_id, owner_id, seed_date, game_id, raw_metrics, psychometrics, client_ts, signature)
             VALUES ($1,$2,$3,$4,$5,$6,to_timestamp($7/1000.0),$8) ON CONFLICT (session_id) DO NOTHING`,
            [
              r.sessionId,
              owner,
              r.seedDate,
              r.gameId,
              r.rawMetrics,
              r.psychometrics,
              r.clientTimestamp,
              r.signature,
            ],
          );
        }
        await client.query('COMMIT');
        const { rows } = await client.query(
          // Newest 2000 records only: history never grows the response without bound.
          `SELECT * FROM (
             SELECT session_id, seed_date, game_id, raw_metrics, psychometrics,
                    extract(epoch from client_ts)*1000 AS ts, signature, client_ts
             FROM session_records WHERE owner_id = $1 ORDER BY client_ts DESC LIMIT 2000
           ) recent ORDER BY client_ts`,
          [owner],
        );
        return rows.map((x) => ({
          sessionId: x.session_id,
          seedDate: String(x.seed_date).slice(0, 10),
          gameId: x.game_id,
          rawMetrics: x.raw_metrics,
          psychometrics: x.psychometrics,
          clientTimestamp: Number(x.ts),
          signature: x.signature,
        }));
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    },
    async norms() {
      const { rows } = await pool.query(
        `SELECT game_id, count(*)::int AS n, avg((psychometrics->>'tScore')::float) AS mean_t,
                coalesce(stddev_samp((psychometrics->>'tScore')::float), 0) AS sd_t
         FROM session_records GROUP BY game_id`,
      );
      return Object.fromEntries(
        rows.map((r) => [r.game_id, { n: r.n, meanT: Number(r.mean_t), sdT: Number(r.sd_t) }]),
      );
    },
  };
}
