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
var PARTES = [['skin', 'Skin', []], ['ofertas', 'Ofertas', []], ['gustos', 'Te podría gustar', []], ['cabeza', 'Cabeza', ['cabeza'], [1.62, .66]], ['cara', 'Cara', ['cara3', 'ojos', 'cara'], [1.62, .5]], ['brazos', 'Brazos', ['posado', 'hombros', 'manos', 'muneca'], [1.12, .84]], ['torso', 'Torso', ['pecho', 'cuello', 'torso', 'espalda', 'cola'], [1.12, .7]], ['piernas', 'Piernas', ['piernas', 'cintura', 'rodillas'], [.62, .66]], ['pies', 'Pies', ['medias', 'pies'], [.35, .58]], ['piel', 'Tu piel', ['material']], ['hada', 'Alrededor', ['aura', 'pasa', 'hada'], [.95, 1.3]], ['traje', 'Disfraces', ['traje']], ['conj', 'Conjuntos', []], ['looks', 'Mis looks', []]];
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
var IC = { nada: '0011110001000110100011011001100110110001111000010110001000111100', cerrar: '1100001111100111011111100011110000111100011111101110011111000011', deshacer: '0010000001100000111111000110001000100010000000100000010000111000', dado: '1111111110000001101001011000000110000001101001011000000111111111', mas: '0001100000011000000110001111111111111111000110000001100000011000', pies: '0000000001100000011000000110000001111000011111100111111100000000' };
function copia(o) { return JSON.parse(JSON.stringify(o)); }

// ---------- Lo que lleva cada cuenta, guardado en este equipo ----------
var cargado = false, memoria = {}, cuenta = null, L = {}, parte = 'skin', ranura = null, antes = [], previa = false, quiere = null; // pestaña a la que saltar en cuanto tenga contenido
function leer(id, k) { try { return JSON.parse(localStorage.getItem(k + '-' + id)) || memoria[k + id]; } catch (e) { return memoria[k + id]; } }
function guardar(id, k, v) { memoria[k + id] = v; try { localStorage.setItem(k + '-' + id, JSON.stringify(v)); } catch (e) {} }
// Un look guardado puede traer piezas que ya se retiraron o cambiaron de sitio
function sano(l) { var r = {}; for (var s in l || {}) { var x = l[s]; if (Array.isArray(x) && K.POR[x[0]] && s !== 'skin' && !FALTAN[x[0]]) r[s] = [x[0], Math.min(Math.max(0, x[1] | 0), K.POR[x[0]].cs.length - 1)]; } return K.alDia(r); }
function look(id) { return K && VENTA ? sano(leer(id, 'look')) : {}; }
function anota() { if (VENTA) { guardar(cuenta, 'look', L); if (window.Conexion) Conexion.puesto(true); } }
function igual(a, b) { return RANURAS.every(function (r) { return JSON.stringify(a[r] || 0) === JSON.stringify(b[r] || 0); }); }
function lleva(c) { return c.piezas.every(function (q) { return L[q.s] && L[q.s][0] === q.id; }); }

// ---------- Miniaturas: un segundo motor chico que las dibuja de a pocas ----------
var LADO = 176, lienzo, mini = null, hechas = {}, espera = [], vivas = [], turno = 0, reloj = 0, ms = 16, previo = 0, corre = false, ojos = null;
function hazLienzo() { var c = document.createElement('canvas'); c.width = c.height = LADO; return c; }
function retrata(o, t) {
  if (!o.piel) o.piel = K.componer(o.look, o.fino, Mundo.piel); mini.piel(o.piel); if (!o.partes) o.partes = K.partes3d(o.look, o.fino);
  var c = o.cam || MINI[o.s], ids = Object.keys(o.look).map(function (s) { return o.look[s][0]; }).join(' '), e = { t: t, mini: 1, quieta: 1, rumbo: /^(espalda|cola)$/.test(o.s) ? Math.PI + .55 : o.s === 'pies' ? .65 : .42, alto: c[0], lejos: c[1], picado: o.s === 'pies' ? .3 : .12, fino: o.fino, cx: c[2] != null ? c[2] : o.s === 'posado' ? 6 : /huna|farol|reloj/.test(ids) ? 5 : /yeso|cangrejo/.test(ids) ? -4 : 0 };
  for (var k in o.partes) e[k] = o.partes[k]; mini.dibuja(e);
}
function miniatura(s, l, clave, cam, anima) {
  var c = hazLienzo(), o; c.setAttribute('aria-hidden', 'true'); if (!mini) return c; o = hechas[clave];
  if (!o) { o = hechas[clave] = { s: s, look: l, cam: cam, fino: !!l.skin && Mundo.esFino, l: [c], c: null }; espera.push(o); } else if (o.c) c.getContext('2d').drawImage(o.c, 0, 0); else o.l.push(c);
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
  cambia(function () { var a = L[q.s]; ranura = q.s; if (i == null && a && a[0] === q.id) return K.quitarDe(L, q.s); K.ponerEn(L, q, i != null ? i : a && a[0] === q.id ? a[1] : q.ini || 0); if (q.golpea) Mundo.susto(); });
  mirar(L[q.s] ? q.s : '');
}
function elige(k) {
  quiere = null; var p = PARTES.filter(function (x) { return x[0] === k; })[0]; if (k !== parte) filtro = null; parte = k; ranura = p[2].filter(function (s) { return L[s]; })[0] || null; Mundo.acercar(p[3] || null); if (Mundo.deEspaldas()) Mundo.girarA(-.28); pintar(); $('a-rejilla').scrollTop = 0;
}
function prueba(b, f) { // con el mouse encima se ve puesto; al salir vuelve lo tuyo
  b.onpointerenter = function (e) { if (e.pointerType === 'mouse') { previa = true; vestir(f()); } }; b.onpointerleave = function () { if (previa) { previa = false; vestir(); } };
}
function azar() {
  cambia(function () {
    var al = function (l) { return l[Math.random() * l.length | 0]; }, de = function (s) { return catalogo().filter(function (q) { return q.s === s && !q.premio && q.para !== 'evento' && !q.de; }); };
    for (var s in L) delete L[s]; var ss = Math.random() < .3 ? ['traje'] : ['torso', 'piernas', 'pies']; ss = ss.concat(['cabeza'], RANURAS.filter(function (s) { return !/^(cabeza|torso|piernas|pies|traje|material|medias|pasa)$/.test(s) && Math.random() < .18; })); if (Math.random() < .12) ss.push('material');
    ss.forEach(function (s) { var q = al(de(s)); if (q) K.ponerEn(L, q, Math.random() * q.cs.filter(function (k) { return !k.solo; }).length | 0); }); ranura = (PARTES.filter(function (p) { return p[0] === parte; })[0][2].filter(function (s) { return L[s]; }))[0] || null;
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
var filtro = null; // la colección elegida en la pestaña abierta
function filtrable(k) { return k === 'conj' || PARTES.some(function (p) { return p[0] === k && p[2].length; }); }
// Solo salen las colecciones que tienen algo en esta pestaña. Tocar filtra; tocar otra vez lo quita
function etiquetas() {
  var f = $('a-filtros'), x = f.scrollLeft, p = PARTES.filter(function (v) { return v[0] === parte; })[0], hay = [];
  if (filtrable(parte)) {
    var piezas = parte === 'conj' ? conjuntos().reduce(function (r, c) { return r.concat(c.piezas); }, []) : catalogo().filter(function (q) { return p[2].indexOf(q.s) >= 0 && (!q.de || L.traje && L.traje[0] === q.de); });
    var nombres = Object.keys(COLECCION).concat(Object.keys(LOTES).map(function (k) { return LOTES[k]; })).filter(function (n, i, l) { return l.indexOf(n) === i; });
    hay = nombres.filter(function (n) { return piezas.some(function (q) { return enColeccion(q, n); }); });
  }
  if (hay.indexOf(filtro) < 0) filtro = null;
  f.textContent = ''; f.hidden = !hay.length;
  hay.sort().forEach(function (n) { var b = nuevo('button', 'filtro', n); b.type = 'button'; b.dataset.k = 'f-' + n; b.setAttribute('aria-pressed', filtro === n); b.onclick = function () { filtro = filtro === n ? null : n; pintar(); $('a-rejilla').scrollTop = 0; }; f.appendChild(b); });
  f.scrollLeft = x; f.onwheel = function (e) { if (f.scrollWidth <= f.clientWidth) return; f.scrollLeft += e.deltaY || e.deltaX; e.preventDefault(); };
}
function pasa(q) { return !filtro || enColeccion(q, filtro); }

// ---------- Interfaz ----------
function tarjeta(c, n, sub, on, f) { var b = nuevo('button', 'pre'); b.type = 'button'; b.appendChild(c); b.appendChild(nuevo('b', '', n)); if (sub) b.appendChild(typeof sub === 'string' ? nuevo('small', '', sub) : sub); if (on != null) b.setAttribute('aria-pressed', !!on); b.onclick = f; return b; }
function pintar() {
  if (quiere && hayParte(quiere)) return elige(quiere);
  if (!hayParte(parte)) { parte = 'skin'; ranura = null; }
  var piel = parte === 'skin', v = $('vestidor'); $('v-skin').hidden = !piel; v.querySelector('.v-pie').hidden = !piel; $('a-rejilla').hidden = $('a-pieza').hidden = piel; $('a-pie').hidden = piel;
  var foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null; menu(); $('a-titulo').textContent = PARTES.filter(function (x) { return x[0] === parte; })[0][1]; if (piel) $('a-rejilla').textContent = ''; else { etiquetas(); rejilla(); pieza(); pie(); } if (piel) $('a-filtros').hidden = true; if (VENTA) { if (piel) { $('a-compra').hidden = true; Tienda.llegada(); } else Tienda.pintar(); }
  if (foco) { var b = v.querySelector('[data-k="' + foco + '"]'); if (b) b.focus({ preventScroll: true }); }
}
// Mini categorías del menú: antes de cada una de estas va una línea (la skin, la tienda, lo que se pone, el efecto, lo entero, lo guardado)
var TRAMO = ['ofertas', 'cabeza', 'piel', 'traje', 'looks'];
function menu() {
  var n = $('a-partes'), raya = false; n.textContent = '';
  PARTES.forEach(function (p) { if (TRAMO.indexOf(p[0]) >= 0) raya = true; if (!hayParte(p[0])) return; if (raya && n.firstChild) { var r = nuevo('span', 'raya'); r.setAttribute('aria-hidden', 'true'); n.appendChild(r); } raya = false; var b = nuevo('button', 'ran'), l = p[2].filter(function (s) { return L[s]; }); b.type = 'button'; b.dataset.k = 'p-' + p[0]; b.title = p[1]; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', p[0] === parte); b.tabIndex = p[0] === parte ? 0 : -1; b.setAttribute('aria-label', p[1] + (l.length ? ': ' + l.map(function (s) { return K.POR[L[s][0]].n; }).join(', ') : '')); b.classList.toggle('puesto', !!l.length); b.innerHTML = icono(24, MENU[p[0]]); b.onclick = function () { elige(p[0]); }; n.appendChild(b); });
}
function rejilla() {
  var g = $('a-rejilla'), y = g.scrollTop, p = PARTES.filter(function (x) { return x[0] === parte; })[0], sec = null; g.textContent = ''; if (ojos) ojos.disconnect();
  if (parte === 'looks') {
    var ls = (leer(cuenta, 'looks') || []).map(function (x) { return { n: String(x.n), l: sano(x.l) }; }), h = nuevo('span', 'hueco'), m; h.innerHTML = icono(40, IC.mas);
    m = tarjeta(h, 'Guardar este', '', null, function () { var n = 1; while (ls.some(function (x) { return x.n === 'Look ' + n; })) n++; guardar(cuenta, 'looks', ls.concat([{ n: 'Look ' + n, l: copia(L) }])); pintar(); }); m.dataset.k = 'nuevo'; m.disabled = !Object.keys(L).length || ls.some(function (x) { return igual(x.l, L); }); g.appendChild(m);
    ls.forEach(function (x, i) { var b = tarjeta(miniatura('looks', deTi(x.l), 'L' + JSON.stringify(x.l) + Mundo.sello, null, true), x.n, '', igual(x.l, L), function () { cambia(function () { L = copia(x.l); }); Mundo.gesto(12); }), q = nuevo('button', 'borra'); b.dataset.k = 'l-' + i; prueba(b, function () { return x.l; }); q.type = 'button'; q.title = 'Borrar ' + x.n; q.setAttribute('aria-label', q.title); q.innerHTML = icono(16, IC.cerrar); q.onclick = function () { ls.splice(i, 1); guardar(cuenta, 'looks', ls); pintar(); }; var d = nuevo('div', 'con-borra'); d.appendChild(b); d.appendChild(q); g.appendChild(d); });
  } else if (parte === 'ofertas' || parte === 'gustos') listas(parte).forEach(function (x) { if (x[0]) g.appendChild(nuevo('h3', '', x[0])); x[1].forEach(function (q) { dePrenda(g, q); }); });
  else if (parte === 'conj') conjuntos().filter(function (c) { return !filtro || c.piezas.some(pasa); }).forEach(function (c) {
    var b = tarjeta(miniatura('conj', deTi(c.l), 'C' + c.id + Mundo.sello, c.m, true), c.n, c.piezas.length + ' piezas', lleva(c), function () { cambia(function () { L = lleva(c) ? {} : copia(c.l); }); Mundo.gesto(12); mirar(''); }); b.dataset.k = 'c-' + c.id; b.className += ' ancha'; prueba(b, function () { return c.l; }); g.appendChild(b);
  });
  else {
    var orden = function (q) { var i = GRUPO.findIndex(function (x) { return x[0] === seccion(q); }); return p[2].indexOf(q.s) * 10 + (i < 0 ? 5 : i); };
    // Los zapatos de un disfraz solo salen si llevas ese disfraz
    catalogo().filter(function (q) { return p[2].indexOf(q.s) >= 0 && (!q.de || L.traje && L.traje[0] === q.de) && pasa(q); }).sort(function (a, b) { return orden(a) - orden(b) || b.d3 - a.d3; }).forEach(function (q) {
      var s = seccion(q); if (s && s !== sec && (p[2].length > 1 || p[0] === 'cabeza')) g.appendChild(nuevo('h3', '', s)); sec = s;
      dePrenda(g, q);
    });
  }
  g.appendChild(nuevo('p', 'ancho', VENTA ? 'Por ahora solo se ven aquí, en tu launcher.' : 'Puedes probártelos aquí. Todavía no están a la venta.'));
  if (ojos) g.querySelectorAll('canvas').forEach(function (c) { ojos.observe(c); }); correr(g); g.scrollTop = y;
}
function dePrenda(g, q) {
  var a = L[q.s], on = a && a[0] === q.id, b = tarjeta(dePieza(q, on ? a[1] : q.ini || 0), q.n, VENTA ? Tienda.etiqueta(q) : q.premio ? 'Se gana' : q.para === 'evento' ? 'De evento' : '', on, function () { pon(q); });
  b.dataset.k = q.id; prueba(b, function () { return on ? L : K.ponerEn(copia(L), q, q.ini || 0); }); g.appendChild(b);
}
// Ofertas y sugeridos los elige el server para cada jugador; una pestaña sin nada no sale
function listas(k) {
  var ve = {}; catalogo().forEach(function (q) { if (!q.de) ve[q.id] = q; });
  return (VENTA ? Tienda.listas(k) : []).map(function (x) { return [x[0], x[1].map(function (id) { return ve[id]; }).filter(Boolean)]; }).filter(function (x) { return x[1].length; });
}
function hayParte(k) { return k !== 'ofertas' && k !== 'gustos' || listas(k).length > 0; }
// Los nombres que no caben en una línea corren sin fin (dos copias seguidas). Primero se miden todos y luego se cambian
function correr(g) {
  Array.prototype.filter.call(g.querySelectorAll('.pre b'), function (b) { return b.scrollWidth > b.clientWidth + 1; }).map(function (b) { return [b, b.scrollWidth]; }).forEach(function (x) {
    var b = x[0], t = b.textContent, s = nuevo('span'), dos = nuevo('i', '', t); dos.setAttribute('aria-hidden', 'true'); s.appendChild(nuevo('i', '', t)); s.appendChild(dos);
    s.style.animationDuration = Math.max(4, (x[1] + 32) / 28) + 's'; b.textContent = ''; b.className = 'corre'; b.appendChild(s);
  });
}
function boton(cl, dib, t, f) { var b = nuevo('button', 'ui-btn ui-btn--icon' + cl); b.type = 'button'; b.innerHTML = icono(16, IC[dib]); b.title = t; b.setAttribute('aria-label', t); b.onclick = f; return b; }
function pieza() {
  var p = $('a-pieza'), a = ranura && L[ranura], q = a && K.POR[a[0]], c = parte === 'conj' && conjuntos().filter(lleva)[0], t = nuevo('p'), f; p.textContent = ''; p.hidden = parte === 'looks';
  if (c || parte === 'conj' || parte === 'looks') { if (c) { t.appendChild(nuevo('b', '', c.n)); t.appendChild(nuevo('span', '', c.t)); } else t.appendChild(nuevo('span', '', parte === 'conj' ? 'Toca uno para ponértelo entero.' : 'Guarda aquí tus combinaciones.')); p.appendChild(t); return; }
  // Sin nada elegido la franja no sale: las piezas ganan ese alto. Solo queda el aviso del disfraz
  if (!q) { if (!(L.traje && /^(torso|piernas)$/.test(parte))) { p.hidden = true; return; } t.appendChild(nuevo('span', '', 'Llevas un disfraz: otra prenda lo reemplaza.')); p.appendChild(t); return; }
  t.appendChild(nuevo('b', '', q.n)); if (q.cs.length > 1) t.appendChild(nuevo('span', '', q.cs[a[1]].n)); p.appendChild(t);
  if (q.z) { var z = K.POR[q.z], con = L.pies && L.pies[0] === q.z; f = boton('', 'pies', (con ? 'Quitar ' : 'Poner ') + z.n.toLowerCase(), function () { cambia(function () { if (con) delete L.pies; else L.pies = [z.id, a[1]]; }); }); f.dataset.k = 'zapatos'; f.setAttribute('aria-pressed', !!con); p.appendChild(f); }
  p.appendChild(boton('', 'cerrar', 'Quitar ' + q.n, function () { cambia(function () { K.quitarDe(L, q.s); }); }));
  if (q.cs.filter(veo).length > 1) { var d = nuevo('div'); d.id = 'a-colores'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Color'); q.cs.forEach(function (k, i) { if (!veo(k)) return; var b = nuevo('button', 'color'), z = k.v2 || (k.P && k.P.D !== '#ffffff' ? k.P.D : k.v); b.type = 'button'; b.dataset.k = 'color' + i; b.title = k.n; b.setAttribute('aria-label', k.n); b.setAttribute('aria-pressed', i === a[1]); b.style.background = 'linear-gradient(135deg,' + k.v + ' 60%,' + z + ' 60%)'; b.onclick = function () { pon(q, i); }; d.appendChild(b); }); p.appendChild(d); }
}
function pie() { $('a-quitar').disabled = !Object.keys(L).length; $('a-deshacer').disabled = !antes.length; }

function iniciar() {
  [['azar', 'dado', 'Al azar'], ['deshacer', 'deshacer', 'Deshacer'], ['quitar', 'nada', 'Quitar todo']].forEach(function (x) { var b = $('a-' + x[0]); b.innerHTML = icono(16, IC[x[1]]); b.title = x[2]; b.setAttribute('aria-label', x[2]); }); $('a-azar').onclick = azar;
  $('a-quitar').onclick = function () { cambia(function () { L = {}; ranura = null; }); };
  $('a-deshacer').onclick = function () { if (!antes.length) return; L = antes.pop(); anota(); vestir(); ranura = PARTES.filter(function (p) { return p[0] === parte; })[0][2].filter(function (s) { return L[s]; })[0] || null; pintar(); };
  // Si ya está tocando algo, no se le cambia de pestaña
  $('vestidor').addEventListener('pointerdown', function () { quiere = null; }, true);
  $('a-partes').addEventListener('keydown', function (e) { var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], i; if (!d) return; e.preventDefault(); i = PARTES.findIndex(function (p) { return p[0] === parte; }); var vistas = PARTES.filter(function (p) { return hayParte(p[0]); }); i = vistas.findIndex(function (p) { return p[0] === parte; }); elige(vistas[(i + d + vistas.length) % vistas.length][0]); $('a-partes').querySelector('[aria-selected=true]').focus(); });
}
// La primera vez que se entra a Personalizar: para qué están los cosméticos. Los dos dibujos son los del aviso de abajo
function explica() {
  var v = $('velo'), i = document.querySelectorAll('#v-promesa svg.c'); if (!v || !v.hidden || !window.Launcher || i.length < 2 || localStorage.getItem('explico-cosmeticos')) return;
  localStorage.setItem('explico-cosmeticos', '1');
  Launcher.abrir('¿Cosméticos?', '<p>Sí, ahora hay cosméticos en el server.</p><div class="t-porque">' + i[0].outerHTML + '<p><b>Un gracias a quien dona</b>Existen solo para que quienes donan reciban algo a cambio.</p>' + i[1].outerHTML + '<p><b>Mantener el server cuesta</b>Tenerlo encendido es caro, y las donaciones ayudan a pagarlo.</p></div>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="t-ya">Entendido</button>');
  $('t-ya').onclick = function () { Launcher.cerrar(); }; $('t-ya').focus({ preventScroll: true });
}
window.Accesorios = K && K.VIVO ? {
  mundo: function (m) { Mundo = m; }, look: look, faltan: FALTAN, catalogo: catalogo, conjuntos: conjuntos,
  abrir: function (id, ofertas) {
    if (!lienzo) { lienzo = hazLienzo(); mini = K.Motor(lienzo, { fija: true }); if (window.IntersectionObserver) ojos = new IntersectionObserver(function (l) { l.forEach(function (x) { x.target.fuera = !x.isIntersecting; }); }, { rootMargin: '40px' }); iniciar(); }
    if (id !== cuenta) antes = []; cuenta = id; L = look(id); cargado = VENTA; parte = 'skin'; vestir(); corre = true; previo = 0; requestAnimationFrame(cuadro); elige(parte);
    if (ofertas) { quiere = 'ofertas'; pintar(); } // las ofertas pueden llegar un momento después
    if (VENTA) explica();
  },
  // Lo que impide salir: hay algo puesto que todavía no se puede usar
  debeQuitar: function () { return VENTA ? Tienda.faltan() > 0 : Object.keys(L).length > 0; },
  // Para la tienda: lo que llevas, lo que está elegido y cómo se dibuja
  get venta() { return VENTA; }, pintar: pintar, comodines: function () { return Tienda.comodines(); },
  // Abre o cierra la venta con los precios del server. Lo que él no manda no tiene precio
  vender: function (si, t) {
    var antesV = VENTA; VENTA = !!si; if (VENTA) { K.PRENDAS.forEach(function (q) { q.precio = +t.precios[q.id] || 0; delete q.antes; }); K.CONJUNTOS.forEach(function (c) { c.precio = +(t.conjuntos || {})[c.id] || 0; }); Tienda.precios(t); }
    // La venta llegó con Personalizar ya abierto: recién ahora se puede leer lo guardado
    if (VENTA && !antesV && corre) { if (!Object.keys(L).length) { L = look(cuenta); vestir(); } cargado = true; }
    if (!VENTA) cargado = false;
    if (VENTA && !antesV && !corre && window.Launcher) Launcher.vestir(); // en la portada: el look recién ahora se puede leer
    if (antesV && !VENTA) { $('a-compra').hidden = true; if (!corre) vestir({}); } if (corre) pintar();
  }, saldo: function (s) { Tienda.saldo(s); if (corre) pintar(); }, puesto: function () { return copia(L); }, cargado: function () { return cargado; },
  elegida: function () { var c = parte === 'conj' && conjuntos().filter(lleva)[0], q = ranura && L[ranura] && K.POR[L[ranura][0]]; if (q && q.de) q = K.POR[q.de]; return c ? { id: c.id, n: c.n, precio: c.precio, c: c, piezas: c.piezas } : q && parte !== 'conj' && parte !== 'looks' ? { id: q.id, n: q.n, precio: q.precio || 0, q: q, piezas: [q] } : null; },
  mini: function (x) { return x.c ? miniatura('conj', deTi(x.c.l), 'C' + x.c.id + Mundo.sello, x.c.m, true) : dePieza(x.q, L[x.q.s] && L[x.q.s][0] === x.q.id ? L[x.q.s][1] : x.q.ini || 0); },
  probar: function (id) { var q = K.POR[id], p = PARTES.filter(function (x) { return x[2].indexOf(q.s) >= 0; })[0]; elige(p[0]); if (!L[q.s] || L[q.s][0] !== id) pon(q); var b = document.querySelector('[data-k="' + id + '"]'); if (b) b.scrollIntoView({ block: 'nearest' }); },
  quitarAjenas: function (mio) { cambia(function () { for (var s in L) if (!mio(K.POR[L[s][0]])) delete L[s]; }); },
  cerrar: function () { corre = false; previa = false; if (!VENTA) { L = {}; antes = []; } vestir(); Mundo.acercar(null); }
} : null;
})();
