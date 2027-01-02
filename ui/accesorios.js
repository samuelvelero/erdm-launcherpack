/* Accesorios: la pestaña de Personalizar donde te pruebas las piezas del Vestidor.
   El catálogo viene de cos-ropa.js y cos-vivo.js (herramientas/cosmeticos.py lo trae); aquí solo está cómo se eligen.
     Accesorios.look(cuenta)     lo que lleva esa cuenta en este equipo (nada, mientras no se vendan): { ranura: [pieza, color] }
     Accesorios.abrir(cuenta) / Accesorios.cerrar() */
(function () {
'use strict';
var K = window.Vestidor, Mundo = null, $ = function (i) { return document.getElementById(i); }, quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Piezas del Vestidor que Samuel todavía no aprueba: no salen aquí hasta que lo haga
var FALTAN = { loro: 1, pantuflas: 1 };
// Mientras no estén a la venta solo se prueban: nada queda puesto al salir de Personalizar ni al cerrar el launcher.
// Empieza cerrada siempre; solo la abre el server (conexion.js llama a vender)
var VENTA = false;
var MENU = {skin:'000001100000000011110000000111111000001111111100000001100000000001100000000001100000000000000000110000000011110000000011111111111111111111111111',cabeza:'000000000000011111111110011111111110011111111110011001100110011001100110011111111110011111111110011100001110011111111110011111111110000000000000',cara:'000000000000000000000000001100001100001100001100001100001100000000000000000000000000110000000011011000000110001111111100000011110000000000000000',brazos:'000000000000011100001110011100001110011100001110011100001110011100001110011100001110011100001110011100001110011100001110011100001110000000000000',conj:'001110011100001010010100000111111000000000000000111110011111111110011111000000000000011110011110011110011110011110011110011110011110011110011110',traje:'000011110000000011110000000011110000001111111100001111111100001111111100001111111100001111111100000011110000000011110000000011110000000011110000',torso:'000000000000011100001110111111111111111111111111111111111111110111111011000111111000000111111000000111111000000111111000000111111000000000000000',piernas:'000000000000001111111100001111111100001111111100001111111100001110011100001110011100001110011100001110011100001110011100001110011100000000000000',pies:'000000000000001111100000001111100000001111100000001111100000001111110000001111111100001111111110001111111110000000000000001111111110000000000000',hada:'000001100000000001100000000011110000000011110000111111111111011111111110001111111100000111111000001111111100001110011100011100001110011000000110',eventos:'001100001100001100001100111111111111111111111111000000000000111111111111100110011001100110011001111111111111100110011111100110011111111111111111',looks:'000011100000000010110000000000110000000001100000000001100000000011110000000110011000001100001100011000000110110000000011111111111111000000000000'};
// Cada parte: nombre, ranuras y dónde mira la cámara [altura en bloques, cuánto se acerca]; sin eso, cuerpo entero
var PARTES = [['todo', 'Todo', []], ['cabeza', 'Cabeza', ['cabeza'], [1.62, .66]], ['cara', 'Cara', ['cara3', 'ojos', 'cara'], [1.62, .5]], ['brazos', 'Brazos', ['posado', 'hombros', 'manos', 'muneca'], [1.12, .84]], ['torso', 'Torso', ['pecho', 'cuello', 'torso', 'espalda', 'cola'], [1.12, .7]], ['piernas', 'Piernas', ['piernas', 'cintura', 'rodillas'], [.62, .66]], ['pies', 'Pies', ['medias', 'pies'], [.35, .58]], ['piel', 'Tu piel', ['material']], ['hada', 'Alrededor', ['aura', 'pasa', 'hada'], [.95, 1.3]], ['traje', 'Disfraces', ['traje']], ['conj', 'Conjuntos', []]];
MENU.todo = '000000000000011110011110011110011110011110011110011110011110000000000000000000000000011110011110011110011110011110011110011110011110000000000000';
MENU.piel = '000001100000000011110000000111111000000111111000001111111100011111111110011111111110011011111110011001111110001101111100001111111100000011110000'; // una gota
MENU.ofertas = '000000000000011100000110010100001100011100011000000000110000000001100000000011000000000110000000001100011100011000010100110000011100000000000000';
MENU.gustos = '000000000000011100001110111110011111111111111111111111111111111111111111011111111110001111111100000111111000000011110000000001100000000000000000';
var RANURAS = PARTES.reduce(function (a, p) { return a.concat(p[2]); }, []);
var SEC = { cara3: 'En la cara', ojos: 'Ojos', cara: 'Pintado', posado: 'Sobre el hombro', hombros: 'Hombros', manos: 'Manos', muneca: 'Muñeca', cuello: 'Cuello', pecho: 'En el pecho', torso: 'Prendas', espalda: 'En la espalda', cola: 'Cola', aura: 'Te rodea', pasa: 'Te está pasando', hada: 'Te siguen', cintura: 'Cintura y rodillas', rodillas: 'Cintura y rodillas', piernas: 'Pantalones', medias: 'Medias', pies: 'Zapatos' };
var GRUPO = [['Viven en ti',/^(gatito|pulpo|hongos|bosquecito|capibara|cuy|rana|ayudante|minigato)$/],['Otra silueta',/^(rubik|llamas|nano|calabaza|tele|pecera|zorro|nigromante|astas|cuernoroto|melena|casasalto)$/],['Oficios',/^(chef|escafandra|apicultor|astronomo|astronauta)$/]];
var MINI = {conj:[18.5,76],traje:[14.5,58],aura:[17.5,92],pecho:[19.5,24],espalda:[18.5,42],cola:[11,44],skin:[17,72],material:[17,72],cabeza:[29.5,34],pasa:[32,56],ojos:[28,27],cara:[27.5,27],cara3:[27,25],brazos:[18,46],hombros:[21.5,37],posado:[26.6,33],torso:[18,37],cuello:[20,31],manos:[13.5,44],muneca:[14.5,32],piernas:[6,33],cintura:[10.5,34],rodillas:[5.5,31],medias:[4,24],pies:[3.2,23],hada:[17.5,30],looks:[17,80]};
function seccion(q) { var g = q.s === 'cabeza' && GRUPO.filter(function (x) { return x[1].test(q.id); })[0]; return g ? g[0] : q.s === 'cabeza' ? 'Gorros y más' : SEC[q.s] || ''; }
function nuevo(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function icono(k, D) { var n = Math.sqrt(D.length), d = ''; D.split('').forEach(function (b, i) { if (b === '1') d += 'M' + i % n + ' ' + (i / n | 0) + 'h1v1h-1z'; }); return '<svg class="ui-icon" viewBox="0 0 ' + n + ' ' + n + '" width="' + k + '" height="' + k + '" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>'; }
var IC = { lupa: '0111000010001000100010001000100001111000000011000000011000000010', corazon: '0110110011111110111111101111111001111100001110000001000000000000', bien: '0000000000000001000000111000011011001100011110000011000000000000', astro: '0001000000010000001110001111111001111100011111000110110001000100', abajo: '0000000000000000110000110110011000111100000110000000000000000000', arriba: '0000000000011000001111000110011011000011000000000000000000000000', chico: '1101101111011011000000001101101111011011000000001101101111011011', nada: '0011110001000110100011011001100110110001111000010110001000111100', cerrar: '1100001111100111011111100011110000111100011111101110011111000011', deshacer: '0010000001100000111111000110001000100010000000100000010000111000', dado: '1111111110000001101001011000000110000001101001011000000111111111', mas: '0001100000011000000110001111111111111111000110000001100000011000', pies: '0000000001100000011000000110000001111000011111100111111100000000' };
function copia(o) { return JSON.parse(JSON.stringify(o)); }

// ---------- Lo que lleva cada cuenta, guardado en este equipo ----------
var quiereHoy = false, cargado = false, memoria = {}, cuenta = null, L = {}, parte = 'todo', ranura = null, antes = [], previa = false, quiere = null; // pestaña a la que saltar en cuanto tenga contenido
function leer(id, k) { try { return JSON.parse(localStorage.getItem(k + '-' + id)) || memoria[k + id]; } catch (e) { return memoria[k + id]; } }
function guardar(id, k, v) { memoria[k + id] = v; try { localStorage.setItem(k + '-' + id, JSON.stringify(v)); } catch (e) {} }
// Un look guardado puede traer piezas que ya se retiraron o cambiaron de sitio
function sano(l) { var r = {}; for (var s in l || {}) { var x = l[s]; if (Array.isArray(x) && K.POR[x[0]] && s !== 'skin' && !FALTAN[x[0]]) r[s] = [x[0], Math.min(Math.max(0, x[1] | 0), K.POR[x[0]].cs.length - 1)]; } return K.alDia(r); }
function look(id) { var l = K && VENTA ? sano(leer(id, 'look')) : {}; for (var s in l) if (window.Tienda && Tienda.sobra(K.POR[l[s][0]])) delete l[s]; return l; }
function anota() { if (VENTA) { guardar(cuenta, 'look', L); if (window.Conexion) Conexion.puesto(true); } }
function igual(a, b) { return RANURAS.every(function (r) { return JSON.stringify(a[r] || 0) === JSON.stringify(b[r] || 0); }); }
function lleva(c) { return c.piezas.every(function (q) { return L[q.s] && L[q.s][0] === q.id; }); }

// ---------- Miniaturas: un segundo motor chico que las dibuja de a pocas ----------
var LADO = 176, lienzo, mini = null, hechas = {}, espera = [], vivas = [], turno = 0, reloj = 0, ms = 16, previo = 0, corre = false, ojos = null;
function hazLienzo() { var c = document.createElement('canvas'); c.width = c.height = LADO; return c; }
function retrata(o, t) {
  if (!o.piel) o.piel = K.componer(o.look, o.fino, o.base || Mundo.piel); mini.piel(o.piel); if (!o.partes) o.partes = K.partes3d(o.look, o.fino);
  var c = o.cam || MINI[o.s], ids = Object.keys(o.look).map(function (s) { return o.look[s][0]; }).join(' '), e = { t: t, mini: 1, quieta: 1, rumbo: /^(espalda|cola)$/.test(o.s) ? Math.PI + .55 : o.s === 'pies' ? .65 : .42, alto: c[0], lejos: c[1], picado: o.s === 'pies' ? .3 : .12, fino: o.fino, cx: c[2] != null ? c[2] : o.s === 'posado' ? 6 : /huna|farol|reloj/.test(ids) ? 5 : /yeso|cangrejo/.test(ids) ? -4 : 0 };
  for (var k in o.partes) e[k] = o.partes[k]; mini.dibuja(e);
}
function miniatura(s, l, clave, cam, anima, base, fino) {
  var c = hazLienzo(), o; c.setAttribute('aria-hidden', 'true'); if (!mini) return c; o = hechas[clave];
  if (!o) { o = hechas[clave] = { s: s, look: l, cam: cam, base: base, fino: base ? !!fino : !!l.skin && Mundo.esFino, l: [c], c: null }; espera.push(o); } else if (o.c) c.getContext('2d').drawImage(o.c, 0, 0); else o.l.push(c);
  c.o = o; if (anima && !quieto) vivas.push(c); if (ojos) ojos.observe(c); return c;
}
function estampa(c) { var x = c.getContext('2d'); x.clearRect(0, 0, LADO, LADO); x.drawImage(lienzo, 0, 0); }
function cuadro(a) {
  if (!corre) return; requestAnimationFrame(cuadro); var dt = Math.min(80, a - (previo || a)); previo = a; if (document.hidden || !mini) return; reloj += dt / 1000; ms = ms * .95 + dt * .05;
  var fin = performance.now() + 7; while (espera.length && performance.now() < fin) { var i = espera.findIndex(function (o) { return o.l.some(function (c) { return c.isConnected && !c.fuera; }); }), o = espera.splice(i < 0 ? 0 : i, 1)[0]; retrata(o, 2.4); o.c = hazLienzo(); estampa(o.c); o.l.forEach(estampa); o.l = []; }
  if (espera.length || quieto) return; vivas = vivas.filter(function (c) { return c.isConnected; });
  var l = vivas.filter(function (c) { return !c.fuera && c.o.c; }), n = Math.min(l.length, ms < 21 ? 5 : ms < 30 ? 2 : 1); while (n-- > 0 && performance.now() < fin) { var c = l[turno++ % l.length]; retrata(c.o, 2.4 + reloj); estampa(c); }
}
// Una pieza está viva si, con el cuerpo quieto, algo en ella cambia con el tiempo
var VIVE = {};
function mueve(n) { if (!n) return false; if (n.mat || n.varios) return true; var e = [1, 2.3, 3.9, 5.2].map(function (t) { return { t: t, k: 0, g: 0, fase: t * 7.5, camina: 0, sube: 0, sa: 0, vy: 0, lat: 0, susto: 9, mini: 1, P: {} }; }); function distintos(f) { return e.map(f).some(function (x, i, l) { return x !== l[0]; }); }
  if (n.f && distintos(function (x) { return Array.prototype.map.call(n.f(x), function (v) { return Math.round(v * 50); }).join(); }) || typeof n.c === 'function' && distintos(function (x) { return n.c(x); })) return true; return (n.h || []).some(mueve); }
function vive(q) { if (VIVE[q.id] == null) { var l = {}; l[q.s] = [q.id, q.ini || 0]; VIVE[q.id] = q.s === 'material' || q.s === 'hada' || K.partes3d(l, false).vivos.some(mueve); } return VIVE[q.id]; }
function deTi(l) { var r = { skin: ['tuya', 0, 1] }; for (var s in l) r[s] = l[s]; return r; }
function dePieza(q, i) { return q.s === 'material' ? miniatura('material', deTi({ material: [q.id, i] }), q.id + i + '-' + Mundo.sello, null, true) : miniatura(q.s, K.ponerEn({}, q, i), q.id + i, q.m, vive(q)); }

// ---------- Ponerse y quitarse ----------
function vestir(l) { Mundo.ropa(l || L); }
function cambia(f) { antes.push(copia(L)); if (antes.length > 40) antes.shift(); previa = false; f(); anota(); vestir(); pintar(); }
function mirar(s) { if (/^(espalda|cola)$/.test(s)) Mundo.girarA(Math.PI + .6); else if (Mundo.deEspaldas()) Mundo.girarA(-.28); }
function pon(q, i) {
  cambia(function () { var a = L[q.s]; conjunto = null; ranura = q.s; if (i == null && a && a[0] === q.id) return K.quitarDe(L, q.s); K.ponerEn(L, q, i != null ? i : a && a[0] === q.id ? a[1] : q.ini || 0); if (q.golpea) Mundo.susto(); });
  if (L[q.s]) enfoca(q); else { Mundo.acercar(null); mirar(''); }
}
function elige(k) {
  quiere = null; quiereHoy = false; var p = PARTES.filter(function (x) { return x[0] === k; })[0]; if (k !== parte) filtro = null; parte = k; vista = 'ropero'; sinAyuda(); ranura = p[2].filter(function (s) { return L[s]; })[0] || ranura; Mundo.acercar(p[3] || null); if (Mundo.deEspaldas()) Mundo.girarA(-.28); pintar(); $('a-rejilla').scrollTop = 0;
}
function prueba(b, f) { // con el mouse encima se ve puesto; al salir vuelve lo tuyo
  b.onpointerenter = function (e) { if (e.pointerType === 'mouse') { previa = true; vestir(f()); } }; b.onpointerleave = function () { if (previa) { previa = false; vestir(); } };
}
function azar() {
  cambia(function () {
    var al = function (l) { return l[Math.random() * l.length | 0]; }, de = function (s) { return catalogo().filter(function (q) { return q.s === s && !q.premio && q.para !== 'evento' && !q.de; }); };
    for (var s in L) delete L[s]; var ss = Math.random() < .3 ? ['traje'] : ['torso', 'piernas', 'pies']; ss = ss.concat(['cabeza'], RANURAS.filter(function (s) { return !/^(cabeza|torso|piernas|pies|traje|material|medias|pasa)$/.test(s) && Math.random() < .18; })); if (Math.random() < .12) ss.push('material');
    ss.forEach(function (s) { var q = al(de(s)); if (q) K.ponerEn(L, q, Math.random() * q.cs.filter(function (k) { return !k.solo; }).length | 0); }); ranura = conjunto = null;
  }); Mundo.gesto(12); mirar('');
}
// Un color con «solo» es personal: únicamente lo ve en su lista quien se llama así en el juego
function veo(k) { var yo = window.Launcher && Launcher.yo && Launcher.yo(); return !k.solo || String(yo || '').toLowerCase() === k.solo; }
function catalogo() { return K.PRENDAS.filter(function (q) { return q.s !== 'skin' && !FALTAN[q.id]; }); }
function conjuntos() { return K.CONJUNTOS.map(function (c) { // sin la pieza que falte por aprobar, el conjunto sale igual
  if (!c.piezas.some(function (q) { return FALTAN[q.id]; })) return c; var r = {}, l = {}, k, t; for (k in c) r[k] = c[k]; for (k in c.l) if (!FALTAN[c.l[k][0]]) l[k] = c.l[k]; t = l.traje; if (t && !l.pies) l.pies = [K.POR[t[0]].z, t[1]]; r.l = l; r.piezas = c.piezas.filter(function (q) { return !FALTAN[q.id]; }); return r;
}); }

// ---------- Colecciones ----------
// Una pieza puede estar en varias. Un lote entero entra por su nombre (LOTES); lo suelto, por su identificador
var LOTES = { 'pompompurin-muffin': 'Pompompurín' };
var COLECCION = {
  'Adorables': 'gato gatito pulpo capibara cuy rana patitos conejito conejitos mconejo lazo patas kigurumi mcapi zmcapi tcapi minigato cgato pantuflas',
  'Anime': 'aura rayos petalos prayo pfuego laser kasa tkimono',
  'Neón': 'neon pneon hneon mneon visor holograma codigo',
  'Espacio': 'astronauta tastro ztastro propulsor propulsoras astronomo tnoche pgalaxia galaxia',
  'Mar': 'escafandra pecera tbuzo ztbuzo cangrejo burbujas tabla tvelero ztvelero acuario',
  'Monstruos': 'calabaza nigromante thueso zthueso mmonstruo tentaculos hbestia mbestia cdragon dragoncito farol',
  'Deporte': 'futbol zfutbol tarquero ztarquero guantazos pelota varsity',
  'Oficios': 'chef tchef apicultor tapi ztapi obra herramientas ayudante planovivo overol zoverol tchispa ztchispa tbodega ztbodega tmoto ztmoto',
  'Peruanos': 'chullo poncho cuy pollo tijeras ztijeras bufanda',
  'Tambo': 'ttambo hotdogmano lretambo', 'Oxxo': 'toxxo fotocheck lretoxxo', 'Bembos': 'tbembos bandejabembos lrebembos'
};
function enColeccion(q, c) { return LOTES[q.lote] === c || !!COLECCION[c] && (' ' + COLECCION[c] + ' ').indexOf(' ' + q.id + ' ') >= 0; }
var filtro = null; // la colección elegida
var NOMBRES = Object.keys(COLECCION).concat(Object.keys(LOTES).map(function (k) { return LOTES[k]; })).filter(function (n, i, l) { return l.indexOf(n) === i; }).sort();

// ---------- Buscar y filtrar ----------
// Cuatro lugares: Hoy (lo que cambia cada día), Ropero (todo), Mis looks y Skin
var LUGARES = [['hoy', 'Hoy'], ['ropero', 'Ropero'], ['looks', 'Mis looks'], ['skin', 'Skin']];
var vista = 'ropero', texto = '', ver = 'todo', rapido = null, tono = null, abierto = false, chico = false, conjunto = null;
var RAPIDOS = [['nuevo', 'Nuevo'], ['rebaja', 'Con rebaja'], ['gustos', 'Te podría gustar'], ['hasta10', 'Hasta S/ 10'], ['gana', 'Se gana']];
var TONOS = { rojo: '#e0443f', naranja: '#f08a2e', amarillo: '#f7cf3c', verde: '#4fb85a', celeste: '#5fe0ff', azul: '#2f62d8', morado: '#9a5be0', rosado: '#f58bbd', marron: '#8a5a35', blanco: '#f4f6fb', gris: '#8a92a6', negro: '#20222e' };
// Otras formas de llamar a las cosas. Lo que la gente escriba sin encontrar nada dice qué falta aquí
var TAMBIEN = { gatito: 'michi', gato: 'michi', minigato: 'michi gato', cgato: 'michi', capibara: 'carpincho ronsoco', kigurumi: 'carpincho', cuy: 'cobaya', hamsterbollo: 'hamster', conejito: 'bunny', conejitos: 'bunny', sol: 'gafas anteojos', redondos: 'gafas anteojos', visor: 'gafas', chullo: 'gorro andino', poncho: 'andino', astronauta: 'espacial', tastro: 'espacial', rubik: 'cubo', tele: 'television tv', nano: 'armadura', polera: 'hoodie', thueso: 'calavera', llamas: 'fuego', hllamas: 'fuego', hfuego: 'fuego', plava: 'fuego', tabla: 'surf', tvelero: 'pescar', escafandra: 'pescar', lluvia: 'pescar' };
function llano(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function trozos(t) { return llano(t).split(/[^a-z0-9]+/).filter(Boolean); }
function raiz(p) { return p.length > 3 ? p.replace(/(os|as|es|o|a|s)$/, '') : p; }
// El color de una pieza sale de su muestra: así «rojo» encuentra también lo que se llama «Cereza»
function tonoDe(h) {
  var c = [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }), M = Math.max.apply(0, c), m = Math.min.apply(0, c), d = M - m, l = (M + m) / 2, s = M ? d / M : 0, g;
  if (l < .2 && d < .25) return 'negro'; if (s < .17) return l > .78 ? 'blanco' : l < .22 ? 'negro' : 'gris'; if (l > .86 && s < .22) return 'blanco';
  g = 60 * (M === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4);
  if (g >= 12 && g < 45 && l < .42) return 'marron'; return g < 12 || g >= 345 ? (l > .7 ? 'rosado' : 'rojo') : g < 40 ? 'naranja' : g < 68 ? 'amarillo' : g < 165 ? 'verde' : g < 205 ? 'celeste' : g < 250 ? 'azul' : g < 292 ? 'morado' : 'rosado';
}
function tonos(q) { return q.tonos || (q.tonos = q.cs.map(function (k) { return [k.v, k.v2].filter(function (h) { return /^#[0-9a-f]{6}/i.test(h || ''); }).map(tonoDe); })); }
function partede(q) { return PARTES.filter(function (p) { return p[2].indexOf(q.s) >= 0; })[0]; }
function palabras(q) { return q.busca || (q.busca = trozos([q.n, partede(q)[1], seccion(q), NOMBRES.filter(function (n) { return enColeccion(q, n); }).join(' '), TAMBIEN[q.id] || ''].join(' '))); }
// Índice del color que hay que enseñar, o -1 si la pieza no va con lo escrito
function encaja(q, l) {
  var color = -1, ok = l.every(function (w) {
    var r = raiz(w); if (palabras(q).some(function (p) { return p.indexOf(r) === 0; })) return true;
    var i = q.cs.findIndex(function (k, n) { return veo(k) && (trozos(k.n).some(function (p) { return p.indexOf(r) === 0; }) || tonos(q)[n].some(function (t) { return raiz(t) === r; })); }); if (i >= 0) color = i; return i >= 0;
  }); return !ok ? -1 : color >= 0 ? color : q.ini || 0;
}
function parecido(a, b) { // una letra de más, de menos o cambiada
  if (Math.abs(a.length - b.length) > 1) return false; var i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
function quizas(t) { var w = trozos(t).pop() || '', v = {}; if (w.length < 4) return null; catalogo().forEach(function (q) { palabras(q).forEach(function (p) { if (p.length > 3) v[p] = 1; }); }); return Object.keys(v).filter(function (p) { return parecido(w, p); })[0] || null; }
function gustan() { return leer(cuenta, 'gustan') || []; }
function gustar(id) { var l = gustan().slice(), i = l.indexOf(id); if (i < 0) l.unshift(id); else l.splice(i, 1); guardar(cuenta, 'gustan', l); return i < 0; }
function enLista(k) { var r = {}; (VENTA ? Tienda.listas(k) : []).forEach(function (x) { x[1].forEach(function (id) { r[id] = 1; }); }); return r; }
function mia(q) { return VENTA && Tienda.tiene(q.id); }
// Lo que pasa todos los filtros menos la parte del cuerpo: [pieza, color que se enseña]
function filtradas() {
  var l = trozos(texto), me = gustan(), reb = enLista('ofertas'), sug = enLista('gustos');
  return catalogo().map(function (q) {
    // Los zapatos de un disfraz solo salen si llevas ese disfraz
    if (q.de && !(L.traje && L.traje[0] === q.de) || filtro && !enColeccion(q, filtro)) return null; var i = l.length ? encaja(q, l) : q.ini || 0; if (i < 0) return null;
    if (ver === 'mio' && !mia(q) || ver === 'gusta' && me.indexOf(q.id) < 0) return null;
    if (rapido === 'nuevo' && q.para !== 'nueva' || rapido === 'rebaja' && !reb[q.id] || rapido === 'gustos' && !sug[q.id] || rapido === 'gana' && !q.premio && q.para !== 'evento' || rapido === 'hasta10' && !(q.precio > 0 && q.precio <= 10)) return null;
    if (tono) { var t = tonos(q).findIndex(function (x, n) { return veo(q.cs[n]) && x.indexOf(tono) >= 0; }); if (t < 0) return null; if (!l.length) i = t; }
    return [q, i];
  }).filter(Boolean);
}
function juntos() { // los conjuntos que pasan los mismos filtros
  var l = trozos(texto), me = gustan(); if (tono || rapido && rapido !== 'nuevo') return [];
  return conjuntos().filter(function (c) {
    if (filtro && !c.piezas.some(function (q) { return enColeccion(q, filtro); }) || rapido && !c.lote || ver === 'gusta' && me.indexOf('c-' + c.id) < 0 || ver === 'mio' && !c.piezas.every(mia)) return false;
    var p = trozos('conjunto ' + c.n); return l.every(function (w) { var r = raiz(w); return p.some(function (x) { return x.indexOf(r) === 0; }); });
  });
}
function limpiar() { texto = ''; ver = 'todo'; rapido = tono = filtro = null; var b = $('a-buscar'); if (b) b.value = ''; }
function hayFiltro() { return !!(texto || rapido || tono || filtro || ver !== 'todo'); }

// ---------- Interfaz ----------
function tarjeta(c, n, sub, on, f) { var b = nuevo('button', 'pre'); b.type = 'button'; b.appendChild(c); b.appendChild(nuevo('b', '', n)); if (sub) b.appendChild(typeof sub === 'string' ? nuevo('small', '', sub) : sub); if (on != null) b.setAttribute('aria-pressed', !!on); b.onclick = f; return b; }
function deParte(k) { return PARTES.filter(function (x) { return x[0] === k; })[0]; }
function arribaDeTodo() { $('a-rejilla').scrollTop = 0; }
function ir(v, k) { // k: con qué filtro rápido se abre el Ropero
  quiere = null; quiereHoy = false; vista = v; sinAyuda(); if (k !== undefined) { limpiar(); parte = 'todo'; rapido = k; } Mundo.acercar(v === 'ropero' && deParte(parte)[3] || null); if (Mundo.deEspaldas()) Mundo.girarA(-.28); pintar(); arribaDeTodo();
}
function pintar() {
  if (vista === 'hoy' && !hayHoy()) vista = 'ropero';
  var piel = vista === 'skin', v = $('vestidor'); $('v-skin').hidden = !piel; v.querySelector('.v-pie').hidden = !piel; $('a-rejilla').hidden = piel; $('a-mandos').hidden = vista !== 'ropero';
  var foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null; lugares(); if (vista === 'ropero') { menu(); etiquetas(); } rejilla(); probador();
  if (foco) { var b = v.querySelector('[data-k="' + foco + '"]'); if (b) b.focus({ preventScroll: true }); }
}
function lugares() {
  var n = $('a-lugares'); n.textContent = '';
  LUGARES.forEach(function (p) { if (p[0] === 'hoy' && !hayHoy()) return; var b = nuevo('button', 'ui-tab', p[1]); b.type = 'button'; b.dataset.k = 'v-' + p[0]; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', p[0] === vista); b.tabIndex = p[0] === vista ? 0 : -1; b.onclick = function () { ir(p[0]); }; n.appendChild(b); });
}
function menu() {
  var n = $('a-partes'), x = n.scrollLeft; n.textContent = '';
  PARTES.forEach(function (p) { var b = nuevo('button', 'ran'), l = p[2].filter(function (s) { return L[s]; }); b.type = 'button'; b.dataset.k = 'p-' + p[0]; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', p[0] === parte); b.tabIndex = p[0] === parte ? 0 : -1; if (l.length) b.setAttribute('aria-label', p[1] + ', llevas ' + l.map(function (s) { return K.POR[L[s][0]].n; }).join(', ')); b.classList.toggle('puesto', !!l.length); b.innerHTML = icono(24, MENU[p[0]]); b.appendChild(nuevo('span', '', p[1])); b.onclick = function () { elige(p[0]); }; n.appendChild(b); });
  n.scrollLeft = x;
}
function chapa(t, on, f, k) { var b = nuevo('button', 'filtro', t); b.type = 'button'; b.dataset.k = 'f-' + k; b.setAttribute('aria-pressed', !!on); b.onclick = function () { f(); pintar(); arribaDeTodo(); }; return b; }
// Rápidos, colecciones y colores. En una línea; el botón del final los despliega enteros
function etiquetas() {
  var f = $('a-filtros'), x = f.scrollLeft, m = $('a-mas'); f.textContent = ''; $('a-tiras').classList.toggle('abierto', abierto);
  RAPIDOS.forEach(function (r) { if (r[0] === 'rebaja' && !Object.keys(enLista('ofertas')).length || r[0] === 'gustos' && !Object.keys(enLista('gustos')).length) return; f.appendChild(chapa(r[1], rapido === r[0], function () { rapido = rapido === r[0] ? null : r[0]; }, r[0])); });
  var raya = nuevo('span', 'raya'); raya.setAttribute('aria-hidden', 'true'); f.appendChild(raya);
  NOMBRES.forEach(function (n) { f.appendChild(chapa(n, filtro === n, function () { filtro = filtro === n ? null : n; }, n)); });
  if (abierto) { var d = nuevo('div', 'tonos'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Color'); Object.keys(TONOS).forEach(function (t) { var b = chapa('', tono === t, function () { tono = tono === t ? null : t; }, 't-' + t), n = t === 'marron' ? 'Marrón' : t[0].toUpperCase() + t.slice(1); b.className = 'color'; b.style.background = TONOS[t]; b.title = n; b.setAttribute('aria-label', n); d.appendChild(b); }); f.appendChild(d); }
  f.scrollLeft = x; m.innerHTML = icono(16, abierto ? IC.arriba : IC.abajo); m.title = abierto ? 'Menos filtros' : 'Todos los filtros y colores'; m.setAttribute('aria-label', m.title); m.setAttribute('aria-expanded', abierto);
  $('a-ver').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === ver); }); $('a-tam').setAttribute('aria-pressed', chico); $('a-borrar').hidden = !texto;
}
function titulo(g, t, n, mas) { var d = nuevo('div', 'titulo'); d.appendChild(nuevo('h3', '', t)); if (n) d.appendChild(nuevo('small', '', n)); if (mas) { var b = nuevo('button', 'enlace', mas[0]); b.type = 'button'; b.onclick = mas[1]; d.appendChild(b); } g.appendChild(d); }
function rejilla() {
  var g = $('a-rejilla'), y = g.scrollTop; if (PROMESA.parentNode) PROMESA.parentNode.removeChild(PROMESA); g.textContent = ''; if (ojos) ojos.disconnect(); g.className = vista + (chico && vista === 'ropero' ? ' chico' : ''); if (vista === 'skin') return;
  if (vista === 'looks') misLooks(g); else if (vista === 'hoy') { Hoy.pintar(g, AYUDAS); g.appendChild(PROMESA); } else ropero(g);
  if (ojos) g.querySelectorAll('canvas').forEach(function (c) { ojos.observe(c); }); g.scrollTop = y;
}
function misLooks(g) {
  var ls = (leer(cuenta, 'looks') || []).map(function (x) { return { n: String(x.n), l: sano(x.l) }; }), h = nuevo('span', 'hueco'), m; h.innerHTML = icono(40, IC.mas);
  m = tarjeta(h, 'Guardar este', '', null, function () { var n = 1; while (ls.some(function (x) { return x.n === 'Look ' + n; })) n++; guardar(cuenta, 'looks', ls.concat([{ n: 'Look ' + n, l: copia(L) }])); pintar(); }); m.dataset.k = 'nuevo'; m.disabled = !Object.keys(L).length || ls.some(function (x) { return igual(x.l, L); }); g.appendChild(m);
  ls.forEach(function (x, i) { var b = tarjeta(miniatura('looks', deTi(x.l), 'L' + JSON.stringify(x.l) + Mundo.sello, null, true), x.n, '', igual(x.l, L), function () { cambia(function () { L = copia(x.l); conjunto = ranura = null; }); Mundo.gesto(12); }), q = nuevo('button', 'borra'); b.dataset.k = 'l-' + i; prueba(b, function () { return x.l; }); q.type = 'button'; q.title = 'Borrar ' + x.n; q.setAttribute('aria-label', q.title); q.innerHTML = icono(16, IC.cerrar); q.onclick = function () { ls.splice(i, 1); guardar(cuenta, 'looks', ls); pintar(); }; var d = nuevo('div', 'con-borra'); d.appendChild(b); d.appendChild(q); g.appendChild(d); });
  if (!ls.length) g.appendChild(nuevo('p', 'ancho', 'Ponte algo en el Ropero y guárdalo aquí para volver a usarlo con un clic.'));
}
function salto(d, t, i) {
  var b = nuevo('button', 'enlace', t); b.type = 'button'; d.appendChild(b);
  b.onclick = function () { var g = $('a-rejilla'), c = g.children[i]; g.scrollTo({top: c.offsetTop - d.offsetHeight - 4, behavior: 'smooth'}); c.classList.add('aqui'); setTimeout(function () { c.classList.remove('aqui'); }, 1400); };
}
function ropero(g) {
  var p = deParte(parte), todo = parte === 'todo', orden = function (q) { var i = GRUPO.findIndex(function (x) { return x[0] === seccion(q); }), d = partede(q); return PARTES.indexOf(d) * 1000 + d[2].indexOf(q.s) * 10 + (i < 0 ? 5 : i); };
  var l = filtradas(), fuera = l.length, c = juntos(), sec = null, hay = hayFiltro(), n; if (!todo) { l = l.filter(function (x) { return p[2].indexOf(x[0].s) >= 0; }); fuera += c.length; if (parte !== 'conj') c = []; }
  l.sort(function (a, b) { return orden(a[0]) - orden(b[0]) || b[0].d3 - a[0].d3; }); n = l.length + c.length; if (!n) return vacio(g, p, todo ? 0 : fuera);
  // Buscando no hay secciones: todo junto y cuántas salieron
  if (hay) titulo(g, n === 1 ? '1 pieza' : n + ' piezas', '', ['Quitar filtros', function () { limpiar(); pintar(); }]);
  var cuantas = {}; if (todo) l.forEach(function (x) { var s = partede(x[0])[1]; cuantas[s] = (cuantas[s] || 0) + 1; });
  // Dentro de una parte, los grupos son un índice de una línea: un título por grupo dejaría casillas vacías en cada corte
  var salta = null; if (!hay && !todo && (p[2].length > 1 || parte === 'cabeza')) { salta = nuevo('div', 'saltos'); g.appendChild(salta); }
  l.forEach(function (x) { var s = todo ? partede(x[0])[1] : seccion(x[0]); if (!hay && s && s !== sec) { if (todo) titulo(g, s, String(cuantas[s])); else if (salta) salto(salta, s, g.children.length); } sec = s; dePrenda(g, x[0], x[1], rapido === 'rebaja'); });
  if (c.length && !hay && todo) titulo(g, 'Conjuntos', String(c.length)); c.forEach(function (x) { deConjunto(g, x); });
}
// Sin resultados siempre hay una salida: otra parte del cuerpo, la palabra corregida o pedir la pieza
function vacio(g, p, fuera) {
  var d = nuevo('div', 'vacio'), q = texto && !fuera && quizas(texto), t, n, b, f;
  if (fuera) { t = 'Nada en ' + p[1] + (texto ? ' con «' + texto + '»' : ' con esos filtros'); n = 'En otras partes del cuerpo sí hay.'; b = 'Ver ' + fuera + (fuera === 1 ? ' pieza' : ' piezas'); f = function () { var k = [texto, ver, rapido, tono, filtro]; elige('todo'); texto = k[0]; ver = k[1]; rapido = k[2]; tono = k[3]; filtro = k[4]; pintar(); }; }
  else if (q) { t = 'No hay nada con «' + texto + '»'; n = '¿Buscabas «' + q + '»?'; b = 'Buscar «' + q + '»'; f = function () { texto = $('a-buscar').value = q; pintar(); }; }
  else if (texto && hayHoy() && ver === 'todo' && !rapido && !tono && !filtro) { t = 'Todavía no hay nada con «' + texto + '»'; n = 'Pídelo y entra a la lista de lo próximo que se hace.'; b = 'Pedir «' + texto + '»'; f = function () { Hoy.pedir(texto); limpiar(); pintar(); }; }
  else { t = ver === 'gusta' && !gustan().length ? 'Todavía no marcas nada' : ver === 'mio' && !rapido && !filtro && !tono && !texto ? 'Aquí saldrá lo que sea tuyo' : 'No hay nada con esos filtros'; n = ver === 'gusta' && !gustan().length ? 'Toca el corazón de una pieza y la tendrás aquí.' : 'Mientras tanto puedes probarte cualquier cosa.'; b = 'Ver todo'; f = function () { limpiar(); pintar(); }; }
  d.appendChild(nuevo('b', '', t)); d.appendChild(nuevo('p', '', n)); var k = nuevo('button', 'ui-btn', b); k.type = 'button'; k.onclick = f; d.appendChild(k); g.appendChild(d);
}
function corazon(d, id, n) {
  var k = nuevo('button', 'gusta'); function pon(s) { k.setAttribute('aria-pressed', s); k.title = s ? 'Ya no me gusta' : 'Me gusta'; k.setAttribute('aria-label', k.title + ': ' + n); } k.type = 'button'; k.dataset.k = 'g-' + id; k.innerHTML = icono(16, IC.corazon); pon(gustan().indexOf(id) >= 0); k.onclick = function () { pon(gustar(id)); if (ver === 'gusta') pintar(); }; d.appendChild(k);
}
function deConjunto(g, c) {
  var b = tarjeta(miniatura('conj', deTi(c.l), 'C' + c.id + Mundo.sello, c.m, true), c.n, '', lleva(c), function () { cambia(function () { var ya = lleva(c); L = ya ? {} : copia(c.l); conjunto = ya ? null : c.id; ranura = null; }); Mundo.acercar(null); Mundo.gesto(12); mirar(''); }), d = nuevo('div', 'caja');
  b.dataset.k = 'c-' + c.id; prueba(b, function () { return c.l; }); ayuda(b, c.n, c.piezas.length + ' piezas', function () { return VENTA && c.precio ? 'S/ ' + c.precio : ''; }); d.appendChild(b); corazon(d, 'c-' + c.id, c.n); g.appendChild(d);
}
function dePrenda(g, q, i, conPrecio) {
  var a = L[q.s], on = a && a[0] === q.id, n = on ? a[1] : i == null ? q.ini || 0 : i, d = nuevo('div', 'caja'), cs = q.cs.filter(veo).length, hoy = VENTA && Tienda.prestada(q.id), m;
  var b = tarjeta(dePieza(q, n), q.n, conPrecio && VENTA ? Tienda.etiqueta(q) : '', on, function () { pon(q, on ? null : n); }); b.dataset.k = q.id; prueba(b, function () { return on ? L : K.ponerEn(copia(L), q, n); });
  if (hoy || mia(q) || q.premio || q.para === 'evento') { m = nuevo('span', 'marca ' + (hoy ? 'hoy' : mia(q) ? 'mia' : 'gana'), hoy ? 'Prestada' : null); if (!hoy) m.innerHTML = icono(16, mia(q) ? IC.bien : IC.astro); b.appendChild(m); }
  ayuda(b, q.n, cs > 1 ? cs + ' colores' : '', function () { return hoy ? 'Prestada' : VENTA ? Tienda.etiqueta(q) : q.premio ? 'Se gana' : ''; }); d.appendChild(b); corazon(d, q.id, q.n); g.appendChild(d);
}
// El nombre completo y el aporte salen al pasar por encima, no en cada casilla
function ayuda(b, n, mas, f) {
  function sale() {
    var t = $('a-ayuda'), w = $('v-ventana').getBoundingClientRect(), v = $('vestidor').getBoundingClientRect(), r = b.getBoundingClientRect(), p = f(), y; t.textContent = ''; t.appendChild(nuevo('b', '', n)); if (p) t.appendChild(typeof p === 'string' ? nuevo('small', '', p) : p); if (mas) t.appendChild(nuevo('i', '', mas)); t.hidden = false;
    y = r.top - t.offsetHeight - 4; if (y < v.top) y = r.bottom + 4; t.style.left = Math.min(Math.max(w.left + 6, r.left + r.width / 2 - t.offsetWidth / 2), w.right - t.offsetWidth - 6) - v.left + 'px'; t.style.top = y - v.top + 'px';
  }
  b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { sale(); correr(b, true); } }); b.addEventListener('pointerleave', function () { sinAyuda(); correr(b, false); }); b.addEventListener('focus', function () { if (b.matches(':focus-visible')) sale(); }); b.addEventListener('blur', sinAyuda);
}
// El nombre que no cabe corre solo mientras lo señalas: con tantas casillas, todas corriendo marean
function correr(b, si) {
  var n = b.querySelector('b'), t, s, d; if (!n) return; if (!si) { if (n.className === 'corre') { n.textContent = n.firstChild.firstChild.textContent; n.className = ''; } return; }
  if (n.className === 'corre' || n.scrollWidth <= n.clientWidth + 1) return; t = n.textContent; d = n.scrollWidth; s = nuevo('span'); s.appendChild(nuevo('i', '', t)); s.appendChild(nuevo('i', '', t)); s.lastChild.setAttribute('aria-hidden', 'true');
  s.style.animationDuration = Math.max(3, (d + 32) / 40) + 's'; n.textContent = ''; n.className = 'corre'; n.appendChild(s);
}
function sinAyuda() { var t = $('a-ayuda'); if (t) t.hidden = true; }
function hayHoy() { return !!(VENTA && window.Hoy && Hoy.hay()); }
function boton(dib, t, f) { var b = nuevo('button', 'ui-btn ui-btn--icon ui-btn--sm'); b.type = 'button'; b.innerHTML = icono(16, IC[dib]); b.title = t; b.setAttribute('aria-label', t); b.onclick = f; return b; }

// ---------- El probador: lo que llevas, siempre a la vista bajo tu personaje ----------
function elegido() { var c = conjunto && conjuntos().filter(function (x) { return x.id === conjunto; })[0]; return c && lleva(c) ? c : null; }
function probador() {
  var p = $('probador'), s = $('a-puesto'), l = RANURAS.filter(function (r) { return L[r]; }); p.hidden = vista === 'skin'; if (p.hidden) return; s.textContent = ''; if (ranura && !L[ranura]) ranura = null; if (!ranura && !elegido() && l.length) ranura = l[l.length - 1];
  p.classList.toggle('nada', !l.length); $('a-dice').textContent = l.length ? 'Llevas puesto' : 'No llevas nada';
  l.forEach(function (r) { var q = K.POR[L[r][0]], b = nuevo('button', 'casilla'); b.type = 'button'; b.dataset.k = 's-' + r; b.title = q.n; b.setAttribute('aria-label', q.n); b.setAttribute('aria-pressed', r === ranura && !elegido()); b.appendChild(dePieza(q, L[r][1])); b.onclick = function () { ranura = r; conjunto = null; enfoca(q); pintar(); }; s.appendChild(b); });
  pieza(); $('a-quitar').disabled = !l.length; $('a-deshacer').disabled = !antes.length; if (VENTA) Tienda.pintar(); else $('a-compra').hidden = true;
}
function enfoca(q) { Mundo.acercar((partede(q) || [])[3] || null); mirar(q.s); }
function pieza() {
  var p = $('a-pieza'), a = ranura && L[ranura], q = a && K.POR[a[0]], c = elegido(), t = nuevo('p'), f; p.textContent = ''; p.appendChild(t);
  if (c) { t.appendChild(nuevo('b', '', c.n)); t.appendChild(nuevo('span', '', c.piezas.length + ' piezas')); return; }
  if (!q) { t.appendChild(nuevo('span', '', 'Pasa el mouse por una pieza para vértela puesta. Con un clic se queda.')); return; }
  t.appendChild(nuevo('b', '', q.n)); if (q.cs.length > 1) t.appendChild(nuevo('span', '', q.cs[a[1]].n));
  if (q.z) { var z = K.POR[q.z], con = L.pies && L.pies[0] === q.z; f = boton('pies', (con ? 'Quitar ' : 'Poner ') + z.n.toLowerCase(), function () { cambia(function () { if (con) delete L.pies; else L.pies = [z.id, a[1]]; }); }); f.dataset.k = 'zapatos'; f.setAttribute('aria-pressed', !!con); p.appendChild(f); }
  p.appendChild(boton('cerrar', 'Quitar ' + q.n, function () { cambia(function () { K.quitarDe(L, q.s); ranura = null; }); Mundo.acercar(null); }));
  if (q.cs.filter(veo).length > 1) { var d = nuevo('div'); d.id = 'a-colores'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Color'); q.cs.forEach(function (k, i) { if (!veo(k)) return; var b = nuevo('button', 'color'), z = k.v2 || (k.P && k.P.D !== '#ffffff' ? k.P.D : k.v); b.type = 'button'; b.dataset.k = 'color' + i; b.title = k.n; b.setAttribute('aria-label', k.n); b.setAttribute('aria-pressed', i === a[1]); b.style.background = 'linear-gradient(135deg,' + k.v + ' 60%,' + z + ' 60%)'; b.onclick = function () { pon(q, i); }; d.appendChild(b); }); p.appendChild(d); }
}

var PROMESA = $('v-promesa'), AYUDAS = { // lo que usa hoy.js
  nuevo: nuevo, titulo: titulo, prenda: dePrenda, ir: ir, pintar: pintar,
  grande: function (q, i) { return q.s === 'material' ? miniatura('material', deTi({ material: [q.id, i] }), q.id + i + '-' + Mundo.sello, null, true) : miniatura(q.s, K.ponerEn({}, q, i), q.id + i, q.m, true); },
  persona: function (n, piel, fino, l) { return miniatura('looks', deTi(sano(l)), 'P' + n + JSON.stringify(l), [18.4, 88], true, piel, fino); }, // un look sobre la skin de otra persona
  lleva: function (id) { return RANURAS.some(function (s) { return L[s] && L[s][0] === id; }); }, igual: function (l) { return igual(sano(l), L); }, puesto: function () { return copia(L); }, vacio: function () { return !Object.keys(L).length; },
  ponte: function (id, i) { pon(K.POR[id], i); }, look: function (l) { cambia(function () { L = sano(l); ranura = conjunto = null; }); Mundo.acercar(null); Mundo.gesto(12); mirar(''); }, prueba: function (b, l) { prueba(b, function () { return sano(l); }); }, gesto: function (n) { Mundo.gesto(n); }
};
function iniciar() {
  [['azar', 'dado', 'Al azar'], ['deshacer', 'deshacer', 'Deshacer'], ['quitar', 'nada', 'Quitar todo']].forEach(function (x) { var b = $('a-' + x[0]); b.innerHTML = icono(16, IC[x[1]]); b.title = x[2]; b.setAttribute('aria-label', x[2]); });
  $('a-azar').onclick = function () { azar(); Mundo.acercar(null); }; $('a-quitar').onclick = function () { cambia(function () { L = {}; ranura = conjunto = null; }); Mundo.acercar(null); };
  $('a-deshacer').onclick = function () { if (!antes.length) return; L = antes.pop(); anota(); vestir(); ranura = null; pintar(); };
  var reloj = 0, i = $('a-buscar'); i.oninput = function () { clearTimeout(reloj); reloj = setTimeout(function () { texto = i.value.trim(); pintar(); arribaDeTodo(); }, 90); };
  i.onkeydown = function (e) { if (e.key === 'Escape' && i.value) { e.preventDefault(); e.stopPropagation(); i.value = texto = ''; pintar(); } };
  $('a-lupa').innerHTML = icono(16, IC.lupa); $('a-borrar').innerHTML = icono(16, IC.cerrar); $('a-borrar').onclick = function () { i.value = texto = ''; pintar(); i.focus(); };
  $('a-ver').querySelectorAll('button').forEach(function (b) { b.onclick = function () { ver = b.dataset.v; pintar(); arribaDeTodo(); }; });
  $('a-tam').innerHTML = icono(16, IC.chico); $('a-tam').onclick = function () { chico = !chico; try { localStorage.setItem('ropero-chico', chico ? '1' : ''); } catch (e) {} pintar(); }; try { chico = !!localStorage.getItem('ropero-chico'); } catch (e) {}
  $('a-mas').onclick = function () { abierto = !abierto; pintar(); }; $('a-filtros').onwheel = function (e) { var f = this; if (f.scrollWidth <= f.clientWidth) return; f.scrollLeft += e.deltaY || e.deltaX; e.preventDefault(); };
  // Escribir en cualquier momento busca, sin tener que ir al campo
  addEventListener('keydown', function (e) { if (!corre || vista === 'skin' || !$('velo').hidden || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ' || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if (vista !== 'ropero') ir('ropero', null); i.focus(); });
  $('a-rejilla').addEventListener('scroll', sinAyuda, { passive: true });
  function flechas(id, lista, cual, f) { $(id).addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], l, n; if (!d) return; e.preventDefault(); l = lista(); n = l.length; f(l[(l.indexOf(cual()) + d + n) % n]); $(id).querySelector('[aria-selected=true]').focus(); }); }
  flechas('a-partes', function () { return PARTES.map(function (p) { return p[0]; }); }, function () { return parte; }, elige);
  flechas('a-lugares', function () { return LUGARES.map(function (p) { return p[0]; }).filter(function (k) { return k !== 'hoy' || hayHoy(); }); }, function () { return vista; }, function (k) { ir(k); });
}
// La primera vez que se entra a Personalizar: para qué están los cosméticos. Los dos dibujos son los del aviso de abajo
function explica() {
  var v = $('velo'), i = PROMESA.querySelectorAll('svg.c'); if (!v || !v.hidden || !window.Launcher || i.length < 2 || localStorage.getItem('explico-cosmeticos')) return;
  localStorage.setItem('explico-cosmeticos', '1');
  Launcher.abrir('¿Cosméticos?', '<p>Sí, ahora hay cosméticos en el server.</p><div class="t-porque">' + i[0].outerHTML + '<p><b>Un gracias a quien dona</b>Existen solo para que quienes donan reciban algo a cambio.</p>' + i[1].outerHTML + '<p><b>Mantener el server cuesta</b>Tenerlo encendido es caro, y las donaciones ayudan a pagarlo.</p></div>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="t-ya">Entendido</button>');
  $('t-ya').onclick = function () { Launcher.cerrar(); }; $('t-ya').focus({ preventScroll: true });
}
var listo = false; function prepara() { if (!lienzo) { lienzo = hazLienzo(); mini = K.Motor(lienzo, { fija: true }); } }
window.Accesorios = K && K.VIVO ? {
  foto: function (q, i) { prepara(); var c = hazLienzo(), l = K.ponerEn({}, q, i); if (!mini) return c; retrata({ s: q.s, look: q.s === 'material' ? deTi({ material: [q.id, i] }) : l, fino: false, cam: q.m }, 2.4); c.getContext('2d').drawImage(lienzo, 0, 0); return c; },
  mundo: function (m) { Mundo = m; }, look: look, faltan: FALTAN, catalogo: catalogo, conjuntos: conjuntos,
  abrir: function (id, ofertas) {
    prepara(); if (!listo) { listo = true; if (window.IntersectionObserver) ojos = new IntersectionObserver(function (l) { l.forEach(function (x) { x.target.fuera = !x.isIntersecting; }); }, { rootMargin: '40px' }); iniciar(); }
    if (id !== cuenta) antes = []; cuenta = id; L = look(id); cargado = VENTA; parte = 'todo'; limpiar(); ranura = conjunto = null; vista = ofertas ? 'hoy' : 'skin'; quiereHoy = ofertas; vestir(); corre = true; previo = 0; requestAnimationFrame(cuadro); ir(vista); quiereHoy = ofertas && vista !== 'hoy';
    if (VENTA) explica();
  },
  // Lo que impide salir: hay algo puesto que todavía no se puede usar
  debeQuitar: function () { return VENTA ? Tienda.faltan() > 0 : Object.keys(L).length > 0; },
  // Para la tienda: lo que llevas, lo que está elegido y cómo se dibuja
  get venta() { return VENTA; }, abierto: function () { return corre; }, pintar: pintar, comodines: function () { return Tienda.comodines(); },
  // Abre o cierra la venta con los precios del server. Lo que él no manda no tiene precio
  vender: function (si, t) {
    var antesV = VENTA; VENTA = !!si; if (VENTA) { K.PRENDAS.forEach(function (q) { q.precio = +t.precios[q.id] || 0; delete q.antes; }); K.CONJUNTOS.forEach(function (c) { c.precio = +(t.conjuntos || {})[c.id] || 0; }); Tienda.precios(t); }
    // La venta llegó con Personalizar ya abierto: recién ahora se puede leer lo guardado
    if (VENTA && !antesV && corre) { if (!Object.keys(L).length) { L = look(cuenta); vestir(); } cargado = true; }
    if (!VENTA) cargado = false;
    if (VENTA && !antesV && !corre && window.Launcher) Launcher.vestir(); // en la portada: el look recién ahora se puede leer
    if (antesV && !VENTA) { $('a-compra').hidden = true; if (!corre) vestir({}); } if (corre) pintar();
  }, saldo: function (s) { Tienda.saldo(s); if (window.Hoy) Hoy.datos(s && s.hoy); if (corre) { if (quiereHoy && vista === 'ropero' && hayHoy() && !hayFiltro() && !antes.length) vista = 'hoy'; if (hayHoy()) quiereHoy = false; pintar(); } else if (VENTA && window.Launcher) Launcher.vestir(); }, puesto: function () { return copia(L); }, cargado: function () { return cargado; },
  elegida: function () { var c = elegido(), q = !c && ranura && L[ranura] && K.POR[L[ranura][0]]; if (q && q.de) q = K.POR[q.de]; return c ? { id: c.id, n: c.n, precio: c.precio, c: c, piezas: c.piezas } : q ? { id: q.id, n: q.n, precio: q.precio || 0, q: q, piezas: [q] } : null; }, ayudas: AYUDAS,
  mini: function (x) { return x.c ? miniatura('conj', deTi(x.c.l), 'C' + x.c.id + Mundo.sello, x.c.m, true) : dePieza(x.q, L[x.q.s] && L[x.q.s][0] === x.q.id ? L[x.q.s][1] : x.q.ini || 0); },
  probar: function (id) { var q = K.POR[id]; limpiar(); elige(partede(q)[0]); if (!L[q.s] || L[q.s][0] !== id) pon(q); var b = document.querySelector('#a-rejilla [data-k="' + id + '"]'); if (b) b.scrollIntoView({ block: 'nearest' }); },
  quitarAjenas: function (mio) { cambia(function () { for (var s in L) if (!mio(K.POR[L[s][0]])) delete L[s]; }); },
  cerrar: function () { corre = false; previa = false; if (!VENTA) { L = {}; antes = []; } vestir(); Mundo.acercar(null); }
} : null;
})();
