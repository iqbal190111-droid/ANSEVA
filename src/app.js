import {acceptInvite, getUser, handleAuthCallback, login, logout, recoverPassword, requestPasswordRecovery} from '@netlify/identity';
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const esc = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const url = x => '#' + x;
const anchor = (path, title, cls='') => '<a class="'+cls+'" href="'+url(path)+'">'+title+'</a>';
const logo = '<img class="brand" src="logo.webp" alt="ANSEVA">';
const heading = (k,t,p='',action='') => '<div class="heading"><div><div class="eyebrow">'+k+'</div><h1>'+t+'</h1>'+(p?'<p class="muted">'+p+'</p>':'')+'</div>'+action+'</div>';
const panel = (title, body) => '<section class="panel"><h2>'+title+'</h2>'+body+'</section>';
const pill = v => '<span class="pill">'+esc(v)+'</span>';
const row = (title, sub='', trailing='') => '<div class="row"><div><strong>'+title+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</div>'+trailing+'</div>';
const metric = (n, label) => '<div class="stat"><strong>'+n+'</strong><span>'+label+'</span></div>';
const button = (action,label,cls='') => '<button class="'+cls+'" data-action="'+action+'">'+label+'</button>';
const publicNav = () => '<header class="public-head"><nav>'+anchor('',logo)+'<div class="links">'+anchor('','Beranda')+anchor('tim','Tim')+anchor('app','Masuk workspace','button primary')+'</div></nav></header>';
function landing(page) {
  if (page === 'tim') return publicNav()+'<main class="public-body">'+heading('ANSEVA','Tim riset','Contoh profil publik untuk ruang kerja multidisiplin.')+panel('Tim ANSEVA',row('Riset lintas disiplin','Lingkungan · Teknologi · Kebijakan publik',anchor('tim/profil','Lihat profil','button')))+'</main>';
  if (page === 'tim/profil') return publicNav()+'<main class="public-body">'+heading('Tim ANSEVA','Profil peneliti','Contoh profil publik')+panel('Bidang minat','<p>Adaptasi iklim, kebijakan publik, dan kolaborasi riset lintas disiplin.</p>'+anchor('tim','Kembali ke tim','button'))+'</main>';
  return publicNav()+'<main class="landing"><section class="hero"><div><div class="eyebrow">Riset multidisiplin</div><h1>Ruang kerja<br>untuk riset.</h1><p>Kelola proyek, susun literatur, dan kembangkan ide bersama tim dalam satu ruang kerja.</p><div class="actions">'+anchor('app','Masuk workspace','button primary')+anchor('tim','Kenali tim','button')+'</div></div><div class="art" aria-hidden="true"><i></i><i></i><i></i></div></section><section class="features cards"><article class="panel"><h3>Kelola proyek</h3><p class="muted">Lacak tugas dan kemajuan riset lintas disiplin.</p></article><article class="panel"><h3>Susun literatur</h3><p class="muted">Simpan referensi dan tautan dokumen untuk tim.</p></article><article class="panel"><h3>Kembangkan ide</h3><p class="muted">Petakan konsep dan siapkan bahan untuk diskusi tatap muka.</p></article></section></main>';
}
const menus=[['app','Ringkasan','⌂'],['proyek','Proyek','▤'],['library','Research Library','▥'],['whiteboards','Whiteboards','◇'],['analytics','Analytics','▧']];
let session, projects=[], selected=null, zoom=100, linking=false, routeVersion=0;
const locationPath=()=>location.hash.slice(1);
const progress=p=>p.tasks.filter(task=>task.done).length;
const editable=p=>session.admin||session.permissions[p.id]==='member';
function signIn() {
  return button('login','Masuk dengan email','primary')+button('reset-request','Lupa kata sandi');
}
async function api(path, method='GET', data) {
  const response=await fetch('/api/'+path,{method,credentials:'same-origin',cache:'no-store',
    headers:data?{'Content-Type':'application/json'}:undefined,body:data?JSON.stringify(data):undefined});
  const result=await response.json();
  if(!response.ok)throw Object.assign(new Error(result.error||'Terjadi kendala saat memuat workspace.'),{status:response.status});
  return result;
}
function notice(message) {
  const status=document.querySelector('#notice');
  if(status)status.textContent=message;
}
function shell(page, body) {
  const nav=menus.map(([key,label,icon])=>'<a href="#'+key+'" '+(key===page?'aria-current="page"':'')+'><span aria-hidden="true">'+icon+'</span>'+label+'</a>').join('');
  const roles=Object.values(session.permissions);
  const role=session.admin?'Admin':roles.includes('member')?'Anggota':roles.includes('mentor')?'Mentor / lihat saja':'Belum punya akses proyek';
  app.innerHTML='<div class="shell"><aside class="side">'+anchor('',logo)+'<nav aria-label="Workspace">'+nav+'</nav><footer><strong>ANSEVA Workspace</strong><br><small>'+role+'</small></footer></aside><div><header class="top"><strong>Workspace riset</strong><div class="actions"><small>'+esc(session.email)+'</small>'+button('logout','Keluar')+'</div></header><main class="stage"><div id="notice" role="status"></div>'+body+'</main></div></div>';
}
function publicPanel(title, message, action='') {
  app.innerHTML=publicNav()+'<main class="public-body">'+heading('ANSEVA',title,message,action)+'</main>';
}
function projectRows(items=projects) {
  return items.map(p=>row(anchor('proyek/'+p.id,esc(p.name)),esc(p.field),pill(editable(p)?progress(p)+' / '+p.tasks.length+' tugas':'Lihat saja'))).join('')||'<p class="muted">Belum ada proyek yang dibagikan.</p>';
}
const referenceRows=items=>items.map(r=>row(esc(r.name),r.project?esc(r.project):'',r.url?'<a class="button" target="_blank" rel="noopener noreferrer" href="'+esc(r.url)+'">Buka tautan</a>':'')).join('')||'<p class="muted">Belum ada referensi.</p>';
function board(p,full=false) {
  const b=p.board;
  const tools=(editable(p)?button('node','Tambah node')+button('connect',linking?'Pilih node tujuan':'Hubungkan node')+(selected?button('edit-node','Edit node'):''):'')+button('zoom-out','−')+button('zoom-reset',zoom+'%')+button('zoom-in','+')+(full?anchor('proyek/'+p.id+'/board','Mode proyek','button'):anchor('board/'+p.id,'Kanvas penuh','button'));
  const lines=b.links.map(([a,c])=>{
    const from=b.nodes.find(n=>n.id===a),to=b.nodes.find(n=>n.id===c);
    return from&&to?'<line x1="'+(from.x+72)+'" y1="'+(from.y+29)+'" x2="'+(to.x+72)+'" y2="'+(to.y+29)+'" stroke="#91a9dd" stroke-width="2"/>':'';
  }).join('');
  const nodes=b.nodes.map(n=>{
    const tag=editable(p)?'button':'div';
    return '<'+tag+' class="node '+(n.id==='topic'?'main ':'')+(selected===n.id?'selected':'')+'" '+(editable(p)?'data-node="'+esc(n.id)+'"':'')+' style="left:'+n.x+'px;top:'+n.y+'px">'+esc(n.text)+'</'+tag+'>';
  }).join('');
  return '<section class="board" data-project="'+p.id+'"><div class="tools" aria-label="Alat whiteboard">'+tools+'</div><div class="viewport"><div class="canvas" style="zoom:'+zoom+'%"><svg width="900" height="520" aria-hidden="true">'+lines+'</svg>'+nodes+'</div></div></section>';
}
function projectView(p,tab) {
  const tabs=[['','Ringkasan'],['tugas','Tugas'],['referensi','Referensi'],['board','Whiteboard']].map(([id,label])=>'<a href="#proyek/'+p.id+(id?'/'+id:'')+'" '+(id===tab?'aria-current="page"':'')+'>'+label+'</a>').join('');
  const tasks=p.tasks.map((t,i)=>'<label class="check"><input type="checkbox" data-task="'+i+'" '+(t.done?'checked ':'')+(editable(p)?'':'disabled')+'>'+esc(t.name)+'</label>').join('');
  const content=tab==='board'?board(p):tab==='tugas'?panel('Daftar tugas',(tasks||'<p class="muted">Belum ada tugas.</p>')+(editable(p)?button('task','Tambah tugas'):'')):tab==='referensi'?panel('Referensi proyek',referenceRows(p.refs)+(editable(p)?button('ref','Tambah referensi'):'')):panel('Progres tugas','<p>'+progress(p)+' dari '+p.tasks.length+' tugas selesai</p><progress aria-label="Progres tugas" value="'+progress(p)+'" max="'+Math.max(1,p.tasks.length)+'"></progress>');
  return heading('Proyek',esc(p.name),esc(p.field),session.admin?button('invite','Bagikan proyek','primary'):pill(editable(p)?'Anggota proyek':'Lihat saja'))+'<nav class="tabs" aria-label="Bagian proyek">'+tabs+'</nav>'+content;
}
let activeProject=null;
function renderProject(p,page,tab) {
  activeProject=p;
  if(page==='board'){
    app.innerHTML='<main class="full"><div id="notice" role="status"></div>'+heading('Whiteboard',esc(p.name),'Kanvas standalone',editable(p)?'':pill('Lihat saja'))+board(p,true)+'</main>';
  } else shell('proyek',projectView(p,tab));
}
async function openRoute() {
  const version=++routeVersion;
  activeProject=null;
  const path=locationPath(),[page,id,tab='']=path.split('/');
  if(!page||page==='tim'){app.innerHTML=landing(path);return;}
  publicPanel('Memuat workspace','');
  try{
    await getUser();
    session=await api('session');
    if(version!==routeVersion)return;
    if(page==='undangan'){
      const joined=await api('invite/accept','POST',{token:id});
      if(version===routeVersion)location.replace('#proyek/'+joined.project);
      return;
    }
    if(session.setup){
      publicPanel('Aktifkan workspace','Masukkan kode aktivasi dari pemilik ANSEVA.',button('setup','Aktifkan sebagai admin','primary'));
      return;
    }
    if((page==='proyek'||page==='board')&&id){
      const p=await api('projects/'+encodeURIComponent(id));
      if(version===routeVersion)renderProject(p,page,tab);
      return;
    }
    projects=(await api('projects')).projects;
    if(version!==routeVersion)return;
    const taskCount=projects.reduce((n,p)=>n+p.tasks.length,0);
    const done=projects.reduce((n,p)=>n+progress(p),0);
    const refs=projects.flatMap(p=>p.refs.map(r=>({...r,project:p.name})));
    const content={
      app:heading('Workspace','Ringkasan riset','Pantau proyek yang tersedia untuk akun Anda.',anchor('proyek','Lihat proyek','button primary'))+
        '<div class="stats">'+metric(projects.length,'Proyek')+metric(done,'Tugas selesai')+metric(taskCount-done,'Tugas terbuka')+'</div><div class="grid">'+panel('Proyek aktif',projectRows())+'</div>',
      proyek:heading('Workspace','Proyek','Lihat proyek yang tersedia untuk akun Anda.',session.admin?'<div class="actions">'+button('import','Impor proyek')+button('new','Proyek baru','primary')+'</div>':'')+panel('Proyek riset',projectRows()),
      library:heading('Workspace','Research Library','Referensi dari proyek yang dapat Anda buka.')+panel('Referensi',referenceRows(refs)),
      whiteboards:heading('Workspace','Whiteboards','Buka peta ide dalam kanvas penuh.')+panel('Papan proyek',projects.map(p=>row(esc(p.name),esc(p.field),anchor('board/'+p.id,'Buka papan','button'))).join('')||'<p>Belum ada papan.</p>'),
      analytics:heading('Workspace','Analytics','Ikuti progres tugas proyek.')+panel('Penyelesaian tugas',projects.map(p=>row(esc(p.name),progress(p)+' dari '+p.tasks.length+' tugas selesai','<progress aria-label="'+esc(p.name)+'" value="'+progress(p)+'" max="'+Math.max(1,p.tasks.length)+'"></progress>')).join('')||'<p>Belum ada data proyek.</p>')
    };
    shell(page,content[page]||content.app);
  }catch(error){
    if(version!==routeVersion)return;
    publicPanel(error.status===401?'Masuk ke ANSEVA':'Workspace',error.status===401?'Gunakan alamat email yang menerima undangan. Buka email undangan Identity terlebih dahulu jika akun belum diaktifkan.':esc(error.message),error.status===401?signIn():button('retry','Coba lagi','primary'));
  }
}
const field=(name,label,type='text',value='',required=true)=>'<label>'+label+'<input name="'+name+'" type="'+type+'" maxlength="'+(type==='url'?1000:140)+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>';
function showForm(title,fields,save) {
  dialog.innerHTML='<form><h2>'+title+'</h2>'+fields+'<p role="alert"></p><div class="actions"><button type="button" data-action="close">Batal</button><button class="primary" type="submit">Simpan</button></div></form>';
  const form=dialog.querySelector('form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    form.querySelector('[role=alert]').textContent='';
    try{await save(Object.fromEntries(new FormData(form)));}
    catch(error){form.querySelector('[role=alert]').textContent=error.message;submit.disabled=false;}
  };
  dialog.showModal();
}
function showInvite(link){
  dialog.innerHTML='<h2>Tautan undangan</h2><p>Jika penerima belum punya akun, undang lewat Netlify Identity dahulu. Kirim tautan proyek ini secara terpisah. Tautan berlaku 7 hari dan terikat pada email yang dipilih.</p><input id="invitation-link" aria-label="Tautan undangan" readonly value="'+esc(link)+'"><p id="copy-status" role="status"></p><div class="actions">'+button('copy','Salin tautan','primary')+button('close','Selesai')+'</div>';
}
let saving=false;
async function update(change) {
  if(saving)throw new Error('Tunggu hingga perubahan sebelumnya tersimpan.');
  if(!activeProject||!editable(activeProject))return;
  const version=routeVersion, project=structuredClone(activeProject);
  change(project);
  saving=true;
  try{
    const updated=await api('projects/'+project.id,'PUT',{project,revision:project.revision});
    if(version===routeVersion){const [page,,tab='']=locationPath().split('/');renderProject(updated,page,tab);notice('Perubahan tersimpan.');}
  }finally{saving=false;}
}
function redraw(){
  const [page,,tab='']=locationPath().split('/');
  if(activeProject)renderProject(activeProject,page,tab);
}
document.addEventListener('click',async e=>{
  const target=e.target.closest('[data-action],[data-node]');
  if(!target)return;
  const action=target.dataset.action;
  try{
    if(target.dataset.node){
      if(suppressNodeClick)return;
      if(!activeProject||!editable(activeProject))return;
      const next=target.dataset.node;
      if(linking&&selected&&next!==selected){
        const from=selected;
        linking=false;selected=next;
        await update(p=>{if(!p.board.links.some(pair=>pair.includes(from)&&pair.includes(next)))p.board.links.push([from,next]);});
      }else{selected=next;redraw();}
      return;
    }
    switch(action){
      case 'close': dialog.close();break;
      case 'retry': await openRoute();break;
      case 'login':
        showForm('Masuk ke ANSEVA',field('email','Email','email')+passwordField('Kata sandi','current-password'),async data=>{await login(data.email,data.password);dialog.close();await openRoute();});break;
      case 'logout':
        await logout();location.hash='';break;
      case 'reset-request':
        showForm('Atur ulang kata sandi',field('email','Email','email'),async data=>{
          await requestPasswordRecovery(data.email);
          dialog.close();publicPanel('Cek email','Buka tautan pemulihan dari Netlify Identity jika alamat email Anda terdaftar.',anchor('app','Kembali ke workspace','button'));
        });break;
      case 'import':
        showForm('Impor proyek ANSEVA','<p>Pilih file data migrasi. Proyek dengan ID yang sudah ada akan dilewati.</p><label>File JSON<input type="file" name="backup" accept=".json,application/json" required></label>',async data=>{
          if(data.backup.size>1500000)throw new Error('File terlalu besar.');
          let backup;
          try{backup=JSON.parse(await data.backup.text());}catch{throw new Error('File JSON tidak dapat dibaca.');}
          const result=await api('import','POST',backup);
          dialog.close();await openRoute();notice(result.imported+' proyek diimpor, '+result.skipped+' proyek dilewati.');
        });break;

      case 'setup':
        showForm('Aktifkan workspace',field('code','Kode aktivasi','password'),async data=>{await api('setup','POST',data);dialog.close();await openRoute();});break;
      case 'new':
        showForm('Proyek baru',field('name','Nama proyek')+field('field','Bidang riset'),async data=>{const p=await api('projects','POST',data);dialog.close();location.hash='proyek/'+p.id;});break;
      case 'invite': {
        const id=activeProject.id;
        showForm('Bagikan proyek',field('email','Email akun penerima','email')+'<label>Peran<select name="role"><option value="mentor">Mentor · lihat saja</option><option value="member">Anggota · edit proyek</option></select></label>',async data=>{const result=await api('projects/'+id+'/invitations','POST',data);showInvite(result.link);});break;
      }
      case 'copy': {
        const link=document.querySelector('#invitation-link');
        try{await navigator.clipboard.writeText(link.value);document.querySelector('#copy-status').textContent='Tautan disalin.';}
        catch{link.select();document.querySelector('#copy-status').textContent='Salin tautan yang dipilih.';}
        break;
      }
      case 'task':
        showForm('Tambah tugas',field('name','Nama tugas'),async data=>{await update(p=>p.tasks.push({name:data.name,done:false}));dialog.close();});break;
      case 'ref':
        showForm('Tambah referensi',field('name','Judul')+field('url','URL atau tautan Drive','url','',false),async data=>{await update(p=>p.refs.push(data));dialog.close();});break;
      case 'node':
        showForm('Tambah node',field('text','Isi node'),async data=>{await update(p=>p.board.nodes.push({id:crypto.randomUUID(),text:data.text,x:100+(p.board.nodes.length%4)*165,y:390}));dialog.close();});break;
      case 'edit-node': {
        const id=selected,node=activeProject.board.nodes.find(n=>n.id===id);
        if(node)showForm('Edit node',field('text','Isi node','text',node.text),async data=>{await update(p=>{p.board.nodes.find(n=>n.id===id).text=data.text;});dialog.close();});
        break;
      }
      case 'connect':
        if(!selected){notice('Pilih satu node terlebih dahulu.');break;}
        linking=!linking;redraw();break;
      case 'zoom-reset': zoom=100;redraw();break;
      case 'zoom-in': zoom=Math.min(150,zoom+10);redraw();break;
      case 'zoom-out': zoom=Math.max(50,zoom-10);redraw();break;
    }
  }catch(error){notice(error.message);}
});
let drag, suppressNodeClick=false;
app.addEventListener('pointerdown',e=>{
  const el=e.target.closest('[data-node]');
  if(!el||e.button!==0||!activeProject||!editable(activeProject)||saving)return;
  const node=activeProject.board.nodes.find(n=>n.id===el.dataset.node);
  drag={el,node,startX:e.clientX,startY:e.clientY,x:node.x,y:node.y,moved:false,version:routeVersion};
});
document.addEventListener('pointermove',e=>{
  if(!drag)return;
  const dx=(e.clientX-drag.startX)*100/zoom,dy=(e.clientY-drag.startY)*100/zoom;
  if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<5)return;
  drag.moved=true;
  drag.x=Math.min(750,Math.max(0,drag.node.x+dx));
  drag.y=Math.min(450,Math.max(0,drag.node.y+dy));
  drag.el.style.left=drag.x+'px';drag.el.style.top=drag.y+'px';
});
document.addEventListener('pointerup',async()=>{
  const moved=drag;drag=null;
  if(!moved?.moved||moved.version!==routeVersion)return;
  suppressNodeClick=true;
  setTimeout(()=>{suppressNodeClick=false;},0);
  try{await update(p=>{const node=p.board.nodes.find(n=>n.id===moved.node.id);node.x=moved.x;node.y=moved.y;});}
  catch(error){redraw();notice(error.message);}
});
document.addEventListener('pointercancel',()=>{if(drag?.moved)redraw();drag=null;});
app.addEventListener('change',async e=>{
  if(e.target.dataset.task===undefined)return;
  const target=e.target;
  try{await update(p=>{p.tasks[Number(target.dataset.task)].done=target.checked;});}
  catch(error){redraw();notice(error.message);}
});
window.addEventListener('hashchange',()=>{selected=null;zoom=100;linking=false;openRoute();window.scrollTo(0,0);});
const passwordField = (label, autocomplete) => '<label>'+label+'<input name="password" type="password" autocomplete="'+autocomplete+'" required '+(autocomplete==='new-password'?'minlength="8"':'')+'></label>';
async function start() {
  const params=new URLSearchParams(location.hash.slice(1));
  const recovery=params.get('recovery_token');
  if(recovery){
    history.replaceState(null,'',location.pathname+location.search);
    publicPanel('Atur ulang kata sandi','Buat kata sandi baru untuk akun ANSEVA.');
    showForm('Kata sandi baru',passwordField('Kata sandi baru','new-password'),async data=>{await recoverPassword(recovery,data.password);dialog.close();location.hash='app';});
    return;
  }
  if(params.has('invite_token')||params.has('confirmation_token')||params.has('access_token')||params.has('email_change_token')){
    try{
      const result=await handleAuthCallback();
      if(result?.type==='invite'&&result.token){
        publicPanel('Aktifkan akun ANSEVA','Pilih kata sandi, lalu buka tautan proyek dari admin.');
        showForm('Buat kata sandi',passwordField('Kata sandi baru','new-password'),async data=>{await acceptInvite(result.token,data.password);dialog.close();location.hash='app';});
        return;
      }
      location.hash='app';
    }catch(error){publicPanel('Aktivasi akun',esc(error.message),anchor('app','Kembali ke workspace','button'));return;}
  }
  await openRoute();
}
start();
