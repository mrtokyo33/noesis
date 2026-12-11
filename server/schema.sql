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
  avatar_url     text,                    -- external picture from Google / GitHub (https only)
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
-- Optional "about me" answers and the cognitive-profile quiz (all user-entered, all optional).
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender       text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS age_range    text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS occupation   text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS goal         text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS cognitive    jsonb;
-- True only when the email came verified from Google/GitHub. Password sign-ups never verify
-- their email, so an OAuth login is never auto-linked into such an account (pre-hijacking).
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;
-- Uploaded pictures live in their own table so user listings never touch the bytes.
ALTER TABLE users ADD COLUMN IF NOT EXISTS has_avatar   boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS users_xp_idx ON users (xp DESC);

-- Uploaded avatar: one small 256×256 WebP/JPEG per user (the API caps it at 100 KB).
CREATE TABLE IF NOT EXISTS avatars (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data       bytea NOT NULL,
  mime       text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- One-time move of pictures stored on users by older versions.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'avatar') THEN
    INSERT INTO avatars (user_id, data, mime)
      SELECT id, avatar, coalesce(avatar_mime, 'image/webp') FROM users WHERE avatar IS NOT NULL
      ON CONFLICT (user_id) DO NOTHING;
    UPDATE users SET has_avatar = true WHERE avatar IS NOT NULL;
    ALTER TABLE users DROP COLUMN avatar;
    ALTER TABLE users DROP COLUMN IF EXISTS avatar_mime;
  END IF;
END $$;

-- External sign-in identities (google:<sub>, github:<id>).
CREATE TABLE IF NOT EXISTS identities (
  provider   text NOT NULL,
  subject    text NOT NULL,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
CREATE INDEX IF NOT EXISTS identities_user_idx ON identities (user_id);
-- Accounts created by older versions through Google/GitHub had a provider-verified email.
UPDATE users u SET email_verified = true
  WHERE NOT u.email_verified AND u.email IS NOT NULL AND u.password_hash IS NULL
    AND EXISTS (SELECT 1 FROM identities i WHERE i.user_id = u.id);

-- Bearer sessions; only the SHA-256 of the token is stored.
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash char(64) PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions (user_id);
CREATE INDEX IF NOT EXISTS auth_sessions_expires_idx ON auth_sessions (expires_at);
-- Expired sessions are useless: drop them on every boot (the API also sweeps hourly).
DELETE FROM auth_sessions WHERE expires_at < now();

-- One-time OAuth `state` values (CSRF protection), valid for 10 minutes.
CREATE TABLE IF NOT EXISTS oauth_states (
  state      text PRIMARY KEY,
  provider   text NOT NULL,
  return_to  text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Set when a signed-in user links another provider to their account.
ALTER TABLE oauth_states ADD COLUMN IF NOT EXISTS link_user_id uuid REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS oauth_states_created_idx ON oauth_states (created_at);

-- Whole game state of an account (XP, Synapse points, streak, daily battery, Arena, shop),
-- so every device shows the same progress. Written by the app with optimistic concurrency:
-- each write names the revision it read, and a stale write gets the current copy back.
CREATE TABLE IF NOT EXISTS user_state (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rev        int NOT NULL,
  state      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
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
