import {getUser} from '@netlify/identity';
import pg from 'pg';
import {api} from '../api.mjs';
import {projectDatabase} from '../../db/postgres.mjs';

export const config = {path:'/api/*'};
let pool;

export default async function workspace(request) {
  try {
    const user = await getUser();
    const connectionString = process.env.NETLIFY_DB_URL || process.env.DATABASE_URL;
    if (!pool && connectionString) {
      pool = new pg.Pool({connectionString,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});
    }
    return await api(request, {
      DB:pool ? projectDatabase(pool) : undefined,
      ANSEVA_SETUP_CODE:process.env.ANSEVA_SETUP_CODE
    }, user);
  } catch (error) {
    console.error('ANSEVA API:', error.code || error.name);
    return Response.json({error:'Workspace belum bisa memproses permintaan.'},{
      status:500,headers:{'Cache-Control':'no-store'}
    });
  }
}
