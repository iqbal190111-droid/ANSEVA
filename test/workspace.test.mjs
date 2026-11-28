import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {createWorkspace} from '../netlify/workspace.mjs';
import {createSchemaInitializer} from '../db/schema.mjs';

test('binds invitations to accounts, keeps mentor read-only, and imports project data safely', async () => {
  const pg = new PGlite();
  try {
    const query=async(sql,values)=>{const r=await pg.query(sql,values);return {...r,rowCount:r.affectedRows};};
    const pool={query,connect:async()=>({query,release(){}})};
    const settings={connectionString:undefined,setupCode:undefined};
    let identity, poolCreations=0;
    const workspace=createWorkspace({
      getUser:()=>identity,
      getPool:()=>{poolCreations++;return pool;},
      settings:()=>settings
    });
    const origin='https://anseva.example';
    const request=async (method,path,user,body)=>{
      const headers={Origin:origin};
      if(body)headers['Content-Type']='application/json';
      const input=new Request(origin+'/api/'+path,{method,headers,body:body?JSON.stringify(body):null});
      identity=user?{id:user,email:user+'@example.com'}:null;
      const result=await workspace(input);
      return {status:result.status, body:await result.json()};
    };
    const get=(path,user)=>request('GET',path,user);
    const post=(path,user,body)=>request('POST',path,user,body);
    assert.equal((await get('projects')).status,401);
    assert.equal(poolCreations,0);
    assert.equal((await get('session','owner')).status,503);
    settings.connectionString='postgres://integration-test';
    assert.equal((await pg.query("SELECT to_regclass('workspace_admin') AS tbl")).rows[0].tbl,null);
    const sessions=await Promise.all([get('session','owner'),get('session','owner')]);
    assert.deepEqual(sessions.map(result=>result.status),[200,200]);
    assert.equal(sessions[0].body.setup,true);
    assert.equal(poolCreations,1);
    assert.equal((await post('setup','owner',{code:'test-admin-secret'})).status,503);
    settings.setupCode='test-admin-secret';
    assert.equal((await post('setup','owner',{code:'wrong'})).status,403);
    assert.equal((await post('setup','owner',{code:'test-admin-secret'})).status,201);
    assert.equal((await post('setup','other',{code:'test-admin-secret'})).status,409);
    const project={id:'original-id', name:'Proyek A', field:'Iklim',tasks:[],refs:[{name:'Drive',url:'https://drive.google.com/example'}],board:{nodes:[],links:[]}};
    const backup={format:'anseva-projects-v1',projects:[project]};
    assert.equal((await post('import','mentor',backup)).status,403);
    assert.deepEqual((await post('import','owner',backup)).body,{imported:1,skipped:0});
    assert.deepEqual((await post('import','owner',backup)).body,{imported:0,skipped:1});
    const second=(await post('projects','owner',{name:'Proyek B'})).body.id;
    for(const [role,user] of [['member','researcher'],['mentor','mentor']]){
      const invite=await post('projects/original-id/invitations','owner',{role,email:user+'@example.com'});
      assert.equal(invite.status,201);
      const token=invite.body.link.split('/').at(-1);
      assert.equal((await post('invite/accept','other',{token})).status,403);
      assert.equal((await post('invite/accept',user,{token})).status,200);
      assert.equal((await get('projects/'+second,user)).status,404);
      assert.deepEqual((await get('projects',user)).body.projects.map(row=>row.id),['original-id']);
    }
    const current=(await get('projects/original-id','researcher')).body;
    assert.equal(current.refs[0].url,project.refs[0].url);
    current.tasks.push({name:'Catatan tatap muka',done:false});
    const update=user=>request('PUT','projects/original-id',user,{project:current,revision:current.revision});
    assert.equal((await update('mentor')).status,403);
    assert.equal((await update('researcher')).status,200);
    assert.equal((await update('researcher')).status,409);
    assert.equal((await get('projects/original-id','mentor')).body.tasks[0].name,'Catatan tatap muka');
    await createSchemaInitializer(pool)();
    assert.equal((await get('projects/original-id','mentor')).body.tasks.length,1);
  } finally {
    await pg.close();
  }
});


test('allows schema initialization to retry after a transient failure', async () => {
  let checks=0;
  const initialize=createSchemaInitializer({
    async query() {
      if (++checks===1) throw Object.assign(new Error('disconnected'),{code:'08006'});
      return {rows:[{ready:true}]};
    }
  });
  await assert.rejects(initialize(),{code:'08006'});
  await initialize();
  await initialize();
  assert.equal(checks,2);
});
