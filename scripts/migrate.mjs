import {readFile} from 'node:fs/promises';
import pg from 'pg';

const connectionString = process.env.NETLIFY_DB_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Set NETLIFY_DB_URL atau DATABASE_URL sebelum menjalankan migrasi.');
  process.exitCode = 1;
} else {
  const client = new pg.Client({connectionString,connectionTimeoutMillis:10000});
  try {
    await client.connect();
    await client.query(await readFile(new URL('../db/001-pilot.sql',import.meta.url),'utf8'));
    console.log('Skema database ANSEVA siap.');
  } catch (error) {
    console.error('Migrasi gagal:',error.code || error.name);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
