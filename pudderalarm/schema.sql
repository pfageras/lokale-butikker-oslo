-- Pudderalarm, D1-skjema

CREATE TABLE IF NOT EXISTS areas (
  id TEXT PRIMARY KEY,          -- r3010 (Varsom-region) eller fhemsedal (Fnugg-anlegg)
  kind TEXT NOT NULL,           -- region | resort
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS points (
  id TEXT PRIMARY KEY,          -- r3010-0, fhemsedal-0
  area_id TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  altitude REAL,
  snow24 REAL, snow48 REAL, snow72 REAL, rain72 REAL, temp_min REAL,
  peak_start TEXT,
  expires INTEGER NOT NULL DEFAULT 0,
  last_modified TEXT,
  fetched_at INTEGER
);
CREATE INDEX IF NOT EXISTS points_expires ON points(expires);

CREATE TABLE IF NOT EXISTS observed (
  area_id TEXT PRIMARY KEY,
  snow_today REAL,
  powder_alarm INTEGER NOT NULL DEFAULT 0,
  reported_at TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL,        -- telegram | email
  address TEXT NOT NULL,        -- chat_id eller e-postadresse
  token TEXT NOT NULL UNIQUE,   -- for bekreft/avmeld-lenker
  confirmed INTEGER NOT NULL DEFAULT 0,
  areas TEXT NOT NULL DEFAULT '*',   -- '*' = alle, ellers JSON-liste med område-id-er
  kinds TEXT NOT NULL DEFAULT 'region,resort',
  threshold INTEGER NOT NULL DEFAULT 20,  -- cm
  horizon INTEGER NOT NULL DEFAULT 48,    -- timer: 24 | 48 | 72
  observed INTEGER NOT NULL DEFAULT 1,    -- varsle også når anlegg melder pudderalarm
  created_at INTEGER NOT NULL,
  UNIQUE(channel, address)
);

CREATE TABLE IF NOT EXISTS sent (
  subscriber_id INTEGER NOT NULL,
  area_id TEXT NOT NULL,
  amount REAL NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (subscriber_id, area_id)
);

CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL,
  address TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  html TEXT,
  token TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT);
