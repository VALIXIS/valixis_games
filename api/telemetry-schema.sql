CREATE TABLE IF NOT EXISTS telemetry_sessions (
  session_id text PRIMARY KEY,
  device text NOT NULL DEFAULT 'Desktop',
  os text NOT NULL DEFAULT 'Unknown',
  screen text NOT NULL DEFAULT '',
  game_id text NOT NULL DEFAULT 'portal',
  game_name text NOT NULL DEFAULT 'Arcade Portal',
  status text NOT NULL DEFAULT 'presence_active',
  score integer NOT NULL DEFAULT 0,
  wave integer NOT NULL DEFAULT 0,
  started_at bigint NOT NULL,
  last_ping bigint NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_telemetry_sessions_last_ping
  ON telemetry_sessions (last_ping DESC);

CREATE TABLE IF NOT EXISTS telemetry_events (
  id bigserial PRIMARY KEY,
  ts bigint NOT NULL,
  session_id text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT 'heartbeat',
  game_id text NOT NULL DEFAULT 'portal',
  game_name text NOT NULL DEFAULT 'Portal',
  device text NOT NULL DEFAULT 'Desktop',
  os text NOT NULL DEFAULT 'Unknown',
  details text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_telemetry_events_ts
  ON telemetry_events (ts DESC);

CREATE TABLE IF NOT EXISTS telemetry_buckets (
  bucket_ts bigint PRIMARY KEY,
  active_peak integer NOT NULL DEFAULT 0,
  visits integer NOT NULL DEFAULT 0,
  starts integer NOT NULL DEFAULT 0,
  events integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS telemetry_stats (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  total_visits bigint NOT NULL DEFAULT 0,
  total_starts bigint NOT NULL DEFAULT 0,
  total_events bigint NOT NULL DEFAULT 0,
  desktop_visits bigint NOT NULL DEFAULT 0,
  mobile_visits bigint NOT NULL DEFAULT 0,
  tablet_visits bigint NOT NULL DEFAULT 0
);

INSERT INTO telemetry_stats (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
