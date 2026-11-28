import {api} from './api.mjs';
import {projectDatabase} from '../db/postgres.mjs';
import {createSchemaInitializer} from '../db/schema.mjs';

const unavailable = error => Response.json({error}, {
  status:503, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
});

export function createWorkspace({getUser, getPool, settings, logger=console}) {
  let initialize;
  let database;
  return async request => {
    const identity = await getUser();
    if (!identity?.id || !identity.email) return api(request,{},null);
    const {connectionString, setupCode} = settings();
    if (!connectionString) {
      return unavailable('Database belum terhubung. Periksa konfigurasi database pada deploy Production.');
    }
    if (!database) {
      const pool = getPool(connectionString);
      database = projectDatabase(pool);
      initialize = createSchemaInitializer(pool);
    }
    try {
      await initialize();
    } catch (error) {
      logger.error('ANSEVA DATABASE:',error.code || error.name);
      return unavailable(error.code==='42501'
        ? 'Akun database tidak memiliki izin untuk membuat tabel ANSEVA.'
        : 'Database belum bisa disiapkan. Coba muat ulang atau lihat log fungsi workspace.');
    }
    try {
      return await api(request,{DB:database,ANSEVA_SETUP_CODE:setupCode},identity);
    } catch (error) {
      logger.error('ANSEVA API:',error.code || error.name);
      return Response.json({error:'Workspace belum bisa memproses permintaan.'},{
        status:500,headers:{'Cache-Control':'no-store'}
      });
    }
  };
}
