-- Noesis — PostgreSQL schema (Phase 2: auth + history merge)
CREATE TABLE IF NOT EXISTS accounts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider    text NOT NULL,              -- apple | google | github | passkey | magic-link
  subject     text NOT NULL,              -- provider user id / credential id / email
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, subject)
);

CREATE TABLE IF NOT EXISTS devices (
  thumbprint  text PRIMARY KEY,           -- sha256(canonical JWK of the device public key)
  account_id  uuid REFERENCES accounts(id) ON DELETE SET NULL,
  public_key  jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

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
