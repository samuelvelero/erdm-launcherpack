/* La isla: escena de bloques en isométrico, dibujada por código (sin texturas del juego).
   Isla.progreso(0..1) la construye bloque a bloque; Isla.jugadores([...]) pone gente encima. */
(function () {
'use strict';
var N = 24, TW = 8, TH = 4, ALTO = 8;
var lienzo, ctx, capa, cx, W, H, ox, oy, nombres;
var semilla = 7;
function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
function fijo(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }

// ---------- Bloques: [tono superior], [lado izquierdo], [lado derecho] ----------
var B = {
  pasto:  [['#7fbf4d', '#72b043', '#8fcc5c'], ['#8a5f3d', '#7b5335', '#966a46'], ['#6d4a2f', '#603f27', '#775236'], '#66a03b'],
  tierra: [['#96704a', '#8a6541', '#a27a52'], ['#8a5f3d', '#7b5335', '#966a46'], ['#6d4a2f', '#603f27', '#775236']],
  camino: [['#c9a66a', '#bd9a5f', '#d4b278'], ['#8a5f3d', '#7b5335', '#966a46'], ['#6d4a2f', '#603f27', '#775236']],
  arena:  [['#efdca0', '#e6d193', '#f6e6b1'], ['#d8c083', '#ceb578', '#e1ca8f'], ['#b99f65', '#ae945b', '#c3aa70']],
  piedra: [['#a3a7a8', '#969a9b', '#afb3b4'], ['#858989', '#797d7d', '#909494'], ['#686b6c', '#5e6162', '#727576']],
  nieve:  [['#f7fbfb', '#e9f1f3', '#ffffff'], ['#d3dfe4', '#c7d4da', '#dfe9ed'], ['#aebdc5', '#a3b2ba', '#b9c8d0']],
  tronco: [['#b58a56', '#a77d4b', '#c29762'], ['#6b4b2b', '#5c3f23', '#785634'], ['#523820', '#472f1a', '#5d4127']],
  abedul: [['#d8c79a', '#cbb98b', '#e3d3a8'], ['#e6e2d6', '#d8d3c5', '#3a3732'], ['#b9b4a6', '#aca799', '#2f2c28']],
  hojas:  [['#57a13c', '#4b9032', '#65b148'], ['#437f2d', '#3a7226', '#4d8d35'], ['#335f22', '#2b541b', '#3b6b28']],
  cerezo: [['#f3a9c4', '#eb9ab8', '#f9bbd1'], ['#d9809f', '#cd7393', '#e38fac'], ['#b5627f', '#a95774', '#c06d8a']],
  tabla:  [['#c89c5e', '#bb9053', '#d4a96b'], ['#b98d51', '#a87e45', '#c4985b'], ['#8f6a3a', '#825f32', '#9a7442']],
  teja:   [['#d08a6a', '#c27c5d', '#dc9a7b'], ['#b36c4e', '#a56043', '#bf795b'], ['#8a4e37', '#7d442e', '#955940']],
  obsi:   [['#2c2140', '#241a36', '#3a2c54'], ['#1f1730', '#191227', '#2c2144'], ['#150f22', '#110c1b', '#201833']],
  heno:   [['#e5c13b', '#d6b02e', '#f0cf50'], ['#cda527', '#a87f1a', '#dcb638'], ['#a07c18', '#846410', '#ae8a22']],
  cobre:  [['#5fc0a0', '#52b192', '#70cdae'], ['#459c80', '#3b8d72', '#52aa8d'], ['#337660', '#2b6853', '#3c836b']]
};
var cache = {};
function tex(c, tonos, x, y, s) { var r = fijo(x + s * 13, y + s * 7); c.fillStyle = tonos[r < .62 ? 0 : r < .84 ? 1 : 2]; c.fillRect(x, y, 1, 1); }
function bloque(tipo, v) {
  var k = tipo + v; if (cache[k]) return cache[k];
  var d = B[tipo], e = document.createElement('canvas'); e.width = 16; e.height = 16; var c = e.getContext('2d');
  for (var y = 0; y < 8; y++) { var m = y < 4 ? (y + 1) * 2 : (8 - y) * 2; for (var x = 8 - m; x < 8 + m; x++) tex(c, d[0], x, y, v); }
  for (var i = 0; i < 8; i++) {
    var b = 4 + (i >> 1);
    for (var j = 0; j < 8; j++) {
      if (tipo === 'tabla' && j % 4 === 3) { c.fillStyle = d[1][1]; c.fillRect(i, b + j + 1, 1, 1); c.fillStyle = d[2][1]; c.fillRect(15 - i, b + j + 1, 1, 1); continue; }
      tex(c, d[1], i, b + j + 1, v); tex(c, d[2], 15 - i, b + j + 1, v);
    }
    if (d[3]) { var g = 1 + (fijo(i, v) > .5 ? 1 : 0); c.fillStyle = d[3]; c.fillRect(i, b + 1, 1, g); c.fillStyle = '#548830'; c.fillRect(15 - i, b + 1, 1, g); }
  }
  return (cache[k] = e);
}

// ---------- Mapa ----------
var alt = [], vox = [], luces = [], orden = [], sitios = [], ocupado = {};
function pon(x, y, z, t, extra) { vox.push({ x: x, y: y, z: z, t: t, v: (x * 3 + y * 5 + z) % 4, e: extra }); }
function suelo(x, y) { return (alt[x] && alt[x][y]) || 0; }
function arbol(x, y, copa, tronco, h) {
  var z = suelo(x, y); if (!z) return; ocupado[x + ',' + y] = 1; h = h || 3;
  for (var i = 0; i < h; i++) pon(x, y, z + i, tronco);
  for (var dz = 0; dz < 2; dz++) for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) {
    if (dz && a && b) continue; if (!a && !b && !dz) continue; pon(x + a, y + b, z + h - 1 + dz, copa);
  }
  pon(x, y, z + h + 1, copa);
}
function casa(x0, y0, an, fo, alto) {
  var z = suelo(x0 + an - 1, y0 + fo - 1), x, y, i;
  for (x = x0; x < x0 + an; x++) for (y = y0; y < y0 + fo; y++) { ocupado[x + ',' + y] = 1; }
  for (i = 0; i < alto; i++) for (x = x0; x < x0 + an; x++) for (y = y0; y < y0 + fo; y++) {
    if (x < x0 + an - 1 && y < y0 + fo - 1) continue;
    var esq = (x === x0 || x === x0 + an - 1) && y === y0 + fo - 1 || x === x0 + an - 1 && y === y0, cara = null;
    if (!esq && y === y0 + fo - 1) cara = i === 0 && x === x0 + 1 ? 'puertaI' : i === 1 ? 'ventanaI' : null;
    if (!esq && x === x0 + an - 1) cara = i === 1 ? 'ventanaD' : null;
    pon(x, y, z + i, esq ? 'tronco' : 'tabla', cara);
  }
  for (i = 0; ; i++) { // techo a dos aguas sobre el eje x
    var a = y0 - 1 + i, b = y0 + fo - i; if (a > b) break;
    for (x = x0 - (i ? 0 : 0); x < x0 + an; x++) for (y = a; y <= b; y++) if (y === a || y === b || x === x0 + an - 1 || a + 1 >= b) pon(x, y, z + alto + i, 'teja');
  }
}
function generar() {
  var x, y, z;
  for (x = 0; x < N; x++) { alt[x] = []; for (y = 0; y < N; y++) {
    var dx = x - 11.5, dy = y - 11.5, an = Math.atan2(dy, dx);
    var d = Math.sqrt(dx * dx + dy * dy) + Math.sin(an * 3 + 1) * 1.1 + Math.sin(an * 7) * .5;
    var h = d < 8.7 ? 2 : d < 10.4 ? 1 : 0;
    var m = Math.sqrt(Math.pow(x - 5.5, 2) + Math.pow(y - 7, 2)) + fijo(x, y) * .9;
    if (h && m < 4.6) h = Math.max(h, Math.round(2 + (4.6 - m) * 1.55));
    alt[x][y] = h;
  } }
  for (x = 0; x < N; x++) for (y = 0; y < N; y++) {
    h = alt[x][y]; if (!h) continue;
    var min = Math.min(h - 1, suelo(x + 1, y), suelo(x, y + 1));
    var plaza = Math.abs(x - 12) + Math.abs(y - 12) < 3, senda = (x === 12 && y > 12) || (y === 11 && x > 12 && x < 21);
    for (z = Math.max(0, min); z < h; z++) {
      var cima = z === h - 1;
      pon(x, y, z, h === 1 ? 'arena' : cima ? (h >= 7 ? 'nieve' : h >= 5 ? 'piedra' : (plaza || senda) && h === 2 ? 'camino' : 'pasto') : z >= 2 ? 'piedra' : 'tierra');
    }
  }
  casa(14, 6, 5, 3, 2); casa(7, 14, 4, 3, 2);
  // Portal a las Tierras Distantes
  for (x = 15; x < 19; x++) for (z = 0; z < 5; z++) { var borde = x === 15 || x === 18 || z === 0 || z === 4; ocupado[x + ',14'] = 1; pon(x, 14, 2 + z, borde ? 'obsi' : 'portal'); }
  // Muelle y faro de cobre
  for (y = 20; y < 25; y++) { pon(12, y, 1, 'tabla'); }
  pon(12, 24, 2, 'poste', 'farol');
  for (z = 0; z < 5; z++) pon(20, 9, suelo(20, 9) + z, z % 2 ? 'nieve' : 'cobre'); pon(20, 9, suelo(20, 9) + 5, 'lampara'); pon(20, 9, suelo(20, 9) + 6, 'cobre'); ocupado['20,9'] = 1;
  // Huerto
  for (x = 7; x < 11; x++) for (y = 11; y < 13; y++) { ocupado[x + ',' + y] = 1; pon(x, y, suelo(x, y), 'trigo'); }
  pon(12, 12, 2, 'fogata'); pon(10, 18, suelo(10, 18), 'heno'); ocupado['10,18'] = 1;
  arbol(9, 6, 'hojas', 'tronco', 4); arbol(12, 4, 'cerezo', 'tronco', 3); arbol(4, 12, 'hojas', 'abedul', 4); arbol(5, 15, 'cerezo', 'tronco', 3);
  arbol(6, 18, 'hojas', 'tronco', 3); arbol(11, 8, 'hojas', 'abedul', 3); arbol(18, 11, 'hojas', 'tronco', 2 + 1);
  pon(13, 14, 2, 'poste', 'farol'); pon(14, 10, 2, 'poste', 'farol');
  for (x = 2; x < 22; x++) for (y = 2; y < 22; y++) if (suelo(x, y) === 2 && !ocupado[x + ',' + y] && fijo(x * 3, y * 9) > .84 && Math.abs(x - 12) + Math.abs(y - 12) > 3 && x !== 12 && y !== 11) pon(x, y, 2, fijo(y, x) > .4 ? 'hierba' : 'flor');
  vox.sort(function (a, b) { return (a.x + a.y) - (b.x + b.y) || a.z - b.z || a.x - b.x; });
  orden = vox.map(function (v, i) { return { i: i, k: v.z * 6 + (B[v.t] ? 0 : 8) + Math.hypot(v.x - 12, v.y - 12) * .9 + azar() * 5 }; }).sort(function (a, b) { return a.k - b.k; });
  orden.forEach(function (o, n) { vox[o.i].n = n; });
  sitios = [[14, 18], [10, 19], [18, 17], [12, 22], [16, 20], [12, 17], [19, 13], [8, 19], [15, 16], [20, 11], [11, 21], [17, 15], [13, 20], [9, 20], [18, 19], [13, 11]];
}

// ---------- Horas ----------
var HORAS = {
  noche:     { cielo: ['#0d1230', '#141b42', '#1d2756', '#2a3568'], mar: ['#142650', '#183060', '#1f3c72'], tinte: 'rgba(14,20,66,.56)', nube: '#2f3a6e', luz: 1 },
  amanecer:  { cielo: ['#5d6fb0', '#a184b4', '#e39a9c', '#f8c58f'], mar: ['#3f6da0', '#4d7cab', '#7d93b4'], tinte: 'rgba(240,140,90,.16)', nube: '#fbdcc0', luz: 1 },
  dia:       { cielo: ['#4aa3e0', '#62b4e8', '#82c7ef', '#a9dcf4'], mar: ['#2779b8', '#2f87c4', '#4a9fd4'], tinte: null, nube: '#ffffff', luz: 0 },
  atardecer: { cielo: ['#3d3f7c', '#7e4f8b', '#cf6a72', '#f3a35f'], mar: ['#2f4a80', '#3d5a8e', '#85688f'], tinte: 'rgba(200,80,70,.24)', nube: '#e89a86', luz: 1 }
};
function horaActual() { var h = new Date().getHours(); return h < 5 || h >= 19 ? 'noche' : h < 7 ? 'amanecer' : h < 17 ? 'dia' : 'atardecer'; }

function sx(x, y) { return ox + (x - y) * TW; }
function sy(x, y, z) { return oy + (x + y) * TH - z * ALTO; }
function r(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(x, y, w, h); }

function figura(c, x, y, col, t) {
  var b = t % 24 < 2 ? 1 : 0;
  r(c, '#1e1e1f', x - 3, y - 13 + b, 7, 14 - b);
  r(c, col.piel, x - 2, y - 12 + b, 5, 4); r(c, col.pelo, x - 2, y - 12 + b, 5, 2);
  r(c, '#1e1e1f', x - 1, y - 9 + b, 1, 1); r(c, '#1e1e1f', x + 1, y - 9 + b, 1, 1);
  r(c, col.ropa, x - 2, y - 8 + b, 5, 4); r(c, col.pant, x - 2, y - 4, 5, 4); r(c, '#1e1e1f', x, y - 2, 1, 2);
}
var ROPAS = ['#ef6a5c', '#5aa9e6', '#f2b01e', '#6cc04a', '#b07ae0', '#e88bb0', '#3fb8a0', '#d0d1d4'], PELOS = ['#3b2616', '#6b4423', '#1d1a1a', '#b5792f', '#8b2f2f', '#5b4a8f'];
function colorDe(n) { var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; return { ropa: ROPAS[h % 8], pelo: PELOS[(h >> 4) % 6], pant: ['#2f4a80', '#48494a', '#5b3f2a'][(h >> 7) % 3], piel: ['#e8b98f', '#c98f63', '#f1cba6', '#8d5a3a'][(h >> 9) % 4] }; }

function especial(c, v, x, y, t, noche) { // x,y = esquina del sprite de 16x16
  var i, j;
  switch (v.t) {
    case 'portal':
      for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) { var q = Math.sin((i + v.x * 8) * .8 + (j - v.z * 8) * .5 + t * .22) + Math.sin((j + v.z * 8) * .9 - t * .15); r(c, q > .8 ? '#c8fdff' : q > -.3 ? '#00e0ff' : '#0a4dff', x + i, y + 5 + (i >> 1) + j, 1, 1); }
      break;
    case 'fogata': r(c, '#5c3f23', x + 4, y + 10, 8, 2); r(c, '#472f1a', x + 5, y + 12, 6, 1); var f = t % 6 < 3 ? 1 : 0;
      r(c, '#0a6cff', x + 5, y + 5 + f, 6, 5 - f); r(c, '#00e0ff', x + 6, y + 3 + f, 3 + f, 6 - f); r(c, '#e6fcff', x + 7, y + 7, 2, 2); break;
    case 'poste': r(c, '#523820', x + 7, y + 2, 2, 9); r(c, '#1e1e1f', x + 5, y - 4, 6, 6); r(c, noche ? '#8ff6ff' : '#00e0ff', x + 6, y - 3, 4, 4); break;
    case 'lampara': c.drawImage(bloque('heno', 0), x, y); r(c, noche ? '#fff1b0' : '#f7d774', x + 2, y + 8, 4, 4); r(c, noche ? '#ffd866' : '#dcb648', x + 10, y + 8, 4, 4); break;
    case 'trigo': for (i = 0; i < 4; i++) { r(c, '#8aa83a', x + 3 + i * 3, y + 7 + (i % 2) * 2, 1, 4); r(c, '#e5c13b', x + 2 + i * 3, y + 4 + (i % 2) * 2, 2, 4); } break;
    case 'hierba': r(c, '#5f9c38', x + 5, y + 8, 1, 4); r(c, '#6fb045', x + 7, y + 6, 1, 6); r(c, '#5f9c38', x + 9, y + 8, 1, 4); break;
    case 'flor': r(c, '#4b9032', x + 7, y + 7, 1, 4); r(c, ['#ef6a5c', '#ffffff', '#ffc93d', '#b07ae0'][v.v], x + 6, y + 5, 3, 2); break;
  }
}
function cara(c, v, x, y, noche) {
  var vid = noche ? '#ffd866' : '#9fd6ee', b = noche ? '#fff1b0' : '#d6f0fa', i;
  if (v.e === 'puertaI') for (i = 2; i < 7; i++) { r(c, '#5c3f23', x + i, y + 6 + (i >> 1), 1, 7); }
  if (v.e === 'ventanaI') for (i = 2; i < 6; i++) { r(c, vid, x + i, y + 7 + (i >> 1), 1, 3); if (i === 2) r(c, b, x + i, y + 8, 1, 1); }
  if (v.e === 'ventanaD') for (i = 2; i < 6; i++) { r(c, vid, x + 15 - i, y + 7 + (i >> 1), 1, 3); if (i === 2) r(c, b, x + 13, y + 8, 1, 1); }
}

var prog = 1, meta = 1, tick = 0, gente = [], hora = null, quieto = false, caen = {}, ultimo = 0, reloj = 0;
function cieloYmar(P) {
  var hz = Math.round(H * .4), n = P.cielo.length, i, x, y;
  for (i = 0; i < n; i++) { y = Math.round(hz * i / n); r(ctx, P.cielo[i], 0, y, W, Math.ceil(hz / n) + 1); if (i) for (x = 0; x < W; x += 2) r(ctx, P.cielo[i], x + (i % 2), y - 1, 1, 1); }
  if (P === HORAS.noche) for (i = 0; i < 60; i++) { if ((i * 7 + (tick >> 3)) % 41 === 0) continue; r(ctx, i % 5 ? '#8f9bd0' : '#ffffff', Math.floor(fijo(i, 1) * W), Math.floor(fijo(i, 2) * hz * .9), 1, 1); }
  for (i = 0; i < 6; i++) { var an = 30 + Math.floor(fijo(i, 5) * 34); x = Math.floor((fijo(i, 6) * (W + 120) + tick * .12 * (1 + i % 3 * .4)) % (W + 120)) - 70; y = Math.floor(hz * (.12 + fijo(i, 8) * .55)); r(ctx, P.nube, x, y + 4, an, 5); r(ctx, P.nube, x + 6, y, an - 18, 4); }
  r(ctx, P.mar[2], 0, hz, W, 2); r(ctx, P.mar[1], 0, hz + 2, W, Math.round(H * .13)); r(ctx, P.mar[0], 0, hz + 2 + Math.round(H * .13), W, H);
  for (i = 0; i < 90; i++) { var fy = fijo(i, 11); y = hz + 5 + Math.floor(fy * fy * (H - hz)); x = Math.floor((fijo(i, 12) * W + (tick >> 3) * (i % 2 ? 1 : -1) + W * 9) % W); r(ctx, P.mar[2], x, y, 3 + Math.floor(fy * 6), 1); }
}
function dibujar() {
  var P = HORAS[hora || horaActual()], noche = !!P.luz, i, v, x, y, visibles = prog * vox.length;
  cieloYmar(P);
  cx.clearRect(0, 0, W, H);
  // agua clara alrededor: la silueta de lo que va a haber
  for (x = -1; x <= N; x++) for (y = -1; y <= N; y++) if (!suelo(x, y) && (suelo(x + 1, y) || suelo(x - 1, y) || suelo(x, y + 1) || suelo(x, y - 1)) || suelo(x, y) && prog < 1) {
    var a = sx(x, y), b = sy(x, y, 0) + 4 - (((tick >> 3) + x + y) % 4 === 0 ? 1 : 0);
    cx.fillStyle = suelo(x, y) ? '#5bb4d6' : '#7fcbe2'; for (i = 0; i < 8; i++) { var m = i < 4 ? (i + 1) * 2 : (8 - i) * 2; cx.fillRect(a - m, b + i, m * 2, 1); }
  }
  // barca
  if (prog > .97) { x = sx(14, 23.4); y = sy(14, 23.4, 0) + 4 + ((tick >> 4) % 2); r(cx, '#472f1a', x - 9, y, 18, 5); r(cx, '#a87e45', x - 8, y + 1, 16, 2); r(cx, '#825f32', x - 7, y + 3, 14, 2); r(cx, '#c4985b', x - 2, y + 1, 3, 2); }
  var pers = {}; if (prog > .97) gente.forEach(function (g) { var k = g.s[0] + g.s[1]; (pers[k] = pers[k] || []).push(g); });
  var filaAnt = -1; luces.length = 0;
  function ponGente(k) { (pers[k] || []).forEach(function (g) { var z = suelo(g.s[0], g.s[1]) || 2; figura(cx, sx(g.s[0], g.s[1]), sy(g.s[0], g.s[1], z) + 5, g.c, tick + g.f); }); }
  for (i = 0; i < vox.length; i++) {
    v = vox[i];
    if (v.x + v.y !== filaAnt) { for (var k = filaAnt; k < v.x + v.y; k++) ponGente(k); filaAnt = v.x + v.y; }
    if (v.n >= visibles) continue;
    x = sx(v.x, v.y) - 8; y = sy(v.x, v.y, v.z) - 4;
    var falta = visibles - v.n, cae = prog < 1 && falta < 26 ? Math.round((26 - falta) * 2.2) : 0; y -= cae;
    if (B[v.t]) { cx.drawImage(bloque(v.t, v.v), x, y); if (v.e) cara(cx, v, x, y, false); } else especial(cx, v, x, y, tick, false);
    if (!cae && (v.t === 'fogata' || v.t === 'poste' || v.t === 'lampara' || v.t === 'portal' || (v.e && v.e[0] === 'v'))) luces.push([v, x, y]);
  }
  for (k = filaAnt; k < 60; k++) ponGente(k);
  if (P.tinte) { cx.globalCompositeOperation = 'source-atop'; r(cx, P.tinte, 0, 0, W, H); cx.globalCompositeOperation = 'source-over'; }
  if (noche) luces.forEach(function (l) {
    var v = l[0]; if (v.e && v.e[0] === 'v') cara(cx, v, l[1], l[2], true); else especial(cx, v, l[1], l[2], tick, true);
    if (v.t === 'portal') return;
    var R = v.t === 'fogata' ? 34 : v.t === 'lampara' ? 30 : v.e === 'farol' ? 18 : 9, px = l[1] + 8, py = l[2] + (v.e === 'farol' ? 0 : 9);
    cx.globalCompositeOperation = 'lighter';
    // Fuego de almas en fogata y postes; las casas y el faro siguen cálidos
    for (var q = 3; q; q--) { cx.fillStyle = v.t !== 'lampara' && !(v.e && v.e[0] === 'v') ? 'rgba(0,150,255,.12)' : 'rgba(255,150,50,.09)'; var rr = R * q / 3 | 0; var ry = Math.round(rr * .7); for (var yy = -ry; yy <= ry; yy++) { var w = Math.round(rr * 1.4 * Math.sqrt(1 - yy * yy / (ry * ry + 1))); cx.fillRect(px - w, py + yy, w * 2, 1); } }
    cx.globalCompositeOperation = 'source-over';
  });
  ctx.drawImage(capa, 0, 0);
}
function etiquetas() {
  if (!nombres) return; nombres.textContent = '';
  if (prog < .97) return;
  var puestas = [];
  gente.forEach(function (g) {
    var X = sx(g.s[0], g.s[1]) * 2, Y = sy(g.s[0], g.s[1], suelo(g.s[0], g.s[1]) || 2) * 2, an = g.n.length * 9 + 16;
    if (puestas.some(function (p) { return Math.abs(p[0] - X) < (p[2] + an) / 2 + 4 && Math.abs(p[1] - Y) < 26; })) return; puestas.push([X, Y, an]);
    var e = document.createElement('span'); e.textContent = g.n; var z = suelo(g.s[0], g.s[1]) || 2;
    e.style.left = sx(g.s[0], g.s[1]) * 2 + 'px'; e.style.top = (sy(g.s[0], g.s[1], z) - 10) * 2 + 'px'; nombres.appendChild(e);
  });
}
function medir() {
  var b = lienzo.getBoundingClientRect(); W = Math.max(160, Math.ceil(b.width / 2)); H = Math.max(120, Math.ceil(b.height / 2));
  lienzo.width = capa.width = W; lienzo.height = capa.height = H;
  var movil = innerWidth <= 820; ox = Math.round(movil ? W / 2 : (W - 172) / 2); oy = Math.round(movil ? H - 172 : H * .53 - 78);
  dibujar(); etiquetas();
}
function cuadro(ms) {
  requestAnimationFrame(cuadro);
  if (quieto || document.hidden) return;
  var rapido = prog !== meta; if (ms - ultimo < (rapido ? 33 : 83)) return; ultimo = ms;
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches || rapido) tick += rapido ? .4 : 1;
  tick = rapido ? tick : Math.floor(tick);
  if (rapido) { var antes = prog; prog += Math.sign(meta - prog) * Math.min(Math.abs(meta - prog), Math.max(.004, Math.abs(meta - prog) * .12)); if ((antes < .97) !== (prog < .97)) etiquetas(); }
  dibujar();
}
window.Isla = {
  iniciar: function (c, n) { lienzo = c; nombres = n; ctx = c.getContext('2d'); capa = document.createElement('canvas'); cx = capa.getContext('2d'); generar(); medir(); addEventListener('resize', medir); requestAnimationFrame(cuadro); },
  progreso: function (p, yaMismo) { meta = Math.max(0, Math.min(1, p)); if (yaMismo) { prog = meta; dibujar(); etiquetas(); } },
  jugadores: function (ns) { gente = ns.slice(0, 16).map(function (n, i) { return { n: n, s: sitios[i], c: colorDe(n), f: i * 7 }; }); etiquetas(); },
  hora: function (h) { hora = h; dibujar(); },
  dormir: function (s) { quieto = s; },
  // Copia un recorte de la isla terminada, a otra hora, en un lienzo chico
  muestra: function (c, h) { var p = prog, ho = hora, g = gente; prog = 1; hora = h; gente = []; dibujar(); c.imageSmoothingEnabled = false; c.drawImage(lienzo, ox - 70, oy + 26, 140, 66, 0, 0, 140, 66); prog = p; hora = ho; gente = g; dibujar(); },
  _medir: medir
};
})();
