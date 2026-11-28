if (process.env.CONTEXT === 'production' && (process.env.NETLIFY_DB_URL || process.env.DATABASE_URL)) {
  await import('./migrate.mjs');
}
if (!process.exitCode) await import('./build.mjs');
