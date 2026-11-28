import {cp, mkdir, rm} from 'node:fs/promises';
import {build} from 'esbuild';
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
for(const file of ['index.html','style.css','logo.webp']){
  await cp('src/'+file,'dist/'+file);
}
await build({entryPoints:['src/app.js'],outfile:'dist/app.js',bundle:true,format:'esm',platform:'browser',target:'es2022'});
