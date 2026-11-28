const schema = `CREATE TABLE IF NOT EXISTS workspace_admin (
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
CREATE INDEX IF NOT EXISTS invitation_membership ON invitations (accepted_user_id, project_id, role);`;

const checkTables = `SELECT (
  to_regclass('workspace_admin') IS NOT NULL
  AND to_regclass('projects') IS NOT NULL
  AND to_regclass('invitations') IS NOT NULL
  AND to_regclass('invitation_membership') IS NOT NULL
) AS ready`;

async function tablesExist(client) {
  return (await client.query(checkTables)).rows[0].ready;
}

export function createSchemaInitializer(pool) {
  let pending;
  return function ensureSchema() {
    pending ??= initialize().catch(error => {
      pending = undefined;
      throw error;
    });
    return pending;
  };

  async function initialize() {
    if (await tablesExist(pool)) return;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(257718, 1)');
      if (!(await tablesExist(client))) {
      for (const statement of schema.split(';').map(sql=>sql.trim()).filter(Boolean)) {
        await client.query(statement);
      }
    }
      await client.query('COMMIT');
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch { /* Preserve the original error. */ }
      throw error;
    } finally {
      client.release();
    }
  }
}
