import {getUser} from '@netlify/identity';
import pg from 'pg';
import {createWorkspace} from '../workspace.mjs';

export const config = {path:'/api/*'};
const workspace = createWorkspace({
  getUser,
  getPool: connectionString => new pg.Pool({connectionString,max:2,connectionTimeoutMillis:6000,idleTimeoutMillis:10000}),
  settings: () => ({
    connectionString: process.env.NETLIFY_DB_URL || process.env.DATABASE_URL,
    setupCode: process.env.ANSEVA_SETUP_CODE
  })
});

export default async request => {
  try {
    return await workspace(request);
  } catch (error) {
    console.error('ANSEVA IDENTITY:',error.code || error.name);
    return Response.json({error:'Login ANSEVA belum tersedia. Coba masuk kembali atau periksa pengaturan Identity.'},{
      status:503,headers:{'Cache-Control':'no-store'}
    });
  }
};
