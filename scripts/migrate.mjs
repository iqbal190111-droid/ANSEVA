import pg from 'pg';
import {createSchemaInitializer} from '../db/schema.mjs';

const connectionString = process.env.NETLIFY_DB_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Set NETLIFY_DB_URL atau DATABASE_URL sebelum menjalankan migrasi.');
  process.exitCode = 1;
} else {
  const pool = new pg.Pool({connectionString,connectionTimeoutMillis:10000});
  try {
    await createSchemaInitializer(pool)();
    console.log('Skema database ANSEVA siap.');
  } catch (error) {
    console.error('Migrasi gagal:',error.code || error.name);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
