const json = (body, status = 200) => Response.json(body, {
  status, headers: {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'}
});
const fail = (status, message) => json({error:message}, status);
const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0,limit) : '';
const affected = result => result.meta.changes > 0;
const hash = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), n => n.toString(16).padStart(2,'0')).join('');
const entitlement = `(
  EXISTS (SELECT 1 FROM workspace_admin WHERE user_id = ?)
  OR EXISTS (SELECT 1 FROM invitations i WHERE i.project_id = projects.id AND i.accepted_user_id = ?`;
const readAccess = entitlement + '))';
const writeAccess = entitlement + " AND i.role = 'member'))";
const projectData = row => ({id:row.id, revision:row.revision, ...JSON.parse(row.payload)});
function safeProject(input) {
  if (!input || !clean(input.name,120) || !Array.isArray(input.tasks) ||
      !Array.isArray(input.refs) || !Array.isArray(input.board?.nodes) ||
      !Array.isArray(input.board?.links)) return null;
  const cleanCoordinate = (value, max) => Number.isFinite(value) ? Math.max(0,Math.min(max,value)) : 0;
  const nodes=input.board.nodes.slice(0,80).map(n=>({
    id:clean(n?.id,50),text:clean(n?.text,140),x:cleanCoordinate(n?.x,750),y:cleanCoordinate(n?.y,450)
  })).filter(n=>n.id&&n.text);
  const ids=new Set(nodes.map(n=>n.id));
  return {
    name:clean(input.name,120), field:clean(input.field,150),
    tasks:input.tasks.slice(0,200).map(t=>({name:clean(t?.name,140),done:t?.done===true})).filter(t=>t.name),
    refs:input.refs.slice(0,200).map(r=>({
      name:clean(r?.name,140),url:/^https?:\/\//i.test(clean(r?.url,1000))?clean(r.url,1000):''
    })).filter(r=>r.name),
    board:{nodes,links:input.board.links.slice(0,240).filter(l=>Array.isArray(l)&&l.length===2&&ids.has(l[0])&&ids.has(l[1])&&l[0]!==l[1])}
  };
}
export async function api(request, env, identity) {
  const url = new URL(request.url);
  const user = identity?.id;
  const email = identity?.email?.trim().toLowerCase();
  if (!user || !email) return fail(401,'Masuk dengan akun ANSEVA untuk membuka workspace.');
  if (!env.DB) return fail(503,'Penyimpanan workspace belum tersedia.');
  const db = env.DB;
  const adminRow = await db.prepare('SELECT user_id FROM workspace_admin WHERE singleton = 1').first();
  const admin = adminRow?.user_id === user;
  const path = url.pathname;
  const method = request.method;
  if (method !== 'GET' && request.headers.get('Origin') !== url.origin) return fail(403,'Permintaan ditolak.');
  if (path === '/api/session' && method === 'GET') {
    const memberships = await db.prepare('SELECT project_id, role FROM invitations WHERE accepted_user_id = ?').bind(user).all();
    const permissions = {};
    for (const row of memberships.results) {
      if (permissions[row.project_id] !== 'member') permissions[row.project_id] = row.role;
    }
    return json({email,admin,setup:!adminRow,permissions});
  }
  let input;
  if (method === 'POST' || method === 'PUT') {
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return fail(415,'Format permintaan tidak didukung.');
    const raw = await request.text();
    if (raw.length > (path === '/api/import' ? 1500000 : 180000)) return fail(413,'Data proyek terlalu besar.');
    try { input = JSON.parse(raw); } catch { return fail(400,'Data permintaan tidak valid.'); }
  }
  if (path === '/api/setup' && method === 'POST') {
    if (adminRow) return fail(409,'Admin workspace sudah aktif.');
    const provided = clean(input?.code,100);
    if (!env.ANSEVA_SETUP_CODE) return fail(503,'Kode aktivasi belum diatur. Tambahkan ANSEVA_SETUP_CODE untuk Functions di Production.');
    if (!provided || await hash(provided) !== await hash(env.ANSEVA_SETUP_CODE)) return fail(403,'Kode aktivasi tidak valid.');
    const result = await db.prepare('INSERT INTO workspace_admin (singleton,user_id) VALUES (1,?) ON CONFLICT DO NOTHING').bind(user).run();
    return affected(result) ? json({ok:true},201) : fail(409,'Admin workspace sudah aktif.');
  }
  if (path === '/api/import' && method === 'POST') {
    if (!admin) return fail(403,'Hanya admin yang bisa mengimpor proyek.');
    if (input?.format !== 'anseva-projects-v1' || !Array.isArray(input.projects) ||
        input.projects.length === 0 || input.projects.length > 25) return fail(400,'Format data migrasi tidak valid.');
    const rows = input.projects.map(item=>({id:item?.id, payload:safeProject(item)}));
    if (rows.some(row=>typeof row.id!=='string'||!/^[a-z0-9-]{1,50}$/.test(row.id)||!row.payload) ||
        new Set(rows.map(row=>row.id)).size!==rows.length) return fail(400,'Ada proyek dengan data atau ID yang tidak valid.');
    const results = await db.batch(rows.map(row=>db.prepare(
      'INSERT INTO projects (id,payload) VALUES (?,?) ON CONFLICT (id) DO NOTHING'
    ).bind(row.id,JSON.stringify(row.payload))));
    const imported = results.filter(affected).length;
    return json({imported, skipped:rows.length-imported});
  }

  if (path === '/api/invite/accept' && method === 'POST') {
    const token = clean(input?.token,100);
    if (!/^[a-f0-9]{64}$/.test(token)) return fail(404,'Undangan tidak ditemukan.');
    const tokenHash = await hash(token);
    const result = await db.prepare('UPDATE invitations SET accepted_user_id = ? WHERE token_hash = ? AND email = ? AND expires_at > ? AND accepted_user_id IS NULL').bind(user,tokenHash,email,Date.now()).run();
    const invitation = await db.prepare('SELECT project_id FROM invitations WHERE token_hash = ? AND accepted_user_id = ?').bind(tokenHash,user).first();
    return affected(result)||invitation ? json({project:invitation.project_id}) : fail(403,'Undangan kedaluwarsa atau akun yang masuk berbeda dari alamat undangan.');
  }
  if (path === '/api/projects' && method === 'GET') {
    const entries = await db.prepare('SELECT id,payload,revision FROM projects WHERE '+readAccess+' ORDER BY id').bind(user,user).all();
    return json({projects:entries.results.map(projectData)});
  }
  if (path === '/api/projects' && method === 'POST') {
    if (!admin) return fail(403,'Hanya admin yang bisa membuat proyek.');
    const name=clean(input?.name,120),field=clean(input?.field,150),id=crypto.randomUUID();
    if (!name) return fail(400,'Nama proyek wajib diisi.');
    const project={name,field,tasks:[],refs:[],board:{nodes:[{id:'topic',text:name,x:360,y:218}],links:[]}};
    await db.prepare('INSERT INTO projects (id,payload) VALUES (?,?)').bind(id,JSON.stringify(project)).run();
    return json({id},201);
  }
  const match = path.match(/^\/api\/projects\/([a-z0-9-]{1,50})(\/invitations)?$/);
  if (!match) return fail(404,'Halaman tidak ditemukan.');
  const [,id,invitePath] = match;
  if (invitePath && method === 'POST') {
    if (!admin) return fail(403,'Hanya admin yang bisa membagikan proyek.');
    const inviteEmail=clean(input?.email,250).toLowerCase(),role=input?.role;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail)||!['member','mentor'].includes(role)) return fail(400,'Isi email dan peran yang valid.');
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
    const expires=Date.now()+7*86400000;
    const result=await db.prepare('INSERT INTO invitations (token_hash,project_id,email,role,expires_at) SELECT ?,id,?,?,? FROM projects WHERE id = ?').bind(await hash(token),inviteEmail,role,expires,id).run();
    return affected(result) ? json({link:url.origin+'/#undangan/'+token},201) : fail(404,'Proyek tidak ditemukan.');
  }
  if (invitePath) return fail(405,'Metode tidak tersedia.');
  const row = await db.prepare('SELECT id,payload,revision FROM projects WHERE id = ? AND '+readAccess).bind(id,user,user).first();
  if (!row) return fail(404,'Proyek tidak tersedia untuk akun ini.');
  if (method === 'GET') return json(projectData(row));
  if (method === 'PUT') {
    const project=safeProject(input?.project);
    if (!project || !Number.isSafeInteger(input?.revision)) return fail(400,'Data proyek tidak valid.');
    const result=await db.prepare('UPDATE projects SET payload = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND '+writeAccess).bind(JSON.stringify(project),id,input.revision,user,user).run();
    if (affected(result)) return json({...project,id,revision:input.revision+1});
    const writable=await db.prepare('SELECT id FROM projects WHERE id = ? AND '+writeAccess).bind(id,user,user).first();
    return writable?fail(409,'Proyek telah diperbarui. Muat ulang sebelum mengedit lagi.'):fail(403,'Akses proyek ini hanya untuk melihat.');
  }
  return fail(405,'Metode tidak tersedia.');
}
