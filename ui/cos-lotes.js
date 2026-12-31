/* Copiado del Vestidor con herramientas/cosmeticos.py: los cambios se hacen allá. */
/* Lotes: piezas hechas fuera (por ejemplo con el kit de Antigravity) que se suman al catálogo sin tocar ropa.js ni vivo.js.
   Uso: Vestidor.lote('nombre', ayudas => { pieza({...}); disfraz({...}); conjunto({...}) }). Formato completo en guia/2-formato.md del kit. */
(function(){
'use strict';
const V=window.Vestidor,{PRENDAS,POR,CONJUNTOS,VIVO,ayuda,pintura}=V;
const RANURAS=['cabeza','pasa','posado','hombros','manos','muneca','cuello','pecho','torso','espalda','cola','cintura','piernas','rodillas','medias','pies','hada','aura'];
V.lotes=V.lotes||[];V.RANURAS=RANURAS;
V.lote=function(nombre,f){const L={nombre,piezas:[],conjuntos:[],fallas:[]};V.lotes.push(L);
  const falla=(id,m)=>L.fallas.push([id,m]);
  const colores=(id,cs)=>{if(!Array.isArray(cs)||!cs.length){falla(id,'faltan los colores (cs)');cs=[['Único','#8b93a8']]}
    return cs.map(k=>{const [n,A,D,E]=Array.isArray(k)?k:[k.n,k.A,k.D,k.E];for(const h of [A,D,E])if(h!==undefined&&!/^#[0-9a-f]{6}$/.test(h))falla(id,`color mal escrito «${h}» (usa #rrggbb en minúsculas)`);return {n,P:V.pal(A,D,E),v:A}})};
  const nueva=q=>{if(!/^[a-z][a-z0-9]{2,17}$/.test(q.id||''))falla(q.id||'?','id inválido: de 3 a 18 letras minúsculas o números, sin guiones');
    if(POR[q.id]||(V.OCUPADOS||{})[q.id]){falla(q.id,'ese id ya existe en el catálogo');return false}
    PRENDAS.push(q);POR[q.id]=q;return true};
  const base=q=>({id:q.id,n:q.n,t:q.t,lote:nombre,para:q.para||'nueva',...(q.m&&{m:q.m}),...(q.ini&&{ini:q.ini}),...(q.premio&&{premio:1}),...(q.mano&&{mano:1}),...(q.golpea&&{golpea:1})});
  const pieza=q=>{const d3=typeof q.modelo==='function',pl=typeof q.pinta==='function';
    if(!RANURAS.includes(q.s))falla(q.id,`ranura desconocida «${q.s}»`);if(!d3&&!pl)falla(q.id,'no tiene modelo ni pinta');
    if(!nueva({...base(q),s:q.s,d3,precio:q.precio??(d3?12:2),cs:colores(q.id,q.cs),...(q.tapa&&{tapa:q.tapa}),...(d3&&{vivo:1}),...(pl&&{pinta:q.pinta})}))return;
    if(d3)VIVO[q.id]={n:q.modelo,...(q.s==='cabeza'&&q.casco!==false&&{casco:1}),...(q.oculta&&{oculta:q.oculta})};L.piezas.push(q.id)};
  const disfraz=q=>{for(const k of ['ropa','zapatos'])if(typeof q[k]!=='function')falla(q.id,'al disfraz le falta '+k);const cs=colores(q.id,q.cs);
    const arma=g=>(b,P)=>{const r=g(P);pintura.cose(b,{di:pintura.di(P,r.colores),...r})};
    if(!nueva({...base(q),s:'traje',z:'z'+q.id,d3:false,precio:q.precio??3,cs,pinta:arma(q.ropa)}))return;
    nueva({id:'z'+q.id,s:'pies',n:q.zn||'Zapatos',de:q.id,d3:false,precio:0,cs,pinta:arma(q.zapatos)});L.piezas.push(q.id)};
  const conjunto=q=>{const l={},ajenas=[];/* ajenas: del catálogo, pero sin dibujo en el kit */for(const s in q.piezas||{}){const [id,i]=[].concat(q.piezas[s]),p=POR[id]||(V.OCUPADOS||{})[id];
      if(!p){falla(q.id,`el conjunto pide «${id}», que no existe`);return}if(p.s!==s)falla(q.id,`«${id}» va en «${p.s}», no en «${s}»`);if(p.premio)falla(q.id,`«${id}» es un premio y no se vende`);if(p.cs)l[s]=[id,Math.min(i||0,p.cs.length-1)];else ajenas.push(p)}
    if(CONJUNTOS.some(c=>c.id===q.id)){falla(q.id,'ya hay un conjunto con ese id');return}
    if(l.traje&&!l.pies)l.pies=[POR[l.traje[0]].z,l.traje[1]];const piezas=Object.keys(l).map(s=>POR[l[s][0]]).filter(p=>!p.de).concat(ajenas);
    CONJUNTOS.push({id:q.id,n:q.n,t:q.t,l,lote:nombre,piezas,ajenas,precio:piezas.reduce((a,p)=>a+p.precio,0)});L.conjuntos.push(q.id)};
  try{f({...ayuda,...pintura,pieza,disfraz,conjunto})}catch(x){falla('(archivo)',x.message)}
  return L};
})();

/* El bicho de la beta: no se vende ni se gana solo; lo entrega Samuel a mano (mano: 1). Aprobado el 31 dic 2026. */
Vestidor.lote('betatesters', ({ c, lam, nd, G, S, C, PI, P8, lim, ladr, modelo, pieza }) => {
  // A. El bicho de la beta (ELEGIDO): escarabajo en la cabeza; a ratos pierde la textura
  pieza({ id: 'bichobeta', s: 'cabeza', n: 'El bicho de la beta', premio: 1, mano: 1, m: [32, 48],
    t: 'Encontraste los bugs. Uno se quedó contigo, y todavía falla.',
    cs: [['Celeste', '#46c8f0', '#22306e', '#d8faff'], ['Esmeralda', '#4cd08a', '#14503c', '#e4ffd8'], ['Rubí', '#e8485c', '#4a1630', '#ffe0c0']],
    modelo(P) {
      const caparazon = (k, i, j, w, h) => k === 't' ? (i === 3 ? P.d : (i === 0 || i === 6 || j === 0) ? P.B : (i === 1 || i === 5) && (j === 1 || j === 3) || (i === 2 || i === 4) && j === 4 ? P.E : (i < 3 && j === h - 1) ? P.C : undefined)
        : k === 'b' ? P.d : j === 0 ? P.C : j === h - 1 ? P.d : (i % 3 === 1 ? P.B : undefined);
      // La misma caja sin textura: cuadrícula fucsia y negra de 2×2 píxeles
      const sin = (k, i, j) => ((i >> 1) + (j >> 1)) % 2 ? '#17121c!' : '#f832e8!';
      const arma = falla => {
        const q = cajas => modelo(falla ? cajas.map(j => ({ ...j, c: '#f832e8!', l: 1, p: sin })) : cajas);
        const lamina = m => falla ? modelo([{ ...m, p: (k, i, j, w, h) => m.p(k, i, j, w, h) && sin(k, i, j) }]) : modelo([m]);
        return {
          cuerpo: q([c(-3.5, 0, -4, 7, 3, 6, P.A, caparazon), c(-2.5, 3, -3, 5, 1, 4, P.A, (k, i, j) => k === 't' ? (i === 2 ? P.d : i === 0 || (i === 1 && j === 3) ? P.C : P.B) : P.B)]),
          cabeza: q([c(-2, 0, 2, 4, 3, 2, P.D, { f: ['....', 'E..E', '.dd.'], t: ['CC..', '....'] })]),
          patas: [1, -1].map(x => q([c(x > 0 ? 0 : -2, -1, -.5, 2, 1, 1, P.d), c(x > 0 ? 1 : -2, -2, -.5, 1, 1, 1, P.D)])),
          antenas: [1, -1].map(x => lamina(lam(x > 0 ? 0 : -2, 0, 0, x > 0 ? ['_E', 'D_', 'D_'] : ['E_', '_D', '_D'], 'z', { q: { E: P.E } }))),
        };
      };
      const bien = arma(false), mal = arma(true);
      // Cada 6 s (el mod repite de a 12): parpadea dos veces y se queda sin textura un segundo. Si te golpean, también.
      const falla = e => { if (e.susto < 1) return true; const u = ((e.t % 6) + 6) % 6; return (u > 3.6 && u < 3.72) || (u > 3.9 && u < 4.02) || (u > 4.2 && u < 5.5); };
      const tx = f => e => f(falla(e) ? mal : bien);
      return [nd(null, e => G(0, 9.5 + (e.susto < 1 ? 5 * S(PI * e.susto) : 0), .5, 'y', .22 * S(e.t * .7)), [
        nd(tx(m => m.cuerpo)),
        nd(tx(m => m.cabeza), e => G(0, 0, 0, 'z', .1 * S(e.t * 3) * ladr(e, 5, 1.2))),
        ...[1, -1].map((x, n) => nd(tx(m => m.antenas[n]), e => G(x, 3, 3.5, 'z', x * (.15 + .3 * ladr(e, 3.2, .8, x))))),
        ...[-3, -1, 1].flatMap((z, i) => [1, -1].map((x, n) => nd(tx(m => m.patas[n]), e => G(3.2 * x, 1, z, 'z', -x * .15 + x * .2 * Math.max(0, S(e.t * 9 + i * 2 + x)) * ladr(e, 6, 1.8))))),
      ], { a: 'ca' })];
    } });
});

/* Lote: pompompurin-muffin (versión de estudio)
   Cosméticos inspirados en Pompompurín y Muffin en estilo Minecraft Java. */
Vestidor.lote('pompompurin-muffin', ({ c, lam, item, nd, esp, G, S, C, PI, P8, R0, lim, sua, az, ladr, vai, mira, lados, X0, cola, lluvia, modelo, N12, tela, di, pieza, disfraz, conjunto }) => {

  // 1. Cabeza: Boina marrón clásica con rabito y orejas largas doradas de Pompompurín
  pieza({
    id: 'orejasflan', s: 'cabeza', n: 'Boina de Pompompurín', precio: 14, tapa: 1, m: [31, 44],
    t: 'Boina marrón con rabito arriba y orejas largas amarillas que rebotan al caminar.',
    cs: [
      ['Pompompurín', '#ffda48', '#6e3d26', '#fff2b2'],
      ['Flan tostado', '#ffc83a', '#562c18', '#ffe896'],
      ['Fresa y cacao', '#ffd2dc', '#743648', '#fff4f6'],
    ],
    modelo(P) {
      const borde = c(-4.5, 8, -4.5, 9, 1, 9, P.D, (k, i, j) => {
        if (k === 't' || k === 'b') return P.d;
        return i === 0 || i === 8 ? P.d : undefined;
      }, { inf: 0.25 });
      const copa = c(-5, 9, -5, 10, 2, 10, P.D, (k, i, j) => {
        if (k === 't') {
          if (i === 0 || i === 9 || j === 0 || j === 9) return P.d;
          if ((i === 2 || i === 3) && (j === 2 || j === 3)) return '#8a5234';
          return undefined;
        }
        if (k === 'b') return P.d;
        return j === 1 ? P.d : (i === 0 || i === 9 ? P.d : undefined);
      });
      const rabito = c(-1, 11, -1, 2, 2, 2, P.D, (k, i, j) =>
        k === 't' ? (i === 0 && j === 0 ? '#8a5234' : undefined) : j === 1 ? P.d : undefined);

      const orejaSup = [c(0, -3, -1.5, 2, 3, 3, P.A, (k, i, j) => {
        if (k === 't') return P.C;
        if (k === 'l') return j > 0 && i === 1 ? P.E : undefined;
        return undefined;
      })];
      const orejaInf = [c(0, -3, -1.5, 2, 3, 3, P.A, (k, i, j) => {
        if (k === 'b') return P.B;
        if (k === 'l') return i === 1 && j < 2 ? P.E : undefined;
        return j === 2 && (i === 0 || i === 2) ? P.B : undefined;
      })];
      const lado = (cajas, s) => (s > 0 ? cajas : cajas.map(esp));

      return [
        nd([borde, copa, rabito], null, [1, -1].map(s =>
          nd(lado(orejaSup, s), e => {
            const gesto = sua(ladr(e, 5.5, 0.9, s > 0 ? 0 : 0.15));
            const susto = e.susto < 0.7 ? 0.75 * S(PI * e.susto / 0.7) : 0;
            const paso = 0.24 * e.k * Math.abs(S(e.fase + (s > 0 ? 0 : 0.5)));
            const salto = lim(-e.vy * 0.03, -0.2, 0.6);
            return G(s * 4.5, 8.5, -0.5, 'z', s * (0.18 + gesto * 0.35 + paso + salto + susto));
          }, [
            nd(lado(orejaInf, s), e => {
              const paso = 0.22 * e.k * S(e.fase + (s > 0 ? 0 : PI));
              const salto = lim(-e.vy * 0.025, -0.25, 0.45);
              return G(0, -3, 0, 'z', s * (0.08 + salto) + paso);
            }),
          ])
        ), { a: 'ca' }),
      ];
    },
  });

  // 2. Cabeza (mascota): Pompompurín echadito sobre tu cabeza
  pieza({
    id: 'pomponcabeza', s: 'cabeza', n: 'Pompompurín en la cabeza', precio: 15, tapa: 1, m: [32, 44],
    t: 'Un Pompompurín gordito echado en tu cabeza que mueve sus orejas y agita su colita.',
    cs: [
      ['Pompompurín', '#ffda48', '#6e3d26', '#fff2b2'],
      ['Flan tostado', '#ffc83a', '#562c18', '#ffe896'],
      ['Fresa y cacao', '#ffd2dc', '#743648', '#fff4f6'],
    ],
    modelo(P) {
      const cuerpo = c(-3.5, 8, -3.5, 7, 5, 7, P.A, {
        f: ['.......', '.......', '.K.D.K.', '.......', 'B.....B'],
        k: ['.......', '.......', '.......', '.......', 'BBBBBBB'],
        s: ['.......', '.......', '.......', '.......', 'B.....B'],
        t: ['CCCCCCC', 'C.....C', 'C.....C', 'C.....C', 'C.....C', 'C.....C', 'CCCCCCC'],
        b: ['BBBBBBB', 'BBBBBBB', 'BBBBBBB', 'BBBBBBB', 'BBBBBBB', 'BBBBBBB', 'BBBBBBB'],
        q: { K: '#3b2214' },
      });
      const boina = c(-2.5, 13, -2.5, 5, 1, 5, P.D, (k, i, j) =>
        k === 't' ? (i === 1 && j === 1 ? '#8a5234' : i === 0 || i === 4 || j === 0 || j === 4 ? P.d : undefined) : P.d);
      const rabito = c(-0.5, 14, -0.5, 1, 1, 1, P.D, (k) => (k === 't' ? '#8a5234' : undefined));
      const pataL = c(-3, 8, 3.5, 2, 1, 1, P.A, (k) => (k === 't' ? P.C : k === 'b' ? P.B : undefined));
      const pataR = esp(pataL);
      const oreja = [c(0, -3, -1, 2, 3, 2, P.A, (k, i, j) =>
        k === 't' ? P.C : k === 'b' ? P.B : k === 'l' && j > 0 ? P.E : undefined)];
      const colita = [c(-1, -1, -2, 2, 2, 2, P.A, (k) => (k === 't' ? P.C : k === 'b' ? P.B : undefined))];
      const lado = (cajas, s) => (s > 0 ? cajas : cajas.map(esp));

      return [
        nd([cuerpo, boina, rabito, pataL, pataR], null, [
          ...[1, -1].map(s => nd(lado(oreja, s), e => {
            const gesto = sua(ladr(e, 4.8, 0.8, s > 0 ? 0 : 0.12));
            const susto = e.susto < 0.7 ? 0.7 * S(PI * e.susto / 0.7) : 0;
            const paso = 0.22 * e.k * Math.abs(S(e.fase + (s > 0 ? 0 : 0.4)));
            const salto = lim(-e.vy * 0.025, -0.2, 0.5);
            return G(s * 3.5, 12, 0.5, 'z', s * (0.14 + gesto * 0.32 + paso + salto + susto));
          })),
          nd(colita, e => {
            const feliz = ladr(e, 4.0, 0.9);
            const meneo = feliz > 0 ? 0.45 * S(e.t * 18) * feliz : 0;
            return G(0, 9.5, -3.5, 'y', meneo + 0.28 * e.k * S(e.fase));
          }),
        ], { a: 'ca' }),
      ];
    },
  });

  // 3. Mascota de hombro: Muffin, el hámster gordito con su panecillo
  pieza({
    id: 'hamsterbollo', s: 'posado', n: 'Muffin en el hombro', precio: 14, m: [27, 36],
    t: 'Muffin en tu hombro mordisqueando un panecillo de caramelo; se agacha si te golpean.',
    cs: [
      ['Muffin clásico', '#d99b52', '#fff6e6', '#f294a0'],
      ['Muffin canela', '#c48244', '#fff0d8', '#ee8896'],
      ['Muffin crema', '#e6b87c', '#ffffff', '#f5a4b4'],
    ],
    modelo(P) {
      const cuerpo = c(-4, 0, -2, 5, 5, 4, P.A, {
        f: ['C...C', 'DKDKD', 'EDDDE', 'DDDDD', 'BDDDB'],
        k: ['..C..', '.CAC.', '..B..', '.BAB.', 'BBBBB'],
        s: ['C...', 'D...', 'DD..', 'DDD.', 'dDBB'],
        t: ['..C..', '.CAC.', '.CAC.', '..B..'],
        b: ['BBBBB', 'BDDDB', 'BDDDB', 'BBBBB'],
      });
      const oreja = [c(-1, 0, -0.5, 2, 2, 1, P.A, {
        f: ['CB', 'EB'],
        k: ['CB', 'BB'],
        s: ['C', 'B'],
        t: ['CB'],
        b: ['BB'],
      })];
      const muffin = [c(-1.5, -1, 0, 3, 2, 2, '#ffda48', {
        f: ['mCm', 'dDd'],
        k: ['mmm', 'dDd'],
        s: ['mm', 'dD'],
        t: ['mCm', 'mmm'],
        b: ['ddd', 'ddd'],
        q: { m: '#6e3d26', C: '#8c5436', D: '#ffda48', d: '#d6a428' },
      })];
      const colita = [c(-0.5, 0, -1, 1, 1, 1, P.D, (k) => (k === 'b' ? P.d : undefined))];

      return [
        nd([cuerpo], e => {
          const susto = e.susto < 0.8 ? 0.35 * S(PI * e.susto / 0.8) : 0;
          const salto = lim(-e.vy * 0.015, -0.15, 0.25);
          return G(0, 0, 0, 'x', susto + salto);
        }, [
          nd(oreja, e => G(-3, 5, -0.5, 'z', 0.1 + 0.22 * sua(ladr(e, 4.2, 0.5)) - (e.susto < 0.8 ? 0.35 * S(PI * e.susto / 0.8) : 0))),
          nd(oreja.map(esp), e => G(0, 5, -0.5, 'z', -0.1 - 0.22 * sua(ladr(e, 4.2, 0.5, 0.1)) + (e.susto < 0.8 ? 0.35 * S(PI * e.susto / 0.8) : 0))),
          nd(muffin, e => {
            const muerde = ladr(e, 4.8, 1.1);
            return G(-1.5, 1.5, 2, 'x', muerde > 0 ? 0.26 * S(e.t * 18) * muerde : 0.08 * e.k * S(e.fase));
          }),
          nd(colita, e => G(-1.5, 1, -2, 'y', 0.25 * e.k * S(e.fase) + 0.3 * sua(ladr(e, 4.8, 1.1)) * S(e.t * 12))),
        ], { a: 'sD' }),
      ];
    },
  });

  // 4. Cola: Colita redonda y mullida de Pompompurín con lacito marrón
  pieza({
    id: 'colapompon', s: 'cola', n: 'Colita de Pompompurín', precio: 11, m: [14, 38],
    t: 'Colita amarilla esponjosa con lazo marrón que se sacude feliz cada pocos segundos.',
    cs: [
      ['Pompompurín', '#ffda48', '#6e3d26', '#fff2b2'],
      ['Flan tostado', '#ffc83a', '#562c18', '#ffe896'],
      ['Fresa y cacao', '#ffd2dc', '#743648', '#fff4f6'],
    ],
    modelo(P) {
      const nudo = c(-1.5, -1, -1, 3, 2, 1, P.D, {
        f: ['dEd', 'DdD'],
        k: ['dEd', 'DdD'],
        s: ['d', 'D'],
        t: ['DED'],
        b: ['ddd'],
      });
      const cintaL = [lam(-2.5, -3, -0.5, ['DD', 'dD', '_d'], 'z', { q: { D: P.D, d: P.d } })];
      const cintaR = cintaL.map(esp);
      const pompon = c(-2, -2, -4, 4, 4, 4, P.A, (k, i, j) => {
        if (k === 't') return (i === 1 || i === 2) && (j === 1 || j === 2) ? P.C : undefined;
        if (k === 'b') return P.B;
        return j === 3 && (i === 0 || i === 3) ? P.B : undefined;
      });
      const copete = c(-1.5, -1.5, -5, 3, 3, 1, P.A, {
        f: ['.C.', '...', 'B.B'],
        k: ['.C.', '...', 'B.B'],
        s: ['C', '.', 'B'],
        t: ['CCC'],
        b: ['BBB'],
      });

      return [
        nd([nudo, ...cintaL, ...cintaR], () => G(0, 2.5, -2), [
          nd(null, e => {
            const salto = lim(e.sa * 0.25, 0, 0.4);
            const susto = e.susto < 0.7 ? 0.5 * S(PI * e.susto / 0.7) : 0;
            return G(0, 0, -1, 'x', 0.12 + salto + susto);
          }, [
            nd([pompon, copete], e => {
              const feliz = ladr(e, 4.5, 1.0);
              const meneo = feliz > 0 ? 0.42 * S(e.t * 18) * feliz : 0;
              return G(0, 0, 0, 'y', meneo + 0.25 * e.k * S(e.fase) - e.lat * 0.35);
            }),
          ]),
        ], { a: 'to' }),
      ];
    },
  });

  // 5. Cintura: Cinturón marrón con bolsita de galletas y cucharita de flan
  pieza({
    id: 'cintupostre', s: 'cintura', n: 'Cinturón de flan y cuchara', precio: 12, m: [14, 42],
    t: 'Correa marrón con bolsita de galletas y cucharita de postre que se balancean al andar.',
    cs: [
      ['Pompompurín', '#ffda48', '#6e3d26', '#fff2b2'],
      ['Flan tostado', '#ffc83a', '#562c18', '#ffe896'],
      ['Fresa y cacao', '#ffd2dc', '#743648', '#fff4f6'],
    ],
    modelo(P) {
      const correa = c(-4, 0, -2, 8, 2, 4, P.D, {
        f: ['d..AA..d', 'dd.AA.dd'],
        k: ['dDDDDDDd', 'dddddddd'],
        s: ['dDDd', 'dddd'],
        t: ['dddddddd', 'DDDDDDDD', 'DDDDDDDD', 'dddddddd'],
        b: ['dddddddd', 'dddddddd', 'dddddddd', 'dddddddd'],
      }, { inf: 0.35 });

      const bolsa = [
        c(-1.5, -3.5, 0, 3, 3, 2, P.A, {
          f: ['CCC', '.D.', 'BBB'],
          k: ['CCC', '...', 'BBB'],
          s: ['CC', '..', 'BB'],
          t: ['CCC', 'CCC'],
          b: ['BBB', 'BBB'],
        }),
        c(-1, -0.5, 0, 2, 1, 2, P.D, (k, i) => (i === 0 ? P.d : undefined)),
      ];

      const cuchara = [
        c(-0.5, -4, 0, 1, 4, 1, P.D, (k, i, j) => (j === 0 ? P.A : j === 3 ? P.d : undefined)),
        c(-1, -6, -0.5, 2, 2, 2, P.A, {
          f: ['CC', 'BB'],
          k: ['CC', 'BB'],
          s: ['CC', 'BB'],
          t: ['CC', 'CC'],
          b: ['BB', 'BB'],
        }),
      ];

      return [
        nd([correa], null, [
          nd(bolsa, e => {
            const susto = e.susto < 0.7 ? 0.45 * S(PI * e.susto / 0.7) : 0;
            return G(2.5, 0.5, 2.5, 'x', -0.08 - vai(e, 2.2) * 0.35 - 0.2 * e.k * Math.abs(S(e.fase)) - susto);
          }),
          nd(cuchara, e => {
            const susto = e.susto < 0.7 ? 0.55 * S(e.t * 24) * (1 - e.susto / 0.7) : 0;
            return G(-2.5, 0.5, 2.5, 'z', 0.28 * e.k * S(e.fase) + vai(e, 2.6, 1.2) * 0.3 + susto);
          }),
        ], { a: 'to' }),
      ];
    },
  });

  // 6. Muñeca / en la mano: Taza con flan de caramelo tembloroso y vapor
  pieza({
    id: 'vasofrappe', s: 'muneca', n: 'Flan de caramelo tibio', precio: 11, m: [14, 40],
    t: 'Flan amarillo con caramelo marrón que tiembla al caminar y suelta vapor tibio.',
    cs: [
      ['Flan clásico', '#fff6e6', '#ffda48', '#6e3d26'],
      ['Flan miel', '#fff2dc', '#ffc83a', '#562c18'],
      ['Flan fresa', '#fff4f6', '#ffd2dc', '#743648'],
    ],
    modelo(P, o) {
      const taza = c(-2, -1, -0.5, 4, 4, 4, P.A, {
        f: ['CCCC', '.EE.', '.EE.', 'BBBB'],
        k: ['CCCC', '....', '....', 'BBBB'],
        s: ['CCCC', '.E..', '.E..', 'BBBB'],
        t: ['CCCC', 'C..C', 'C..C', 'CCCC'],
        b: ['BBBB', 'BBBB', 'BBBB', 'BBBB'],
      });
      const asa = c(-0.5, 0, -2.5, 1, 2, 2, P.A, (k, i, j) => (j === 1 ? P.B : P.C));
      const pudin = [
        c(-1.5, 0, -1.5, 3, 2, 3, P.D, {
          f: ['EEE', 'DDD'],
          k: ['EEE', 'DDD'],
          s: ['EEE', 'DDD'],
          t: ['eEe', 'EEE', 'eEe'],
          b: ['ddd', 'ddd', 'ddd'],
        }),
        c(0.5, 1, -0.5, 1, 3, 1, P.E, (k, i, j) => (j === 0 ? P.D : j === 2 ? P.e : undefined), { r: ['z', -22.5, 1, 1, 0] }),
      ];
      const vapor = modelo([lam(-0.5, -0.5, 0, ['W'], 'z', { q: { W: '#fffaf0' } })]);
      const cx = X0(o) / 2 - 0.5;

      return [
        nd([taza, asa], e => G(cx, -9.5, 3.5, 'x', -0.06 + 0.1 * e.k * S(e.fase)), [
          nd(pudin, e => {
            const susto = e.susto < 0.8 ? 0.32 * S(e.t * 22) * (1 - e.susto / 0.8) : 0;
            const gesto = ladr(e, 5.2, 0.8) * 0.18 * S(e.t * 16);
            return G(0, 3, 1.5, 'z', 0.16 * e.k * S(e.fase * 2) + gesto + susto);
          }),
          lluvia(vapor, 4, 0.32, (i, f, v, e) => {
            const cuantos = e.susto < 1.2 ? 4 : 3;
            if (i >= cuantos) return null;
            const dx = (az(i * 4.3 + v * 1.7) - 0.5) * 2.4;
            const dz = (az(i * 7.1 + v * 2.3) - 0.5) * 2.4;
            return [dx, 5.5 + f * 5.5, 1.5 + dz, 0];
          }, { a: 'hD', cara: 1, brillo: 0.4 }),
        ], { a: 'hD' }),
      ];
    },
  });

  // 7. Disfraz completo: Pijama / enterizo amarillo sólido de Pompompurín + pantuflas
  disfraz({
    id: 'tbollero', n: 'Pijama de Pompompurín', zn: 'Pantuflas de perrito', precio: 4,
    t: 'Enterizo amarillo vivo con barriguita crema, cuello marrón y pantuflas mullidas.',
    cs: [
      ['Pompompurín', '#ffda48', '#6e3d26', '#fff2b2'],
      ['Flan tostado', '#ffc83a', '#562c18', '#ffe896'],
      ['Fresa y cacao', '#ffd2dc', '#743648', '#fff4f6'],
    ],
    ropa() {
      return {
        to: {
          liso: 1,
          f: [
            'AAssssAA',
            'ADDssDDA',
            'AAdDDdAA',
            'AAEEEEAA',
            'AEEEEEAA',
            'AEEEEEAA',
            'AEEEEEAA',
            'AEEEEEAA',
            'AAEEEEAA',
            'AAAAAAAA',
            'AAAAAAAA',
            'aAAAAAAa',
          ],
          k: [
            'AADDDDAA',
            'AAdDDdAA',
            'AAAAAAAA',
            'AAAAAAAA',
            'AAAAAAAA',
            'AAAAAAAA',
            'AADDDDAA',
            'AAAAAAAA',
            'AAAAAAAA',
            'AAAAAAAA',
            'AAAAAAAA',
            'aAAAAAAa',
          ],
          s: [
            'AAAA',
            'ADDA',
            'AAAA',
            'AAAA',
            'AAAA',
            'AAAA',
            'ADDA',
            'AAAA',
            'AAAA',
            'AAAA',
            'AAAA',
            'aAAa',
          ],
        },
        to1: {
          liso: 1,
          f: [
            '........',
            '.DD..DD.',
            '..dDDd..',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
          ],
          k: [
            '..DDDD..',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
            '........',
          ],
        },
        br: {
          liso: 1,
          v: N12(['AAAA', 7], ['DDDD', 1], ['ssss', 4]),
          o: N12(['AAAA', 7], ['lDDD', 1], ['ssss', 4]),
        },
        br1: {
          liso: 1,
          v: N12(['....', 7], ['DDDD', 1], ['....', 4]),
        },
        pi: {
          liso: 1,
          f: N12(['AAAA', 8], ['DDDD', 1], ['EEEE', 3]),
          o: N12(['AAAA', 8], ['DDDD', 1], ['EEEE', 3]),
          v: N12(['AAAA', 8], ['DDDD', 1], ['EEEE', 3]),
        },
      };
    },
    zapatos: () => ({
      pi: {
        liso: 1,
        f: N12(['....', 8], ['DDDD', 1], ['AAAA', 2], ['dddd', 1]),
        v: N12(['....', 8], ['dDDd', 1], ['AAAA', 2], ['dddd', 1]),
      },
      pi1: {
        liso: 1,
        f: N12(['....', 9], ['.DD.', 1], ['.ll.', 1], ['....', 1]),
      },
    }),
  });

  // 8. Conjunto: Pompompurín y Muffin
  conjunto({
    id: 'bollero', n: 'Pompompurín y Muffin',
    t: 'Perrito amarillo fan del flan de caramelo con su amigo Muffin en el hombro.',
    piezas: {
      traje: ['tbollero', 0],
      cabeza: ['orejasflan', 0],
      posado: ['hamsterbollo', 0],
      cola: ['colapompon', 0],
      cintura: ['cintupostre', 0],
      muneca: ['vasofrappe', 0],
    },
  });

});

/* Uniformes de Oxxo, Tambo y Bembos (31 dic 2026, publicados con el sí de Samuel). Un lote por marca: el launcher arma sus colecciones con el nombre del lote. */
(function(){
'use strict';
const kit = A => {
  const { c, lam, nd, G, S, modelo, di, pieza } = A;
  /* Letras de 5 de alto */
  const L = { O: ['XXX','X.X','X.X','X.X','XXX'], X: ['X.X','X.X','.X.','X.X','X.X'], T: ['XXX','.X.','.X.','.X.','.X.'],
    A: ['XXX','X.X','XXX','X.X','X.X'], M: ['X...X','XX.XX','X.X.X','X...X','X...X'], B: ['XX.','X.X','XX.','X.X','XX.'],
    E: ['XXX','X..','XX.','X..','XXX'], S: ['XXX','X..','XXX','..X','XXX'], '+': ['...','.X.','XXX','.X.','...'] };
  const palabra = t => [0,1,2,3,4].map(j => [...t].map(ch => L[ch][j]).join('.'));
  /* Letrero que flota al lado: una caja con el nombre por delante y por detrás */
  const letrero = (id, nombre, texto, cs, borde, frase) => {
    const m = palabra(texto), w = m[0].length + 4, h = 9;
    pieza({ id, s: 'hada', n: nombre, precio: 14, m: [28, 80], t: frase, cs,
      modelo(P) {
        const cara = (k, i, j) => {
          if (k === 't') return tono(P.A, i < w / 3 ? -3 : -2); if (k === 'b') return tono(P.A, 4); if (k === 'l' || k === 'r') return tono(P.A, j < 3 ? 1 : j < 6 ? 2 : 3);
          if (i === 0 || j === 0 || i === w - 1 || j === h - 1) { const b = borde(P).slice(0, 7); return tono(b, j === 0 ? -2 : j === h - 1 ? 2 : i === 0 ? -1 : i === w - 1 ? 1 : 0); }
          const v = m[j - 2] && m[j - 2][i - 2];
          if (v === 'X') return tono(P.D, j < 4 ? -1 : j < 6 ? 0 : 1) + '!';
          const s = m[j - 3] && m[j - 3][i - 3] === 'X' ? 2 : 0; /* sombra de la letra */
          const luz = j === 1 ? -2 : j === 2 ? -1 : j === h - 2 ? 2 : j >= h - 4 ? 1 : 0;
          return tono(P.A, luz + s + (i === 1 || i === w - 2 ? 1 : 0)) + '!';
        };
        const cuerpo = modelo([c(-w / 2, 0, -.5, w, h, 1, P.A, cara)]);
        return [nd(cuerpo, e => G(-9 - w / 2, 22 + Math.round(S(e.t * 1.3) * 2) / 2, -5, 'y', .2 + .08 * S(e.t * .5)), [], { a: 'cu' })];
      } });
  };
  /* Sombreado pintado a mano: cada píxel del uniforme lleva su tono. La luz cae de arriba y la sombra tira a violeta.
     0 es el color base; - aclara y + oscurece. Con «!» el vestidor no vuelve a sombrearlo. */
  const mez = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const oscuro = h => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16) < 250; /* en lo casi negro la luz va muy suave */
  const tono = (hex, n) => n < 0 ? mez(hex, oscuro(hex) ? '#8a8fc4' : '#fff2cc', -n * (oscuro(hex) ? .07 : .11)) : mez(hex, '#1c0d3c', n * .13);
  const filas = t => t.trim().split(/\s+/).map(l => [...l].map(ch => ch === '.' ? 0 : ch >= 'a' ? -(ch.charCodeAt(0) - 96) : +ch));
  const MASCARA = {
    to: { f: filas(`3b....b3 1ab33ba1 1ba11ab1 1baa..12 1.a...12 11....12 22111222 1.....12 21.11.12 12....21 23211232 11233211`),
          k: filas(`31aaaa13 1ab..ba1 1aa1.aa1 1a.1..a1 1..1...1 11.1..11 1..1..11 12.1..21 21.....2 12.11.21 22111122 11233211`),
          s: filas(`1aa2 1a.2 1..2 2..2 2.12 2.12 2112 21.2 2.12 2212 3223 2222`) },
    br: { f: filas(`ba.1 aa.1 ..12 2233 ba.1 a.12 a.12 ..12 ..12 .112 .112 1223`), o: filas(`baa. aa.. .1.1 2222 ba.. a..1 a..1 ...1 ...1 .1.1 1111 1222`),
          k: filas(`ab.1 aa.1 .112 2233 a..1 ..12 ..12 ..12 .112 .112 1112 1223`), x: filas(`1122 1122 2223 3333 1122 1122 1122 1122 1122 2222 2223 2233`) },
    pi: { f: filas(`2113 2112 1.12 1.12 1a.2 1a.2 21.3 1.12 1.12 1.12 2123 2233`), o: filas(`1..1 1..1 1..1 1..1 1..1 1..1 1.12 1..1 1..1 1..1 1112 1222`),
          k: filas(`2112 1..2 1..2 1..2 1..2 2113 1..2 1..2 1..2 1.12 2223 2333`), x: filas(`2233 1223 1223 1223 1223 1223 2223 1223 1223 2223 2233 3333`) },
  };
  const vestir = d => {
    const di = d.di, nuevas = new Map(); let n = 0x4e00;
    const pinta = (letra, nivel) => {
      let v = di[letra]; if (v === undefined) return letra; /* piel y huecos, tal cual */
      const hex = v.slice(0, 7), q = v[7];
      if (letra === 'E') nivel = Math.min(nivel, 0); /* el blanco de los logos no se sombrea: si no, no se leen */
      const base = q === '+' ? -1 : q === '-' ? 1 : q === '=' ? 2 : 0, k = hex + (base + nivel);
      if (!nuevas.has(k)) { const ch = String.fromCharCode(n++); di[ch] = tono(hex, Math.max(-3, Math.min(5, base + nivel))) + '!'; nuevas.set(k, ch); }
      return nuevas.get(k);
    };
    const cara = (esp, parte, c) => {
      const r = esp[c] || esp.v; if (!r) return undefined;
      const m = MASCARA[parte][c];
      return (i, j) => { const l = typeof r === 'function' ? r(i, j, c) : r[j] && r[j][i]; return !l || l === '.' ? l : pinta(l, m[j][i]); };
    };
    const out = { di };
    for (const [clave, parte] of [['to', 'to'], ['br', 'br'], ['pi', 'pi'], ['to1', 'to'], ['br1', 'br'], ['pi1', 'pi']]) {
      if (!d[clave]) continue;
      const o = { liso: 1 };
      for (const c of parte === 'to' ? ['f', 'k', 's'] : ['f', 'k', 'o', 'x']) { const f = cara(d[clave], parte, c); if (f) o[c] = f; }
      o.t = pinta(d[clave].t || 'A', -1);
      out[clave] = o;
    }
    return out;
  };

  return { letrero, tono, vestir };
};
const tienda = (nombre, f) => Vestidor.lote(nombre, A => f({ ...A, ...kit(A) }));

tienda('oxxo', ({ c, lam, nd, G, S, C, PI, lim, ladr, modelo, N12, di, pieza, disfraz, conjunto, X0, letrero, tono, vestir }) => {
  /* ───────── OXXO ───────── */
  disfraz({ id: 'toxxo', n: 'Oxxo', zn: 'Zapatos de turno', precio: 12, t: 'Polo rojo de tienda con su franja blanca y amarilla, y pantalón negro.',
    cs: [['Clásico', '#d21f2b', '#ffc520', '#f4f5f8'], ['Guinda', '#a81a30', '#ffc520', '#f4f5f8'], ['Turno noche', '#6e1420', '#e8a818', '#dfe2ec']],
    ropa: P => vestir({ di: di(P),
      to: { liso: 1, f: ['DAassaAD', 'AADssDAA', 'AAADDDDD', 'AAAAEAEA', 'AAAADDDD', 'AAAAAAAA', 'EEEEDDDD', 'AAAAAAAA', 'AaAAAAaA', 'AAaAAaAA', 'KKKYYKKK', 'KKKKKKKK'],
        k: ['DDDDDDDD', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'EEEEDDDD', 'AAAAAAAA', 'AaAAAAaA', 'AAaAAaAA', 'KKKKKKKK', 'KKKKKKKK'],
        s: N12(['AAAA', 6], ['EEEE', 1], ['AAAA', 3], ['KKKK', 2]) },
      to1: { f: ['DD....DD', '.DD..DD.'], k: ['DDDDDDDD'], s: ['DDDD'] },
      br: { v: N12(['AAAA', 3], ['aaaa', 1], ['DDDD', 1], ['ssss', 7]) }, br1: { v: N12(['....', 4], ['DDDD', 1]) },
      pi: { liso: 1, f: N12(['KKKK', 5], ['KkKK', 2], ['KKKK', 5]), v: N12(['KKKK', 10], ['kkkk', 2]) } }),
    zapatos: P => vestir({ di: di(P), pi: { v: N12(['....', 10], ['KKKK', 1], ['kkkk', 1]) }, pi1: { v: N12(['....', 10], ['KKKK', 1], ['kkkk', 1]) } }) });
  pieza({ id: 'fotocheck', s: 'pecho', n: 'Fotocheck y pin', precio: 5, m: [20, 52], t: 'El fotocheck con tu foto y el pin redondo amarillo. Se mueve al caminar.',
    cs: [['Oxxo', '#f4f5f8', '#d21f2b', '#ffc520'], ['Tambo', '#f4f5f8', '#7c2a9a', '#ffd21e'], ['Bembos', '#f4f5f8', '#1c46c8', '#ffd21e']],
    modelo(P) {
      const carne = modelo([lam(0, -3, 0, ['DDD', 'AsA', 'AsA', 'BBA'], 'z', { q: { s: '#c98a68' } })]);
      const pin = modelo([lam(0, -3, 0, ['EE', 'Ee'], 'z', { q: {} })]);
      return [nd(carne, e => G(-3.5, 9, 2.6, 'z', .08 * e.k * S(e.fase)), [], { a: 'to' }),
        nd(pin, e => G(1, 5, 2.6), [], { a: 'to' })];
    } });
  letrero('lretoxxo', 'Letrero OXXO', 'OXXO', [['Rojo', '#d21f2b', '#ffffff', '#ffc520'], ['Guinda', '#a81a30', '#ffffff', '#ffc520'], ['Turno noche', '#3a1830', '#ffe9a0', '#d21f2b']],
    P => P.E + '!', 'El letrero de la tienda, encendido, flotando a tu lado.');
  conjunto({ id: 'coxxo', n: 'Turno en Oxxo', t: '«¿Desea redondear?»', piezas: { traje: ['toxxo', 0], pecho: ['fotocheck', 0], hada: ['lretoxxo', 0] } });
});

tienda('tambo', ({ c, lam, nd, G, S, C, PI, lim, ladr, modelo, N12, di, pieza, disfraz, conjunto, X0, letrero, tono, vestir }) => {
  /* ───────── TAMBO ───────── */
  disfraz({ id: 'ttambo', n: 'Tambo', zn: 'Zapatillas de turno', precio: 12, t: 'Polo morado, mandil negro con el nombre y su etiqueta.',
    cs: [['Morado', '#7a2496', '#ffd21e', '#f4f5f8'], ['Magenta', '#b01884', '#ffd21e', '#f4f5f8'], ['Mandil rojo', '#7a2496', '#ffd21e', '#f4f5f8']],
    ropa: P => { const M = { M: '#33313f', N: '#33313f-' }; return vestir({ di: di(P, M),
      to: { liso: 1, f: ['AAassaAA', 'AMAssAMA', 'AMAAAAMA', 'AMMMMMMA', 'MMMMMMMM', 'MEEMEMEM', 'MEMEEEME', 'MMMMMMMM', 'MMEEEMMM', 'MMMMMMMM', 'MMMMMMMM', 'MMMMMMMM'],
        k: ['AAAAAAAA', 'AMAAAAMA', 'AAMAAMAA', 'AAAMMAAA', 'AAAMMAAA', 'AAMAAMAA', 'AMAAAAMA', 'MMMMMMMM', 'AAAMMAAA', 'AAMAAMAA', 'KKKKKKKK', 'KKKKKKKK'],
        s: N12(['AAAA', 7], ['MMMM', 1], ['AAAA', 2], ['KKKK', 2]) },
      to1: { f: ['A......A'], k: ['AAAAAAAA'], s: ['AAAA'] },
      br: { v: N12(['AAAA', 3], ['aaaa', 1], ['DDDD', 1], ['ssss', 7]) },
      pi: { liso: 1, f: N12(['MMMM', 4], ['NNNN', 1], ['KKKK', 7]), v: N12(['KKKK', 10], ['kkkk', 2]) } }); },
    zapatos: P => vestir({ di: di(P), pi: { v: N12(['....', 10], ['KKKK', 1], ['WWWW', 1]) }, pi1: { v: N12(['....', 10], ['KKKK', 1], ['wwww', 1]) } }) });
  pieza({ id: 'hotdogmano', s: 'muneca', n: 'Hot dog de la casa', precio: 5, m: [16, 52], t: 'Un hot dog recién armado en la mano, todavía humeando.',
    cs: [['Clásico', '#e0a04c', '#b23a2c', '#ffd21e'], ['Picante', '#e0a04c', '#8a1c1c', '#7ac23a'], ['Pan de ajonjolí', '#c98636', '#b23a2c', '#fff0c0']],
    modelo(P) {
      const pan = (k, i, j, w, h) => {
        if (k === 't') return i === 1 ? tono(P.A, 3) : tono(P.A, (i + j) % 3 === 0 ? -3 : -1);
        if (k === 'b') return tono(P.A, 3);
        return tono(P.A, [-1, 0, 2][j] + (i === 0 || i === w - 1 ? 1 : 0));
      };
      const sal = (k, i, j) => k === 't' ? ((i + (j % 2)) % 2 ? tono(P.E, -1) : tono(P.D, -1)) : tono(P.D, j % 3 === 0 ? 0 : 2);
      const m = modelo([c(-1.5, 0, -3, 3, 3, 6, P.A, pan), c(-.5, 3, -3.5, 1, 1, 7, P.D, sal)]);
      const humo = modelo([lam(0, 0, 0, ['W_', '_W'], 'z')]);
      return [nd(m, e => G(X0({}) / 2 - .5, -10.5, 2.5), [nd(humo, e => G(-1, 5 + Math.floor((e.t * 3) % 4), 0), [], { alfa: .6 })], { a: 'hD' })];
    } });
  letrero('lretambo', 'Letrero TAMBO+', 'TAMBO+', [['Amarillo', '#ffd21e', '#a0188c', '#a0188c'], ['Morado', '#7a2496', '#ffd21e', '#ffd21e'], ['Magenta', '#b01884', '#ffffff', '#ffd21e']],
    P => P.E, 'El letrero amarillo de la tienda, flotando a tu lado.');
  conjunto({ id: 'ctambo', n: 'Turno en Tambo', t: 'Atiende, arma el hot dog y repone a la vez.', piezas: { traje: ['ttambo', 0], muneca: ['hotdogmano', 0], hada: ['lretambo', 0] } });
});

tienda('bembos', ({ c, lam, nd, G, S, C, PI, lim, ladr, modelo, N12, di, pieza, disfraz, conjunto, X0, letrero, tono, vestir }) => {
  /* ───────── BEMBOS ───────── */
  disfraz({ id: 'tbembos', n: 'Bembos', zn: 'Zapatillas de cocina', precio: 12, t: 'Polo azul con vivos amarillos, la B en el pecho y jean.',
    cs: [['Clásico', '#1b47c4', '#ffd21e', '#f4f5f8'], ['Azul oscuro', '#16307e', '#ffd21e', '#f4f5f8'], ['Encargado', '#565a68', '#ffd21e', '#f4f5f8']],
    ropa: P => vestir({ di: di(P, { R: '#e0262e', J: '#4a72b0', j: '#4a72b0-', I: '#4a72b0+' }),
      to: { liso: 1, f: ['DAassaAD', 'AADssDAA', 'AAAaAAAA', 'AAAAAEEA', 'AAAAAEAE', 'AAAAAEEA', 'AAAAAEAE', 'AAAAAEER', 'AAAAAAAA', 'AaAAAAaA', 'KKKGGKKK', 'JJJJjJJJ'],
        k: ['DDDDDDDD', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AAEEEEAA', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AAAAAAAA', 'AaAAAAaA', 'KKKKKKKK', 'JJJJjJJJ'],
        s: N12(['AAAA', 10], ['KKKK', 1], ['JJJJ', 1]) },
      to1: { f: ['DD....DD', '.DD..DD.'], k: ['DDDDDDDD'], s: ['DDDD'] },
      br: { v: N12(['AAAA', 3], ['DDDD', 1], ['aaaa', 1], ['ssss', 7]) }, br1: { v: N12(['....', 3], ['DDDD', 1]) },
      pi: { liso: 1, f: ['JIJJ', 'IJJJ', 'JJJj', 'JIJJ', 'JIIJ', 'JJJJ', 'jJJj', 'JIJJ', 'JIJJ', 'JJJJ', 'jjjj', 'jjjj'], v: N12(['JJJj', 6], ['jJJJ', 1], ['JJJj', 3], ['jjjj', 2]) } }),
    zapatos: P => vestir({ di: di(P), pi: { v: N12(['....', 10], ['KKKK', 1], ['kkkk', 1]) }, pi1: { v: N12(['....', 10], ['KKKK', 1], ['kkkk', 1]) } }) });
  pieza({ id: 'bandejabembos', s: 'muneca', n: 'Bandeja con combo', precio: 14, m: [16, 56], t: 'La bandeja con hamburguesa, papas y gaseosa. Da hambre.',
    cs: [['Roja', '#d22630', '#1b47c4', '#ffd21e'], ['Azul', '#1b47c4', '#d22630', '#ffd21e'], ['Negra', '#2a2934', '#1b47c4', '#ffd21e']],
    modelo(P) {
      const lados = (k, i, w) => (i === 0 ? -1 : i === w - 1 ? 1 : 0);
      const burger = (k, i, j, w) => {
        if (k === 't') return (i + j * 2) % 5 === 1 ? '#fbe0a8' : tono('#e89c42', i === 0 || j === 0 ? -2 : i === 3 || j === 3 ? 1 : -1);
        if (k === 'b') return '#8a4a24';
        return tono(['#eca044', '#56aa36', '#6e3422', '#c87e36'][j], lados(k, i, w) + (j === 1 && i % 2 ? 1 : 0));
      };
      const papas = (k, i, j, w) => k === 't' ? (i + j) % 2 ? '#ffe680' : '#f0b428' : j === 0 ? (i % 2 ? '#ffe072' : '#d89018') : tono(P.A, lados(k, i, w) + (j === 2 ? 2 : 0));
      const vaso = (k, i, j, w) => k === 't' ? (i === 1 && j === 0 ? '#8a90a8' : '#f4f6fc') : tono(j === 0 ? '#e8ecf4' : j === 2 ? P.E.slice(0, 7) : P.D.slice(0, 7), lados(k, i, w) + (j === 3 ? 2 : 0));
      const fuente = (k, i, j, w, h) => {
        if (k === 'b') return tono(P.A, 4);
        if (k !== 't') return tono(P.A, 2);
        if (i === 0 || j === 0) return tono(P.A, -2); if (i === w - 1 || j === h - 1) return tono(P.A, 0);
        return tono(P.A, i === 1 || j === 1 ? 3 : 1); /* fondo hundido */
      };
      const m = modelo([c(-5, 0, -3, 10, 1, 6, P.A, fuente),
        c(-4, 1, -2, 4, 4, 4, '#e0983e', burger), c(1, 1, 0, 2, 3, 2, P.A, papas), c(2, 1, -3, 2, 4, 2, P.D, vaso)]);
      return [nd(m, e => G(X0({}) / 2 - .5, -10, 3.5), [], { a: 'hD' })];
    } });
  letrero('lrebembos', 'Letrero BEMBOS', 'BEMBOS', [['Azul', '#1b47c4', '#ffffff', '#ffd21e'], ['Rojo', '#d22630', '#ffffff', '#ffd21e'], ['Amarillo', '#ffd21e', '#1b47c4', '#1b47c4']],
    P => P.E, 'El letrero de la hamburguesería, flotando a tu lado.');
  conjunto({ id: 'cbembos', n: 'Turno en Bembos', t: 'Sale un combo. ¿Con todas las cremas?', piezas: { traje: ['tbembos', 0], muneca: ['bandejabembos', 0], hada: ['lrebembos', 0] } });
});
})();
