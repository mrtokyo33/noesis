-- Noesis — PostgreSQL schema. Idempotent: the server runs this file on every boot.

-- Immutable session records; merge = INSERT … ON CONFLICT DO NOTHING (grow-only set).
CREATE TABLE IF NOT EXISTS session_records (
  session_id    uuid PRIMARY KEY,
  owner_id      text NOT NULL,            -- 'device:<thumbprint>' or 'account:<uuid>'
  seed_date     date NOT NULL,
  game_id       text NOT NULL,
  raw_metrics   jsonb NOT NULL,
  psychometrics jsonb NOT NULL,
  client_ts     timestamptz NOT NULL,
  signature     char(64) NOT NULL,
  received_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS session_records_owner_idx ON session_records (owner_id, client_ts);
CREATE INDEX IF NOT EXISTS session_records_game_date_idx ON session_records (game_id, seed_date);
CREATE INDEX IF NOT EXISTS session_records_date_owner_idx ON session_records (seed_date, owner_id);

-- Player accounts. Usernames are stored lowercase; the public face is display_name + avatar.
CREATE TABLE IF NOT EXISTS users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username       text NOT NULL,
  display_name   text NOT NULL,
  email          text,
  password_hash  text,                    -- null for OAuth-only accounts
  bio            text NOT NULL DEFAULT '',
  avatar         bytea,                   -- uploaded picture (≤ 512 KB, 256×256)
  avatar_mime    text,
  avatar_url     text,                    -- external picture from Google / GitHub
  avatar_version int NOT NULL DEFAULT 0,
  xp             int NOT NULL DEFAULT 0,  -- reported by the client on sync
  level          int NOT NULL DEFAULT 1,
  streak         int NOT NULL DEFAULT 0,
  best_streak    int NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now()
);
-- Added after launch: shop cosmetics, streak calendar and Arena mastery (all client-reported).
ALTER TABLE users ADD COLUMN IF NOT EXISTS frame        text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS banner       text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS streak_until date;
ALTER TABLE users ADD COLUMN IF NOT EXISTS streak_days  jsonb NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS shield_days  jsonb NOT NULL DEFAULT '[]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS arena        jsonb NOT NULL DEFAULT '{}';
CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS users_xp_idx ON users (xp DESC);

-- External sign-in identities (google:<sub>, github:<id>).
CREATE TABLE IF NOT EXISTS identities (
  provider   text NOT NULL,
  subject    text NOT NULL,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
CREATE INDEX IF NOT EXISTS identities_user_idx ON identities (user_id);

-- Bearer sessions; only the SHA-256 of the token is stored.
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash char(64) PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions (user_id);

-- One-time OAuth `state` values (CSRF protection), valid for 10 minutes.
CREATE TABLE IF NOT EXISTS oauth_states (
  state      text PRIMARY KEY,
  provider   text NOT NULL,
  return_to  text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Friendships: one row per pair; pending until the addressee accepts.
CREATE TABLE IF NOT EXISTS friendships (
  requester_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);
CREATE INDEX IF NOT EXISTS friendships_addressee_idx ON friendships (addressee_id, status);
