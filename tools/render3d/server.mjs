// Local helper: node tools/render3d/server.mjs <output folder>, then open http://127.0.0.1:8792 and run render('hollow', 300)
import http from 'http'; import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url';
const D=path.dirname(fileURLToPath(import.meta.url)), OUT=process.argv[2]; fs.mkdirSync(OUT,{recursive:true});
http.createServer((q,s)=>{const m=q.url.match(/^\/save\/([a-z_]+\.png)$/); if(q.method==='POST'&&m){const b=[];q.on('data',x=>b.push(x)).on('end',()=>{fs.writeFileSync(path.join(OUT,m[1]),Buffer.concat(b));s.end('ok')});return;}
 const f={'/':'index.html','/scenes.glsl':'scenes.glsl'}[q.url.split('?')[0]]; if(!f){s.statusCode=404;return s.end();} s.setHeader('content-type',f.endsWith('html')?'text/html':'text/plain'); s.end(fs.readFileSync(path.join(D,f)));}).listen(8792,'127.0.0.1');
