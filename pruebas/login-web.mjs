// Web de mentira para LoginPrueba.cs, con el identidad.mjs de verdad (ERDM_Web/tools).   Correr: node login-web.mjs <ruta de identidad.mjs>
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {pathToFileURL} from 'node:url';
const {create}=await import(pathToFileURL(path.resolve(process.argv[2])).href);
const datos=path.join(os.tmpdir(),'login-web'); fs.rmSync(datos,{recursive:true,force:true}); fs.mkdirSync(datos);
let tokens={}, vinc={}, quien='d1', jug={d1:'Samuel_1'}, modo='ok', codigos=0, log=[];
const bad=(s,c,m)=>Object.assign(new Error(m),{s,c}); const send=(r,s,o)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(o));};
const json=q=>new Promise(k=>{let t='';q.on('data',d=>t+=d);q.on('end',()=>k(t?JSON.parse(t):{}));});
const id=create({datos,clavePlugin:'clave-larga-123',jugadorDe:async d=>jug[d]?{nombre:jug[d]}:null,log:()=>{},launcherVivo:x=>x in tokens});
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x'),p=u.pathname;log.push(q.method+' '+p);try{
 if(p==='/ctl'){const b=await json(q);if(b.quien)quien=b.quien;if(b.modo)modo=b.modo;if(b.jug)Object.assign(jug,b.jug);if(b.revocar)tokens={};if(b.confirmar)for(const s in vinc)vinc[s]=1;const l=log;if(b.limpia)log=[];return send(r,200,{log:l,llaves:(fs.existsSync(datos+'/identidad.json')?JSON.parse(fs.readFileSync(datos+'/identidad.json')).llaves:{}),datos:fs.existsSync(datos+'/identidad.json')?JSON.parse(fs.readFileSync(datos+'/identidad.json')).nombres:{}});}
 if(modo==='caida')return send(r,503,{}); if(modo==='sin')throw bad(404,'not_found','no');
 const t=/^Bearer (.+)$/.exec(q.headers.authorization||'')?.[1], yo=t&&tokens[t]; if(p==='/api/v1/launcher/vincular'&&q.method==='POST'){const s='s'+(++codigos);vinc[s]=0;return send(r,200,{codigo:'ABC'+codigos,secreto:s,url:'/vincular?c=ABC'+codigos});}
 if(p==='/api/v1/launcher/estado'){const s=(await json(q)).secreto;if(!vinc[s])return send(r,200,{estado:'pendiente'});const k='t'+Math.random();tokens[k]=quien;return send(r,200,{estado:'listo',token:k,jugador:{nombre:'Discord '+quien}});}
 if(t&&!yo)throw bad(401,'unauthorized','no');
 if(p==='/api/v1/launcher/vincular'){delete tokens[t];return send(r,200,{});}
 if(p.startsWith('/api/v1/identidad/'))return await id.route(q,r,p,q.method,{send,json,bad,u:yo?{id:yo,name:yo,launcher:t}:null});
 if(p==='/api/v1/cosmeticos/tienda')return send(r,200,{venta:false}); if(p==='/api/v1/cosmeticos/yo')return send(r,200,{mios:[]});
 throw bad(404,'not_found','no');
}catch(e){send(r,e.s||500,{error:{code:e.c||'x',message:e.message}});}}).listen(8791,'127.0.0.1',()=>console.log('ok'));
