BEGIN;
CREATE TABLE IF NOT EXISTS workspace_admin (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  user_id TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS invitations (
  token_hash TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('member', 'mentor')),
  expires_at BIGINT NOT NULL,
  accepted_user_id TEXT
);
CREATE INDEX IF NOT EXISTS invitation_membership ON invitations (accepted_user_id, project_id, role);
COMMIT;
