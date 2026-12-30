/* Copiado del Vestidor con herramientas/cosmeticos.py: los cambios se hacen allá. */
/* Motor del vestidor: el muñeco con prendas pintadas, materiales vivos (shaders), piezas 3D animadas y armadura que se deshace.
   WebGL sin librerías. Unidades: 1 = un píxel de la skin. Frente = +z, suelo = 0. Todo va en cuadritos: cada texel es su propia cara. */
(function(){
'use strict';
const {MATE,COMUN}=window.Vestidor;
const VS=`precision highp float;attribute vec3 p,n,k;attribute vec2 u;uniform mat4 m,v;uniform vec3 inf,org,ojo;uniform float T,def,ext,claro;uniform vec3 amb,bri,bor;varying vec3 lu;varying vec2 t;varying float l,x;varying vec3 o,N,oj,kk;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 q=p*inf,P=p+org,C=k+org;x=0.;
if(def==1.){q.xz*=1.+.06*sin(T*3.4);q.y*=1.-.035*sin(T*3.4);}
if(def==2.){float r=floor(C.y*.7),j=floor(T*5.),s=h(vec3(r,j,3.)),ac=step(.8,h(vec3(floor(T*1.2),5.,1.)));if(s>.94)q.x+=sign(s-.97)*ac;}
if(def==3.){float a=h(C+3.),b=h(C+11.),am=smoothstep(-3.,8.,C.x*.9+(C.y-16.)*.12+(a-.5)*7.+sin(T*.7)*3.);if(b<am*.85){float f=fract(T*(.22+.2*a)+a*5.);f=max(0.,f*1.35-.35);x=f;vec3 c=k*inf;q+=vec3(f*(5.+7.*a)+sin(f*7.+a*9.)*1.2,f*(4.+12.*b),sin(f*6.+b*20.)*3.*f);}}
vec4 w4=m*vec4(q,1.);vec3 w=normalize(mat3(m)*n);l=.66+.2*w.y+.26*max(0.,dot(w,normalize(vec3(-.45,.5,.75))));lu=vec3(l);if(ext>.5){float y=.6+.22*w.y+.34*max(0.,dot(w,normalize(vec3(-.4,.45,.8))));lu=mix(y*amb+bri*(.7+.22*w.y),vec3(y*1.06),claro)+bor*max(0.,dot(w,normalize(vec3(.75,.35,-.55))));}t=u;o=p;kk=k;N=n;oj=(ojo-m[3].xyz)*mat3(m)/dot(m[0].xyz,m[0].xyz);gl_Position=v*w4;}`;
const FS=k=>{const q=MATE[k];return `precision highp float;uniform sampler2D s,msk;uniform float capa,brillo,alfa,dis,Tr,rej,gol,aura,conm,fr,fase,inv;uniform vec3 tinte,A,D,E,b0,b1,org;varying vec3 lu;varying vec2 t;varying float l,x;varying vec3 o,N,oj,kk;
${COMUN}
void main(){float T=floor(Tr*12.)/12.;vec4 tx=texture2D(s,t),mk=texture2D(msk,t);if(capa>.5&&tx.a<.1)discard;vec3 c=tx.rgb;float g=brillo,a=capa>.5?tx.a:1.;
if(conm>.5&&mk.b>.3){float w=.5+.5*sin((o.y+org.y)*.42-T*4.2+(mk.b>.7?2.:0.));c=mix(c*.55,mix(c,vec3(1),.35),w*w);g=1.;}
${q?`if(conm<.5||mk.r>.5){vec3 q=kk,B=q+org,V=normalize(oj-q);float nv=clamp(dot(V,N),.22,1.),L=conm>.5?mk.g:dot(tx.rgb,vec3(.3,.59,.11));bool ojos=conm>.5&&org.y>25.&&mk.g>.90&&N.z>.5;a=1.;${q.s}c=floor(c*10.+.5)/10.;if(ojos){c=vec3(1);g=1.;a=1.;}}`:''}
vec3 r=c*mix(lu,vec3(1),g);if(rej>.5){vec3 d=abs(o-kk)*(1.-step(.38,abs(N)));if(max(d.x,max(d.y,d.z))>.45)r=mix(r,vec3(.02,.03,.08),.55);}
if(dis>0.){vec2 q=floor(t*64.);float h=floor(fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453)*8.)/8.;if(h<dis)discard;if(h<dis+.125)r=vec3(.3,.94,1.);}
gl_FragColor=vec4(min(mix(r,vec3(1.,.15,.15),tinte.x),1.),a*alfa);}`};
const por=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let f=0;f<4;f++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+f]*b[c*4+k];o[c*4+f]=s}return o};
const M=(...l)=>l.reduce(por);
const mover=(x,y,z)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]);
const escala=(x,y=x,z=x)=>new Float32Array([x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]);
const girar=(e,a)=>{const c=Math.cos(a),s=Math.sin(a);return new Float32Array(e==='x'?[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]:e==='y'?[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]:[c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1])};
// Pose: mueve a (x,y,z), gira z, y, x y opcionalmente escala
const pose=(x,y,z,rx=0,ry=0,rz=0,s=1)=>{let m=mover(x,y,z);if(rz)m=por(m,girar('z',rz));if(ry)m=por(m,girar('y',ry));if(rx)m=por(m,girar('x',rx));if(s!==1)m=por(m,escala(s));return m};
const lente=(fov,asp,n,f)=>{const t=1/Math.tan(fov/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])};
// Las seis caras de una caja: a y b arriba, c y e abajo, vistas desde fuera
const caras=(X,Y,Z,x,y,z)=>({r:[[-1,0,0],[X,y,Z],[X,y,z],[X,Y,Z],[X,Y,z]],l:[[1,0,0],[x,y,z],[x,y,Z],[x,Y,z],[x,Y,Z]],t:[[0,1,0],[X,y,Z],[x,y,Z],[X,y,z],[x,y,z]],b:[[0,-1,0],[X,Y,z],[x,Y,z],[X,Y,Z],[x,Y,Z]],f:[[0,0,1],[X,y,z],[x,y,z],[X,Y,z],[x,Y,z]],k:[[0,0,-1],[x,y,Z],[X,y,Z],[x,Y,Z],[X,Y,Z]]});
const PASO=11;
// Una cara en cuadritos: cada texel lleva su centro (k) y toma su color exacto. si(i,j) decide cuáles
function cara(o,q,x1,y1,w,h,tam,volteada,si){const n=q[0],[,A,B,C]=q,mz=(i,j,d)=>A[d]+(B[d]-A[d])*i/w+(C[d]-A[d])*j/h;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(si&&!si(i,j))continue;const u=(x1+i+.5)/tam,v=(y1+(volteada?h-1-j:j)+.5)/tam,k=[0,1,2].map(d=>mz(i+.5,j+.5,d)-n[d]*.5);
    for(const [a,b] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]])o.push(mz(i+a,j+b,0),mz(i+a,j+b,1),mz(i+a,j+b,2),n[0],n[1],n[2],u,v,k[0],k[1],k[2])}}
// Dónde está cada parte en la skin: base, segunda capa, ancho, alto, fondo
const PARTES={ca:[0,0,32,0,8,8,8],to:[16,16,16,32,8,12,4],bD:[40,16,40,32,4,12,4],bI:[32,48,48,48,4,12,4],pD:[0,16,0,32,4,12,4],pI:[16,48,0,48,4,12,4]};
const CENTRO={ca:[0,28,0],to:[0,18,0],bD:[-6,18,0],bI:[6,18,0],pD:[-2,6,0],pI:[2,6,0]};
function zona(parte,capa,c,fino){const p=PARTES[parte],w=fino&&parte[0]==='b'?3:p[4],h=p[5],d=p[6],u=p[capa*2],v=p[capa*2+1];
  return {r:[u,v+d,d,h],f:[u+d,v+d,w,h],l:[u+d+w,v+d,d,h],k:[u+2*d+w,v+d,w,h],t:[u+d,v,w,d],b:[u+d+w,v,w,d]}[c]}
const medidas=(parte,fino)=>{const p=PARTES[parte];return [fino&&parte[0]==='b'?3:p[4],p[5],p[6]]};
function cajaSkin(parte,capa,fino,si){const [w,h,d]=medidas(parte,fino),o=[],q=caras(-w/2,-h/2,-d/2,w/2,h/2,d/2);
  for(const k in q){const z=zona(parte,capa,k,fino);cara(o,q[k],z[0],z[1],z[2],z[3],64,k==='b',si&&((i,j)=>{const f=q[k];return si([0,1,2].map(e=>f[1][e]+(f[2][e]-f[1][e])*(i+.5)/z[2]+(f[3][e]-f[1][e])*(j+.5)/z[3]))}))}return o}
const lienzo=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
/* ---- Reglas de la casa (guias/prompt-estilo-minecraft.md) ----
   1 píxel = 1 unidad = 1/16 de bloque en todo. Medidas enteras, giros en pasos de 22,5° sobre un solo eje, nada se escala.
   Lo que incumpla queda anotado en Vestidor.avisos. */
const avisos=[],avisa=m=>{if(avisos.length<400&&!avisos.includes(m))avisos.push(m)},ent=v=>Math.abs(v-Math.round(v))<1e-6;
const rgb3=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hx=l=>'#'+l.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const ruido=(a,b,c)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s)};
/* Volumen pintado: claro arriba, oscuro abajo y en los bordes; la sombra se va al violeta y la luz al cálido (o al celeste si el color es frío) */
const tintas=new Map();
function tinta(h,t){t=Math.round(t*2)/2;if(!t)return h;const id=h+t;if(!tintas.has(id)){const c=rgb3(h),lu=(c[0]*.3+c[1]*.59+c[2]*.11)/255,k=t<0?Math.min(.52,-t*(lu>.72?.2:.19)):Math.min(.42,t*.17),d=t<0?(c[0]>180&&c[1]>c[0]*.62&&c[2]<c[1]*.62?[118,44,18]:lu>.72?[104,110,176]:[26,12,52]):(c[0]>=c[2]?[255,236,178]:[232,250,255]);tintas.set(id,hx(c.map((v,i)=>v+(d[i]-v)*k))+h.slice(7))}return tintas.get(id)}
function nivel(c,i,j,w,h,s){const m=ruido(i>>1,j>>1,s)<.25?-.6:0;if(c==='b')return -2;if(c==='t')return (w>2&&h>2&&Math.min(i,j,w-1-i,h-1-j)===0?.4:1)+m;
  const y=(j+(ruido(i>>1,j,s+3)-.5)*1.4)/Math.max(1,h-1);let t=h<2?0:y<.14?1.4:y<.38?.6:y<.66?0:y<.88?-.9:-1.7;if(w>2&&(i===0||i===w-1))t-=.6;if(c==='k')t-=.3;return (h<4?t*.6:t)+m}
/* Modelo de cajas. Cada una: {b:[x,y,z,X,Y,Z], c:color, p:(cara,x,y,ancho,alto)=>color|null|undefined, r:[eje,grados,x,y,z], l:liso, inf:inflado de capa sobre capa, sep:[x,y,z] separación de una lámina}.
   Un color que termina en «!» no se sombrea. Si una medida es 0, es una lámina (una sola cara, se ve por los dos lados). sp:[filas] = dibujo con grosor, como un ítem en la mano. */
function modelo(cajas){const T=128,c=lienzo(T),x=c.getContext('2d'),v=[],ini=[],b0=[1e9,1e9,1e9],b1=[-1e9,-1e9,-1e9];let px=0,py=0,alto=0,num=0;
  const sitio=(w,h)=>{if(px+w>T){px=0;py+=alto;alto=0}const r=[px,py];px+=w;alto=Math.max(alto,h);if(py+alto>T)avisa('textura llena');return r};
  for(const j of cajas){num++;ini.push(v.length);const b=j.b,D=[0,1,2].map(i=>b[i+3]-b[i]),plano=D.indexOf(0);
    if(!D.every(ent))avisa('medida no entera '+b);if(!b.every(q=>ent(q*2)))avisa('posición fuera de la cuadrícula '+b);if(j.r&&!ent(j.r[1]/22.5))avisa('giro ilegal '+j.r);
    const g=(j.inf||0)+(plano<0?(num-1)*.012:0),s=j.sep||O0,B=b.map((q,i)=>q+(i<3?-g:g)+s[i%3]),q=caras(...B),[dx,dy,dz]=D.map(Math.round),t={r:[dz,dy],l:[dz,dy],f:[dx,dy],k:[dx,dy],t:[dx,dz],b:[dx,dz]};
    let R=null;if(j.r){const [e,gr,ox,oy,oz]=j.r,m=M(mover(ox,oy,oz),girar(e,gr*Math.PI/180),mover(-ox,-oy,-oz));R=l=>l.map((a,i)=>[0,1,2].map(n=>m[n]*a[0]+m[4+n]*a[1]+m[8+n]*a[2]+(i?m[12+n]:0)))}
    const pon=(cr,w,h,f)=>{const [ax,ay]=sitio(w,h),vacio=new Set();for(let a=0;a<w;a++)for(let e=0;e<h;e++){let k=f(a,e);if(k){x.fillStyle=k;x.fillRect(ax+a,ay+e,1,1)}else vacio.add(a+e*w)}
      if(vacio.size===w*h)return;const C=R?R(cr):cr;for(const p of C.slice(1))for(let i=0;i<3;i++){b0[i]=Math.min(b0[i],p[i]);b1[i]=Math.max(b1[i],p[i])}cara(v,C,ax,ay,w,h,T,false,vacio.size?(a,e)=>!vacio.has(a+e*w):null)};
    const color=(k,a,e,w,h)=>{let s=j.p?j.p(k,a,e,w,h):undefined;if(s===undefined)s=j.c;if(!s)return null;if(s.endsWith('!'))return s.slice(0,-1);return j.l||plano>=0||j.sp?s:tinta(s,nivel(k,a,e,w,h,num*7+k.charCodeAt(0)))};
    if(j.sp){const ex=D[2]===j.sp[0].length&&j.lado,W=j.sp[0].length,H=j.sp.length,hay=(a,e)=>a>=0&&e>=0&&a<W&&e<H&&j.sp[e][a]!=='_',cc=(a,e)=>color('f',a,e,W,H);
      if(ex){pon(q.l,W,H,cc);pon(q.r,W,H,(a,e)=>cc(W-1-a,e))}else{pon(q.f,W,H,cc);pon(q.k,W,H,(a,e)=>cc(W-1-a,e))}
      for(let e=0;e<H;e++)for(let a=0;a<W;a++){if(!hay(a,e))continue;const h=tinta(cc(a,e),-1),Y=B[4]-e,o=ex?caras(B[0],Y-1,B[5]-a-1,B[3],Y,B[5]-a):caras(B[0]+a,Y-1,B[2],B[0]+a+1,Y,B[5]),G=ex?dx:dz;
        for(const [n,da,de] of ex?[['f',-1,0],['k',1,0],['t',0,-1],['b',0,1]]:[['r',-1,0],['l',1,0],['t',0,-1],['b',0,1]])if(!hay(a+da,e+de)){const v2=n==='t'||n==='b',w=v2?(ex?G:1):G,hh=v2?(ex?1:G):1;pon(o[n],w,hh,()=>h)}}
      continue}
    for(const k of plano<0?'rltbfk':'ltf'[plano]){const [w,h]=t[k];pon(q[k],w,h,(a,e)=>color(k,a,e,w,h))}}
  return {v,c,b0,b1,cajas:num,ini}}
const hex=new Map(),rgb=h=>{if(!hex.has(h))hex.set(h,[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255));return hex.get(h)};
const BL='#ffffff',U0=[1,1,1],O0=[0,0,0];


function Motor(canvas,opciones={}){
  const gl=opciones.gl||canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:!!opciones.fija});if(!gl)return null;
  gl.enable(gl.DEPTH_TEST);const mezcla=add=>add?gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE):gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.BLEND);mezcla();
  const UN=['m','v','capa','brillo','alfa','dis','tinte','T','Tr','rej','def','inf','org','ojo','gol','aura','conm','fr','fase','inv','A','D','E','b0','b1','s','msk','ext','claro','amb','bri','bor'],AT=['p','n','u','k'];
  const progs={};let pr=null,cam=null,ojo=null,TT=0,GG=0,RJ=0,EX=null;AT.forEach((k,i)=>gl.enableVertexAttribArray(i));
  function usa(k){k=k||'';let g=progs[k];if(!g){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS(k)]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error('shader '+k+': '+gl.getShaderInfoLog(h));gl.attachShader(p,h)}
      AT.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);g=progs[k]={p,U:{},cua:-1};for(const u of UN)g.U[u]=gl.getUniformLocation(p,u);gl.useProgram(p);gl.uniform1i(g.U.s,0);gl.uniform1i(g.U.msk,1);pr=g}
    if(pr!==g){pr=g;gl.useProgram(g.p)}if(g.cua!==cam){g.cua=cam;gl.uniformMatrix4fv(g.U.v,false,cam);gl.uniform3fv(g.U.ojo,ojo);gl.uniform1f(g.U.T,TT);gl.uniform1f(g.U.Tr,TT);gl.uniform1f(g.U.rej,RJ);gl.uniform1f(g.U.gol,GG);gl.uniform1f(g.U.ext,EX?1:0);if(EX){gl.uniform1f(g.U.claro,EX.claro);gl.uniform3fv(g.U.amb,EX.amb);gl.uniform3fv(g.U.bri,EX.bri);gl.uniform3fv(g.U.bor,EX.bor)}}return g.U}
  const textura=c=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);return t};
  const malla=v=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);return {b,n:v.length/PASO}};
  const guardados=new Map(),subir=m=>{let g=guardados.get(m);if(!g){g=Object.assign(malla(m.v),{t:textura(m.c)});guardados.set(m,g)}return g};
  const mallas={},dela=(k,c,f)=>mallas[k+c+f]||(mallas[k+c+f]=malla(cajaSkin(k,c,f)));
  // La cabeza en ocho cubos, para poder girarla por capas
  let cubitos=null;const octavos=()=>cubitos||(cubitos=[0,1,2,3,4,5,6,7].map(i=>[0,1].map(c=>malla(cajaSkin('ca',c,0,p=>(p[0]>0)===!!(i&1)&&(p[1]>0)===!!(i&2)&&(p[2]>0)===!!(i&4))))));
  const infla=(k,f,g)=>medidas(k,f).map(d=>1+2*g/d);
  const tCapas=new WeakMap(),tCapa=c=>{if(!tCapas.has(c))tCapas.set(c,textura(c));return tCapas.get(c)};
  let tArm=null,mat=null;const piel=lienzo(64),tPiel=textura(piel),tMsk=textura(piel);
  function pinta(g,t,m,o={}){const U=usa(o.mat);gl.bindBuffer(gl.ARRAY_BUFFER,g.b);[[3,0],[3,12],[2,24],[3,32]].forEach(([n,d],i)=>gl.vertexAttribPointer(i,n,gl.FLOAT,false,PASO*4,d));
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tMsk);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.uniform1f(U.capa,o.capa??1);gl.uniform1f(U.brillo,o.brillo||0);gl.uniform1f(U.alfa,o.alfa??1);gl.uniform1f(U.dis,o.dis||0);gl.uniform3f(U.tinte,o.tinte||0,0,0);gl.uniform1f(U.conm,o.conm||0);gl.uniform1f(U.def,o.def||0);gl.uniform3fv(U.inf,o.inf||U0);gl.uniform3fv(U.org,o.org||O0);
    if(o.mat){const P=o.P||{};gl.uniform3fv(U.A,rgb((P.A||BL).slice(0,7)));gl.uniform3fv(U.D,rgb((P.D||BL).slice(0,7)));gl.uniform3fv(U.E,rgb((P.E||BL).slice(0,7)));gl.uniform1f(U.aura,o.aura||0);gl.uniform1f(U.fr,o.fr||.35);gl.uniform1f(U.fase,o.fase||0);gl.uniform1f(U.inv,o.inv||0);gl.uniform3fv(U.b0,o.b0||O0);gl.uniform3fv(U.b1,o.b1||U0)}
    if(Array.isArray(m))for(const k of m){gl.uniformMatrix4fv(U.m,false,k);gl.drawArrays(gl.TRIANGLES,0,g.n)}else{gl.uniformMatrix4fv(U.m,false,m);gl.drawArrays(gl.TRIANGLES,0,g.n)}}
  /* Nodo de una pieza viva: {c:modelo|(e)=>modelo, f:(e)=>matriz, h:[hijos], mat, P, brillo, alfa, add, ver:(e)=>bool, varios:(e)=>[matrices]} */
  const tarde=[];
  let turno=0;/* cada parte se dibuja un pelo más cerca que la anterior: dos caras en el mismo plano ya no parpadean */
  function nodo(n,m,e,ti){if(n.ver&&!n.ver(e))return;gl.enable(gl.POLYGON_OFFSET_FILL);turno=turno%60+1;gl.polygonOffset(-.01*turno,-3*turno);if(n.f)m=por(m,n.f(e));const c=typeof n.c==='function'?n.c(e):n.c;
    if(c){const q=subir(c),o={tinte:n.brillo||n.mat?0:ti,brillo:n.brillo||0,mat:n.mat,P:n.P,alfa:typeof n.alfa==='function'?n.alfa(e):n.alfa,fr:n.fr,fase:n.fase,inv:n.inv,b0:n.b0||c.b0,b1:n.b1||c.b1,org:n.org},l=n.varios?n.varios(e).map(k=>{const r=por(m,k);if(n.cara){r[0]=r[5]=r[10]=EX?EX.s:1;r[1]=r[2]=r[4]=r[6]=r[8]=r[9]=0}return r}):[m];
      if(n.add||(o.alfa??1)<1||n.tarde)tarde.push([q,l,o,n.add]);else if(l.length)pinta(q,q.t,l,o)}
    if(n.h)for(const k of n.h)nodo(k,m,e,ti)}
  const sube=(t,c)=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)};
  let ultima=null;
  return {
    // c = skin compuesta; lleva c.mascara (dónde va el material y qué brilla) y c.material {id,P}
    piel(c){if(c===ultima)return;ultima=c;const x=piel.getContext('2d');x.clearRect(0,0,64,64);x.drawImage(c,0,0);sube(tPiel,piel);if(c.mascara)sube(tMsk,c.mascara);mat=c.material||null;mat&&(mat.m=MATE[mat.id])},
    armadura(a,b){tArm=[textura(a),textura(b)]},
    /* e: {t, rumbo, alto, lejos, picado, fino, camina, saluda, golpe, dis, sube(y del salto), vy, lat(rezago al girar), cabezas, brazos, capas, vivos:[{a,...}], oculta:[partes], suelo, cx} */
    dibuja(e){const an=canvas.width,al=canvas.height,f=e.fino?1:0,pic=e.picado??.14;EX=e.ext||null;if(EX){pr=null;for(let i=0;i<8;i++)i<4?gl.enableVertexAttribArray(i):gl.disableVertexAttribArray(i);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);mezcla()}else{gl.viewport(0,0,an,al);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
      cam=M(lente(.5,an/al,5,400),mover(e.cx||0,0,-e.lejos),girar('x',pic),mover(0,-e.alto,0));ojo=[0,e.alto+e.lejos*Math.sin(pic),e.lejos*Math.cos(pic)];if(EX){cam=new Float32Array(EX.pv);ojo=EX.ojo}TT=e.t||0;GG=e.golpe||0;RJ=e.rejilla?1:0;tarde.length=0;
      const t=TT,base=EX?EX.base:girar('y',e.rumbo),k=e.camina||0,sa=e.sube||0,vy=e.vy||0,aire=Math.min(1,sa/3),paso=Math.sin(t*7.5)*.75*k*(1-aire),resp=(Math.cos(t*1.8)*.05+.05)*(1-k)+aire*.35,va=Math.sin(t*1.34)*.05*(1-k)+paso*.8,s=e.saluda||0,g=e.golpe||0,ti=g*.45;
      const def=mat&&mat.m.def||0,cuerpo=EX?EX.cuerpo:M(base,mover(0,Math.abs(Math.cos(t*7.5))*.5*k+sa,-g*1.5),girar('x',-g*.12)),torso=M(cuerpo,mover(0,12,0)),ex=f?.5:1;
      const P=EX?{to:M(EX.Q.to,mover(0,6,0)),ca:M(EX.Q.ca,mover(0,4,0)),bD:M(EX.Q.bD,mover(-ex,-4,0)),bI:M(EX.Q.bI,mover(ex,-4,0)),pD:M(EX.Q.pD,mover(0,-6,0)),pI:M(EX.Q.pI,mover(0,-6,0))}:{to:M(torso,mover(0,6,0)),ca:M(torso,mover(0,12,0),girar('y',Math.sin(t*.53)*.22*(e.quieta?0:1)),girar('x',Math.sin(t*.37)*.07),mover(0,4,0)),
        bD:M(torso,mover(-5,10,0),girar('x',va),girar('z',-resp),mover(-ex,-4,0)),bI:M(torso,mover(5,10,0),girar('x',-va*(1-s)),girar('z',resp*(1-s)+s*(2.6+Math.sin(t*9)*.35)),mover(ex,-4,0)),
        pD:M(cuerpo,mover(-1.95,12,0),girar('x',-paso-aire*.35),mover(0,-6,0)),pI:M(cuerpo,mover(1.95,12,0),girar('x',paso+aire*.25),mover(0,-6,0))};
      // Dónde se enganchan las piezas vivas
      const AN={ca:()=>M(P.ca,mover(0,-4,0)),to:()=>M(P.to,mover(0,-6,0)),hD:()=>M(P.bD,mover(ex,4,0),escala(-1,1,1)),hI:()=>M(P.bI,mover(-ex,4,0)),sD:()=>M(P.to,mover(-5-ex,6,0)),sI:()=>M(P.to,mover(5+ex,6,0)),
        pD:()=>M(P.pD,mover(0,-6,0)),pI:()=>M(P.pI,mover(0,-6,0)),mu:()=>base,cu:()=>cuerpo,vi:()=>M(mover(cuerpo[12],cuerpo[13],cuerpo[14]),escala(EX?EX.s:1))};
      const cubos=e.dis==null&&e.cubos,fuera=new Set((e.oculta||[]).filter(n=>n!=='ca'||cubos)),E={...e,t,k,paso,g,vy,sa,lat:e.lat||0,susto:e.susto??9,P,fase:t*7.5,noche:e.noche};
      if(e.suelo){const q=subir(e.suelo);pinta(q,q.t,base)}
      turno=0;const vivos=e.vivos||[];for(const n of vivos)if(!n.luego)nodo(n,AN[n.a](),E,ti);gl.disable(gl.POLYGON_OFFSET_FILL);
      if(!e.soloVivos){const tr=mat&&mat.m.tr,o1=(n,c,x={})=>Object.assign({capa:c,tinte:ti,conm:1,def,org:CENTRO[n],inf:c?infla(n,f,n==='ca'?.5:.25):U0,mat:mat?mat.id:'',P:mat&&mat.P},x);
        const cuerpoEntero=x=>{for(const c of [0,1])for(const n in P)if(!fuera.has(n))pinta(dela(n,c,f),tPiel,P[n],o1(n,c,x))};
        if(tr){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);cuerpoEntero();gl.cullFace(gl.FRONT);cuerpoEntero();gl.cullFace(gl.BACK);gl.disable(gl.CULL_FACE)}else cuerpoEntero();
        if(mat&&mat.m.ex){for(const n in P)if(!fuera.has(n))pinta(dela(n,0,f),tPiel,M(P[n],mover(0,.7,0)),o1(n,0,{inf:infla(n,f,1),aura:1}))}
        if(cubos){const l=octavos(),ms=cubos(E);for(let i=0;i<8;i++)for(const c of [0,1])pinta(l[i][c],tPiel,M(P.ca,ms[i]),o1('ca',c))}}
      // Prendas con volumen: usan la capa de la armadura, así que al golpe dejan su lugar a la de verdad
      if(e.dis==null)for(const m of e.capas||[])for(const n of m.partes)if(!fuera.has(n))pinta(dela(n,0,0),tCapa(m.c),P[n],{tinte:ti,inf:infla(n,0,m.g===2?.5:1)});
      if(e.dis!=null&&tArm)for(const [c,l] of [[2,['to','pD','pI']],[1,['ca','to','bD','bI','pD','pI']]])for(const n of l)pinta(dela(n,0,0),tArm[c-1],P[n],{dis:e.dis,tinte:ti,inf:infla(n,0,c===2?.5:1)});
      for(const n of vivos)if(n.luego)nodo(n,AN[n.a](),E,ti);gl.disable(gl.POLYGON_OFFSET_FILL);
      if(tarde.length){gl.depthMask(false);for(const [q,l,o,add] of tarde){mezcla(add);pinta(q,q.t,l,o)}mezcla();gl.depthMask(true)}
      if(EX){gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0)}},
    fin(){const x=gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}
  };
}
Object.assign(window.Vestidor,{Motor,modelo,lienzo,zona,PARTES,mover,girar,escala,pose,mult:M,avisos,tinta});
})();
