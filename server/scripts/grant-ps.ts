/**
 * One-off support tool: gives Synapse points back to an account (for example progress lost
 * with a broken phone before automatic sync existed). Every signed-in device picks the
 * change up on its next sync.
 *
 *   node scripts/grant-ps.ts <username> <points>
 *
 * Run it where DATABASE_URL is set (the API's Shell on Render). The person must have opened
 * the app signed in at least once with automatic sync, so the account has a saved state.
 */
import pg from 'pg';

const [username, amountArg] = process.argv.slice(2);
const amount = Number(amountArg);
if (!username || !Number.isInteger(amount) || amount <= 0 || amount > 1000) {
  console.error('Usage: node scripts/grant-ps.ts <username> <points 1-1000>');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const user = await pool.query<{ id: string }>('SELECT id FROM users WHERE username = lower($1)', [
    username.replace(/^@/, ''),
  ]);
  if (!user.rows[0]) {
    console.error(`No account named "${username}".`);
    process.exit(1);
  }
  const res = await pool.query<{ rev: number; ps: string }>(
    `UPDATE user_state
        SET state = jsonb_set(state, '{ps}', to_jsonb(COALESCE((state->>'ps')::int, 0) + $2)),
            rev = rev + 1,
            updated_at = now()
      WHERE user_id = $1
      RETURNING rev, state->>'ps' AS ps`,
    [user.rows[0].id, amount],
  );
  if (!res.rows[0]) {
    console.error('This account has no saved progress yet: open the app signed in, then retry.');
    process.exit(1);
  }
  console.log(
    `Done: +${amount} Synapse points, now ${res.rows[0].ps} (revision ${res.rows[0].rev}).`,
  );
} finally {
  await pool.end();
}
