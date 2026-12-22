-- One row per player. Only Google's opaque account id is kept: no name, no email.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);

-- Only a hash of the session key is stored, so a leaked table can't sign anyone in.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_by_user ON sessions(user_id);

-- The last three saves share a row, so an upload is one write. Each column holds {"savedAt","save"} as JSON.
CREATE TABLE saves (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  latest TEXT NOT NULL,
  previous TEXT,
  oldest TEXT
);
