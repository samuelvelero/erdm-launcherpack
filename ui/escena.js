/* La escena del launcher en 3D: tú al frente, la isla detrás y en ella quien está conectado, cada uno con su skin.
   WebGL sin librerías y texturas dibujadas aquí, para que funcione sin internet y sin arte de nadie.
     var e = Escena(canvas, nombres)  -> null si el equipo no puede con WebGL
     e.yo(nombre)                      quién eres; e.skin(imagen, fino?) -> bool; e.fino(bool); e.esFino; e.png(); e.gesto()
     e.jugadores([nombre...])          quien está en el server; e.pieles({ nombre: { png, fino } }) sus skins
     e.clicYo / e.sobreYo(bool)        avisos: te hicieron clic, o el mouse está encima tuyo
     e.ropa(look)                      accesorios del catálogo (cos-ropa.js); e.acercar([alto, cerca]) y e.girarA(ángulo) para enseñarlos
     e.progreso(0..1, yaMismo?)        construye la isla bloque a bloque; e.vista('portada'|'vestidor'); e.hora(h); e.dormir(bool); e.muestra(ctx, hora)
   Medidas: 1 = un bloque = 16 píxeles de textura. El jugador mide 1,875 bloques, como en el juego. */
(function () {
'use strict';
// ---------- Matrices 4×4 por columnas ----------
function por(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var f = 0; f < 4; f++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + f] * b[c * 4 + k]; o[c * 4 + f] = s; } return o; }
function mover(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
function escala(s) { return new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]); }
function girar(e, a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array(e === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : e === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
function azarDe(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function fijo(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function entre(a, b, t) { return a + (b - a) * t; }
function tope(v, a, b) { return v < a ? a : v > b ? b : v; }

// ---------- Texturas: 16×16, dibujadas píxel a píxel ----------
var TEX = ['pasto', 'pastoL', 'tierra', 'camino', 'arena', 'piedra', 'adoquin', 'nieve', 'tronco', 'troncoT', 'abedul', 'abedulT', 'hojas', 'cerezo', 'tabla', 'teja', 'obsi', 'portal', 'heno', 'henoT', 'cobre', 'farol', 'ventana', 'puertaA', 'puertaB', 'lampara', 'hierba', 'flor', 'flor2', 'fuego', 'brasa', 'poste', 'nieveL', 'ladrillo', 'blanco', 'flor3'], LADO = 8; // 8×8 casillas de 16
function dibujarTexturas() {
  var c = document.createElement('canvas'); c.width = c.height = LADO * 16; var x = c.getContext('2d');
  TEX.forEach(function (n, k) {
    var ox = (k % LADO) * 16, oy = Math.floor(k / LADO) * 16, az = azarDe(k * 977 + 31);
    function p(i, j, col) { if (i < 0 || j < 0 || i > 15 || j > 15) return; x.fillStyle = col; x.fillRect(ox + i, oy + j, 1, 1); }
    function r(i, j, w, h, col) { x.fillStyle = col; x.fillRect(ox + i, oy + j, w, h); }
    // Manchas: el ruido del juego va en grupitos de píxeles, no punto a punto
    function manchas(l, tam) { r(0, 0, 16, 16, l[0]); for (var q = 0; q < 70; q++) { var i = az() * 16 | 0, j = az() * 16 | 0, w = 1 + (az() * tam | 0), col = l[1 + (az() * (l.length - 1) | 0)]; for (var a = 0; a < w; a++) p((i + a) % 16, j, col); if (az() > .6) p(i, (j + 1) % 16, col); } }
    var i, j;
    switch (n) {
      case 'pasto': manchas(['#74b04a', '#68a341', '#7fbd53', '#5f983b', '#86c65a'], 2); break;
      case 'pastoL': manchas(['#86603f', '#79553a', '#966c4a', '#6b4a32', '#8f6743'], 3); for (i = 0; i < 16; i++) { var h = 3 + (az() * 2.4 | 0); for (j = 0; j < h; j++) p(i, j, ['#74b04a', '#68a341', '#7fbd53', '#5f983b'][az() * 4 | 0]); p(i, h, '#5b4029'); } break;
      case 'tierra': manchas(['#86603f', '#79553a', '#966c4a', '#6b4a32', '#8f6743'], 3); break;
      case 'camino': manchas(['#b8935a', '#a98650', '#c6a267', '#9b7a48', '#d0ad72'], 3); break;
      case 'arena': manchas(['#e6d6a0', '#dccb93', '#efe1b2', '#d4c189'], 2); break;
      case 'piedra': manchas(['#8b8f92', '#7f8386', '#969a9d', '#777b7e'], 5); break;
      case 'ladrillo': case 'adoquin':
        r(0, 0, 16, 16, '#5c6065');
        (n === 'adoquin' ? [[0, 0, 5, 4], [6, 0, 4, 3], [11, 0, 5, 5], [0, 5, 4, 5], [5, 4, 5, 5], [11, 6, 5, 4], [0, 11, 6, 5], [7, 10, 4, 6], [12, 11, 4, 5]] : [[0, 0, 7, 7], [8, 0, 8, 7], [0, 8, 3, 7], [4, 8, 8, 7], [13, 8, 3, 7]]).forEach(function (b) { r(b[0], b[1], b[2], b[3], '#90959a'); r(b[0], b[1], b[2], 1, '#a9aeb3'); r(b[0], b[1] + b[3] - 1, b[2], 1, '#797e83'); for (var q = 0; q < 4; q++) p(b[0] + (az() * b[2] | 0), b[1] + (az() * b[3] | 0), az() > .5 ? '#9ba0a5' : '#83888d'); });
        break;
      case 'nieve': manchas(['#f4f9fb', '#e8f0f4', '#ffffff'], 3); break;
      case 'nieveL': manchas(['#8b8f92', '#7f8386', '#969a9d', '#777b7e'], 5); for (i = 0; i < 16; i++) { h = 3 + (az() * 3 | 0); for (j = 0; j < h; j++) p(i, j, az() > .3 ? '#f4f9fb' : '#dfe9ee'); } break;
      case 'tronco': for (i = 0; i < 16; i++) { var t = ['#6d4e2e', '#5c4126', '#7a5936', '#4e3620'][[0, 1, 2, 0, 3, 0, 2, 1, 0, 2, 3, 1, 0, 2, 0, 1][i]]; for (j = 0; j < 16; j++) p(i, j, az() > .82 ? '#5a3f25' : t); } break;
      case 'abedul': manchas(['#e4e2d8', '#d8d5c9', '#efede4', '#cfccbf'], 3); for (i = 0; i < 9; i++) r(az() * 13 | 0, az() * 16 | 0, 2 + (az() * 3 | 0), 1, az() > .4 ? '#3a3732' : '#6b675d'); break;
      case 'troncoT': case 'abedulT': var T = n === 'troncoT' ? ['#b38b57', '#9c7646', '#6d4e2e'] : ['#d6c592', '#c2af7b', '#dedbd0']; r(0, 0, 16, 16, T[2]); r(1, 1, 14, 14, T[0]); [[3, 3, 10], [6, 6, 4]].forEach(function (q) { r(q[0], q[1], q[2], q[2], T[1]); r(q[0] + 1, q[1] + 1, q[2] - 2, q[2] - 2, T[0]); }); break;
      case 'hojas': case 'cerezo': var L = n === 'hojas' ? ['#4c9135', '#3f7c2b', '#5aa440', '#346a23'] : ['#f0a3c0', '#e58bae', '#f8bdd3', '#d5779b'];
        for (i = 0; i < 16; i++) for (j = 0; j < 16; j++) { var v = fijo(i * 1.7 + k, j * 2.3); if (v > .9) continue; p(i, j, L[v < .4 ? 0 : v < .6 ? 1 : v < .8 ? 2 : 3]); } break;
      case 'tabla': for (j = 0; j < 16; j++) for (i = 0; i < 16; i++) p(i, j, j % 4 === 3 ? '#8d6a3b' : (i + (j >> 2) * 7) % 16 === 15 ? '#9a7443' : ['#bd9256', '#b48a4f', '#c69c60'][az() < .6 ? 0 : az() < .5 ? 1 : 2]); break;
      case 'teja': for (j = 0; j < 16; j++) for (i = 0; i < 16; i++) { var f = j >> 2, m = (i + (f % 2) * 4) % 8; p(i, j, j % 4 === 3 ? '#7d3f34' : m === 7 ? '#8f4a3c' : j % 4 === 0 ? '#cd7a63' : az() > .75 ? '#ab5b49' : '#b96552'); } break;
      case 'obsi': manchas(['#1b1430', '#120d22', '#2a1f49', '#0d0918', '#3a2b63'], 3); break;
      case 'heno': for (i = 0; i < 16; i++) for (j = 0; j < 16; j++) p(i, j, ['#d9b23a', '#c69d2b', '#e8c650', '#b0881f'][(i * 3 + (az() * 2 | 0)) % 4]); r(0, 3, 16, 2, '#a5482f'); r(0, 11, 16, 2, '#a5482f'); r(0, 4, 16, 1, '#7f3421'); r(0, 12, 16, 1, '#7f3421'); break;
      case 'henoT': manchas(['#d9b23a', '#c69d2b', '#e8c650', '#b0881f'], 1); r(3, 0, 1, 16, '#a5482f'); r(12, 0, 1, 16, '#a5482f'); break;
      case 'cobre': r(0, 0, 16, 16, '#55b394'); r(0, 0, 16, 1, '#7ad0b2'); r(0, 0, 1, 16, '#7ad0b2'); r(0, 15, 16, 1, '#38836b'); r(15, 0, 1, 16, '#38836b'); r(7, 1, 2, 14, '#479c80'); r(1, 7, 14, 2, '#479c80'); for (i = 0; i < 14; i++) p(1 + az() * 14 | 0, 1 + az() * 14 | 0, '#6ac4a5'); break;
      case 'ventana': r(0, 0, 16, 16, '#6d4e2e'); r(1, 1, 14, 14, '#ffd98a'); r(1, 1, 14, 3, '#ffeebb'); r(7, 1, 2, 14, '#6d4e2e'); r(1, 7, 14, 2, '#6d4e2e'); break;
      case 'puertaA': case 'puertaB': r(0, 0, 16, 16, '#6b4b2b'); r(1, 0, 14, 16, '#7d5a35'); r(1, n === 'puertaA' ? 1 : 15, 14, 1, '#5a3e23'); r(3, 3, 4, 4, n === 'puertaA' ? '#ffd98a' : '#6b4b2b'); r(9, 3, 4, 4, n === 'puertaA' ? '#ffd98a' : '#6b4b2b'); r(3, 9, 4, 4, '#6b4b2b'); r(9, 9, 4, 4, '#6b4b2b'); if (n === 'puertaB') r(12, 0, 2, 2, '#d8d8d8'); break;
      case 'lampara': r(0, 0, 16, 16, '#fff0b8'); r(0, 0, 16, 2, '#c89033'); r(0, 14, 16, 2, '#c89033'); r(0, 0, 2, 16, '#c89033'); r(14, 0, 2, 16, '#c89033'); r(7, 2, 2, 12, '#e8b850'); r(2, 7, 12, 2, '#e8b850'); break;
      case 'farol': r(0, 0, 16, 16, '#2a2f3a'); r(2, 2, 12, 12, '#6df6ff'); r(4, 4, 8, 8, '#d6feff'); r(7, 2, 2, 12, '#19b9e0'); break;
      case 'poste': for (i = 0; i < 16; i++) for (j = 0; j < 16; j++) p(i, j, az() > .8 ? '#4a321d' : i % 4 === 0 ? '#573c23' : '#66482b'); break;
      case 'hierba': [[3, 7], [5, 3], [7, 8], [8, 2], [10, 6], [12, 4], [13, 9], [2, 11]].forEach(function (b, q) { for (j = b[1]; j < 16; j++) p(b[0] + (j < b[1] + 3 ? (q % 2 ? 1 : -1) : 0), j, j < b[1] + 4 ? '#7fbd53' : '#5f983b'); }); break;
      case 'flor': case 'flor2': case 'flor3': var F = { flor: ['#e8463c', '#a82a26'], flor2: ['#5cc8ff', '#2f8fd0'], flor3: ['#ffffff', '#ffd23d'] }[n]; r(7, 9, 1, 7, '#4c8a34'); p(6, 12, '#5f983b'); p(8, 11, '#5f983b'); r(6, 5, 4, 4, F[0]); r(5, 6, 6, 2, F[0]); r(7, 6, 2, 2, F[1]); break;
      case 'fuego': ['......a.........', '......aa........', '.a....aba....a..', '.aa..abba...aa..', '..a..abbba..aba.', '..aa.abcba.abba.', '.abaabbcbbaabba.', '.abbabccbbabbba.', '.abbbbccccbbcba.', 'abbcbccccbbccba.', 'abccbccdccbcccba', 'abccccdddccccdba', 'abccdcdddcddcdba', '.bcdddddddddccb.', '.bccdddddddddcb.', '..bccddddddccb..'].forEach(function (f, j) { f.split('').forEach(function (q, i) { if (q !== '.') p(i, j, { a: '#0a5cff', b: '#00a8ff', c: '#4df0ff', d: '#e6fdff' }[q]); }); }); break;
      case 'brasa': manchas(['#2b2f3a', '#1b8fb8', '#3b2c20', '#0e5f86'], 2); break;
      case 'portal': case 'blanco': r(0, 0, 16, 16, '#fff'); break;
    }
  });
  return c;
}

// ---------- La isla, bloque a bloque ----------
var HX = .5, HZ = .5; // donde estás tú
var FUEGO = [-2, 0, -6], PORTAL = [6, 1, -17];
function altura(x, z) { // cuántos bloques sube el suelo; -9 = mar
  var dx = x + .5 - HX, dz = (z + 11) * .9, an = Math.atan2(dz, dx), d = Math.hypot(dx, dz) + Math.sin(an * 3 + 1) * 1.2 + Math.sin(an * 7) * .6;
  if (z > -4) d = Math.abs(dx) * .9;
  if (d > 16.5) return -9; if (d > 14.6) return -1;
  var h = z < -10.5 + Math.sin(x * .55) * .8 ? 1 : 0;
  var m = Math.hypot(x + 9, (z + 25) * 1.1) + fijo(x, z) * .8; if (m < 6.5) h = Math.max(h, Math.round(1 + (6.5 - m) * 1.3));
  if (d > 12.8) h = Math.min(h, 0);
  return h;
}
function crearMundo() {
  var bl = {}, lista = [], sueltos = [], luces = [];
  function k(x, y, z) { return x + ',' + y + ',' + z; }
  function pon(x, y, z, t) { if (!bl[k(x, y, z)]) lista.push([x, y, z]); bl[k(x, y, z)] = t; }
  function hay(x, y, z) { return !!bl[k(x, y, z)]; }
  // Caja suelta en píxeles, para lo que no llena un bloque. caras: textura o [arriba, lados]
  function caja(x, y, z, px, t, luz) { sueltos.push({ b: [x, y, z], px: px, t: typeof t === 'string' ? [t, t] : t, luz: luz }); }
  function planta(x, y, z, t, luz) { sueltos.push({ b: [x, y, z], cruz: t, luz: luz }); }
  function luz(x, y, z, R, col) { luces.push([x, y, z, R, col]); }
  var CEL = [.1, .62, 1], CAL = [1, .56, .2], x, z, y, h, i, ocupado = {};
  for (x = -22; x <= 22; x++) for (z = -27; z <= 3; z++) {
    h = altura(x, z); if (h === -9) continue;
    var plaza = Math.hypot(x + .5 - HX, (z + 3.5) * 1.05) < 4.6 + fijo(x, z) * 1.1, senda = Math.abs(x - (z > -8 ? 2 : z > -12 ? 4 : 5)) <= 1 && z < -6 && z > -17, cima = h === -1 ? 'arena' : h >= 7 ? 'nieve' : h >= 4 ? 'piedra' : plaza ? (fijo(x * 3, z * 5) > .7 ? 'adoquin' : fijo(x, z * 7) > .12 ? 'ladrillo' : 'pasto') : senda && fijo(x * 9, z) > .25 ? 'camino' : 'pasto';
    if (plaza || senda) ocupado[x + ',' + z] = 1;
    var bajo = h; for (i = 0; i < 4; i++) { var v = altura(x + [1, -1, 0, 0][i], z + [0, 0, 1, -1][i]); bajo = Math.min(bajo, v === -9 ? -3 : v); }
    pon(x, h - 1, z, cima); for (y = h - 2; y >= bajo - 1; y--) pon(x, y, z, h >= 4 ? 'piedra' : h === -1 ? 'arena' : 'tierra');
  }
  function suelo(x, z) { return altura(x, z); }
  function arbol(x, z, hojas, tr, alto) {
    var b = suelo(x, z); if (b < 0) return; ocupado[x + ',' + z] = 1;
    for (var i = 0; i < alto; i++) pon(x, b + i, z, tr);
    for (var dy = -2; dy <= 1; dy++) { var R = dy < 0 ? 2 : 1; for (var a = -R; a <= R; a++) for (var c = -R; c <= R; c++) { if (Math.abs(a) === R && Math.abs(c) === R && (dy > 0 || fijo(x + a * 3 + dy, z + c) > .35)) continue; if (!hay(x + a, b + alto + dy, z + c)) pon(x + a, b + alto + dy, z + c, hojas); } }
  }
  function casa(x0, z0, an, fo, alto) { // z0 es la fachada
    var b = suelo(x0 + 1, z0), a, c, i, medio = x0 + (an >> 1);
    for (i = 0; i < alto; i++) for (a = 0; a < an; a++) for (c = 0; c < fo; c++) { if (a && a < an - 1 && c && c < fo - 1) continue; var esq = (a === 0 || a === an - 1) && (c === 0 || c === fo - 1); ocupado[(x0 + a) + ',' + (z0 - c)] = 1; var X = x0 + a, t = esq ? 'tronco' : i === 0 ? 'adoquin' : 'tabla'; if (c === 0 && X === medio && i < 2) t = i ? 'puertaA' : 'puertaB'; if (c === 0 && i === 1 && !esq && X !== medio && (a === 1 || a === an - 2)) { t = 'ventana'; luz(X + .5, b + 1.5, z0 + 1.4, 3.2, CAL); } pon(X, b + i, z0 - c, t); }
    for (i = 0; i <= Math.ceil(an / 2); i++) for (c = -1; c <= fo; c++) { var l = x0 - 1 + i, d = x0 + an - i; if (l > d) break; pon(l, b + alto + i - 1, z0 - c, 'teja'); pon(d, b + alto + i - 1, z0 - c, 'teja'); if (c === 0 || c === fo - 1) for (a = l + 1; a < d; a++) pon(a, b + alto + i - 1, z0 - c, i === 1 && a === medio ? 'ventana' : 'tabla'); }
    luz(medio + .5, b + 2, z0 + 1.5, 3.5, CAL);
  }
  casa(-9, -14, 5, 5, 3);
  // Portal a las Tierras Distantes
  for (x = 0; x < 4; x++) for (y = 0; y < 5; y++) { var borde = x === 0 || x === 3 || y === 0 || y === 4; if (borde) pon(PORTAL[0] - 2 + x, PORTAL[1] + y, PORTAL[2], 'obsi'); } luz(PORTAL[0], PORTAL[1] + 2.5, PORTAL[2] + 1.5, 7, CEL);
  sueltos.push({ b: [PORTAL[0] - 1, PORTAL[1] + 1, PORTAL[2]], portal: 1 });
  for (i = 0; i < 4; i++) ocupado[(PORTAL[0] - 2 + i) + ',' + PORTAL[2]] = 1;
  // Fogata de almas, con troncos para sentarse
  caja(FUEGO[0], 0, FUEGO[2], [1, 0, 0, 4, 3, 16], 'tronco'); caja(FUEGO[0], 0, FUEGO[2], [11, 0, 0, 4, 3, 16], 'tronco'); caja(FUEGO[0], 0, FUEGO[2], [0, 3, 1, 16, 3, 4], 'tronco'); caja(FUEGO[0], 0, FUEGO[2], [0, 3, 11, 16, 3, 4], 'tronco'); caja(FUEGO[0], 0, FUEGO[2], [5, 0, 1, 6, 1, 14], 'brasa', 1); sueltos.push({ b: FUEGO, fuego: 1 }); luz(FUEGO[0] + .5, .8, FUEGO[2] + .5, 5.5, CEL);
  caja(FUEGO[0] - 2, 0, FUEGO[2], [2, 0, -10, 8, 8, 30], ['tronco', 'tronco']); caja(FUEGO[0], 0, FUEGO[2] - 2, [-24, 0, 2, 56, 8, 8], ['tronco', 'tronco']);
  // Faroles
  [[-6, -8], [6, -6], [3, -13], [8, -15], [-3, -13]].forEach(function (p) { var b = suelo(p[0], p[1]); ocupado[p[0] + ',' + p[1]] = 1; caja(p[0], b, p[1], [6, 0, 6, 4, 24, 4], 'poste'); caja(p[0], b, p[1], [5, 24, 5, 6, 7, 6], 'farol', 1); caja(p[0], b, p[1], [4, 31, 4, 8, 2, 8], 'poste'); luz(p[0] + .5, b + 1.8, p[1] + .5, 3.8, CEL); });
  // Faro de cobre
  h = Math.max(0, suelo(11, -23)); for (y = 0; y < 8; y++) pon(11, h + y, -23, y % 2 ? 'nieve' : 'cobre'); pon(11, h + 8, -23, 'lampara'); pon(11, h + 9, -23, 'cobre'); luz(11.5, h + 8.5, -21.5, 6, CAL);
  // Heno, árboles y plantas
  [[-7, -10], [-8, -10], [-7, -11]].forEach(function (p) { pon(p[0], suelo(p[0], p[1]), p[1], 'heno'); ocupado[p[0] + ',' + p[1]] = 1; }); pon(-8, suelo(-8, -10) + 1, -10, 'heno');
  arbol(9, -12, 'cerezo', 'tronco', 4); arbol(-5, -20, 'cerezo', 'tronco', 4); arbol(-11, -11, 'cerezo', 'tronco', 5); arbol(9, -19, 'hojas', 'tronco', 5); arbol(-12, -17, 'hojas', 'abedul', 5); arbol(12, -15, 'hojas', 'abedul', 5); arbol(3, -23, 'hojas', 'tronco', 3); arbol(-8, -5, 'cerezo', 'tronco', 5); arbol(11, -7, 'hojas', 'tronco', 5);
  for (x = -14; x <= 14; x++) for (z = -22; z <= -2; z++) { h = suelo(x, z); if (h < 0 || h > 3 || ocupado[x + ',' + z] || hay(x, h, z) || bl[k(x, h - 1, z)] !== 'pasto') continue; var f = fijo(x * 3 + 5, z * 9); if (f > .7 && Math.hypot(x - FUEGO[0], z - FUEGO[2]) > 2.5) planta(x, h, z, f > .95 ? 'flor' : f > .91 ? 'flor2' : f > .87 ? 'flor3' : 'hierba'); }

  // ---------- A triángulos: posición 3, uv 2, luz 1, brillo 3, orden 1 ----------
  var TAPAS = { pasto: ['pasto', 'pastoL', 'tierra'], nieve: ['nieve', 'nieveL', 'piedra'], tronco: ['troncoT', 'tronco', 'troncoT'], abedul: ['abedulT', 'abedul', 'abedulT'], heno: ['henoT', 'heno', 'henoT'] };
  // eje, sentido, esquinas (a, b, c, d: arriba-izq, abajo-izq, arriba-der, abajo-der visto de frente), luz del juego
  var CARAS = [[0, 1, 0, [[0, 1, 0], [0, 1, 1], [1, 1, 0], [1, 1, 1]], 1], [0, 0, 1, [[0, 1, 1], [0, 0, 1], [1, 1, 1], [1, 0, 1]], .84], [0, 0, -1, [[1, 1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 0]], .8], [1, 0, 0, [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]], .64], [-1, 0, 0, [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]], .64], [0, -1, 0, [[0, 0, 1], [0, 0, 0], [1, 0, 1], [1, 0, 0]], .5]];
  var V = [], total = 0;
  function brillo(p, n) { var r = [0, 0, 0]; luces.forEach(function (l) { var a = l[0] - p[0], b = l[1] - p[1], c = l[2] - p[2], d = Math.hypot(a, b, c); if (d > l[3]) return; var f = Math.pow(1 - d / l[3], 1.4) * (n ? .35 + .65 * Math.max(0, (a * n[0] + b * n[1] + c * n[2]) / (d || 1)) : 1); for (var i = 0; i < 3; i++) r[i] += l[4][i] * f; }); return r; }
  function vert(p, uv, l, g, n) { V.push(p[0], p[1], p[2], uv[0], uv[1], l, g[0], g[1], g[2], n); }
  function uvs(t, u1, v1, u2, v2) { var i = TEX.indexOf(t), a = i % LADO, b = Math.floor(i / LADO), T = LADO * 16, e = .2; return [[(a * 16 + u1 + e) / T, (b * 16 + v1 + e) / T], [(a * 16 + u1 + e) / T, (b * 16 + v2 - e) / T], [(a * 16 + u2 - e) / T, (b * 16 + v1 + e) / T], [(a * 16 + u2 - e) / T, (b * 16 + v2 - e) / T]]; }
  function cuad(P, uv, L, G, n) { var o = L[0] + L[3] > L[1] + L[2] ? [0, 1, 3, 0, 3, 2] : [0, 1, 2, 2, 1, 3]; o.forEach(function (i) { vert(P[i], uv[i], L[i], G[i], n); }); }
  function orden(x, y, z) { var d = Math.hypot(x + .5 - HX, z + .5 - HZ); return d < 2.4 && y < 0 ? 0 : tope(.03 + d / 30 * .62 + Math.max(0, y) * .035 + fijo(x * 5 + y, z * 3) * .1, .02, .97); }
  function solido(x, y, z) { var t = bl[k(x, y, z)]; return t && t !== 'hojas' && t !== 'cerezo'; }
  function sombra(x, y, z, C, q) { // esquinas tapadas, como la luz suave del juego
    var e = [0, 1, 2].filter(function (i) { return C[i] === 0; }), b = [x + C[0], y + C[1], z + C[2]], s = 0, d1 = b.slice(), d2 = b.slice(), d3;
    d1[e[0]] += q[e[0]] ? 1 : -1; d2[e[1]] += q[e[1]] ? 1 : -1; d3 = d1.slice(); d3[e[1]] = d2[e[1]];
    var A = hay.apply(0, d1), B = hay.apply(0, d2); s = A && B ? 3 : (A ? 1 : 0) + (B ? 1 : 0) + (hay.apply(0, d3) ? 1 : 0); return 1 - s * .17;
  }
  lista.forEach(function (b) {
    var x = b[0], y = b[1], z = b[2], t = bl[k(x, y, z)], tp = TAPAS[t], n = orden(x, y, z);
    if (CARAS.every(function (C) { return solido(x + C[0], y + C[1], z + C[2]); })) return; total++;
    CARAS.forEach(function (C, ci) {
      if (solido(x + C[0], y + C[1], z + C[2]) && Math.abs(orden(x + C[0], y + C[1], z + C[2]) - n) < .001) return;
      if (ci === 5 && y < 1) return; if (z > -20 && ci === 2 && y < 3) return; // lo que nunca se ve
      var tex = tp ? tp[ci === 0 ? 0 : ci === 5 ? 2 : 1] : t; if (t === 'ventana' && ci !== 1) tex = 'tabla'; if (/puerta/.test(t) && ci !== 1) tex = 'tabla';
      var pr = tex === 'ventana' || tex === 'lampara' || tex === 'puertaA' && 0, P = C[3].map(function (q) { return [x + q[0], y + q[1], z + q[2]]; });
      cuad(P, uvs(tex, 0, 0, 16, 16), C[3].map(function (q) { return pr ? 1.15 : C[4] * sombra(x, y, z, C, q); }), P.map(function (p) { return pr ? [.24, .19, .08] : brillo(p, C); }), n);
    });
  });
  sueltos.forEach(function (s) {
    var b = s.b, n = Math.min(.985, orden(b[0], b[1], b[2]) + .05);
    if (s.portal) { [1, -1].forEach(function (l) { var X = b[0], Y = b[1], Z = b[2] + .5; V.push.apply(V, []); cuad(l > 0 ? [[X, Y + 3, Z], [X, Y, Z], [X + 2, Y + 3, Z], [X + 2, Y, Z]] : [[X + 2, Y + 3, Z], [X + 2, Y, Z], [X, Y + 3, Z], [X, Y, Z]], [[-9, 0], [-9, 48], [-41, 0], [-41, 48]], [1, 1, 1, 1], [0, 0, 0, 0].map(function () { return [0, 0, 0]; }), n); }); return; }
    if (s.fuego) { [[.02, .02, .98, .98], [.98, .02, .02, .98]].forEach(function (q, i) { var A = [b[0] + q[0], 1.875, b[2] + q[1]], B = [b[0] + q[2], 1.875, b[2] + q[3]], C = [A[0], .375, A[2]], D = [B[0], .375, B[2]], u = -61 - i * 32, U = [[u, 24], [u, 0], [u - 16, 24], [u - 16, 0]], L = [1, 1, 1, 1], G = [0, 0, 0, 0].map(function () { return [0, 0, 0]; }); cuad([A, C, B, D], U, L, G, n); cuad([B, D, A, C], [U[2], U[3], U[0], U[1]], L, G, n); }); return; }
    if (s.cruz) {
      var u = uvs(s.cruz, 0, 0, 16, 16), g = s.luz ? [.3, .5, .5] : brillo([b[0] + .5, b[1] + .4, b[2] + .5]), dx = s.luz ? 0 : (fijo(b[0], b[2]) - .5) * .4, dz = s.luz ? 0 : (fijo(b[2], b[0]) - .5) * .4;
      [[.1, .1, .9, .9], [.9, .1, .1, .9]].forEach(function (q) { var A = [b[0] + q[0] + dx, b[1] + 1, b[2] + q[1] + dz], B = [b[0] + q[2] + dx, b[1] + 1, b[2] + q[3] + dz], C = [A[0], b[1], A[2]], D = [B[0], b[1], B[2]], l = s.luz ? 1.25 : .95; cuad([A, C, B, D], u, [l, l, l, l], [g, g, g, g], n); cuad([B, D, A, C], u, [l, l, l, l], [g, g, g, g], n); }); return;
    }
    var q = s.px;
    CARAS.forEach(function (C, ci) {
      var P = C[3].map(function (e) { return [b[0] + (q[0] + e[0] * q[3]) / 16, b[1] + (q[1] + e[1] * q[4]) / 16, b[2] + (q[2] + e[2] * q[5]) / 16]; }), w = ci === 3 || ci === 4 ? q[5] : q[3], h = ci === 0 || ci === 5 ? q[5] : q[4], tex = s.t[ci === 0 || ci === 5 ? 0 : 1];
      cuad(P, uvs(tex, 0, 0, Math.min(16, w), Math.min(16, h)), [0, 1, 2, 3].map(function () { return s.luz ? 1.2 : C[4]; }), P.map(function (p) { return s.luz ? [.1, .3, .35] : brillo(p, C); }), n);
    });
  });
  // Dónde se puede caminar: suelo firme, sin bloques a la altura del cuerpo ni troncos, faroles o fogata
  var cosas = {}; sueltos.forEach(function (s) { if (!s.px) return; var b = s.b, q = s.px; for (var x = Math.floor(b[0] + q[0] / 16); x < b[0] + (q[0] + q[3]) / 16; x++) for (var z = Math.floor(b[2] + q[2] / 16); z < b[2] + (q[2] + q[5]) / 16; z++) cosas[x + ',' + z] = 1; });
  function libre(x, z) { var h = altura(x, z); return h >= 0 && h < 3 && z > -22 && z < -1 && !cosas[x + ',' + z] && !hay(x, h, z) && !hay(x, h + 1, z); }
  var troncos = lista.filter(function (b) { return /tronco|abedul/.test(bl[k(b[0], b[1], b[2])]) && b[1] === suelo(b[0], b[2]) && !hay(b[0] + 1, b[1], b[2]) && !hay(b[0] - 1, b[1], b[2]); }).map(function (b) { return [b[0], b[2]]; });
  return { v: new Float32Array(V), n: V.length / 10, brillo: brillo, suelo: suelo, bloques: total, libre: libre, troncos: troncos };
}

// ---------- Personajes ----------
function caraCaja(o, w, h, d, u, v, g, cx, cy, cz) {
  var x = w / 2 + g, y = h / 2 + g, z = d / 2 + g;
  function cara(n, a, b, c, e, x1, y1, x2, y2) { var e1 = x2 > x1 ? .02 : -.02, e2 = y2 > y1 ? .02 : -.02; x1 += e1; x2 -= e1; y1 += e2; y2 -= e2; [[a, x1, y1], [c, x1, y2], [b, x2, y1], [b, x2, y1], [c, x1, y2], [e, x2, y2]].forEach(function (q) { o.push(q[0][0] + cx, q[0][1] + cy, q[0][2] + cz, n[0], n[1], n[2], q[1] / 64, q[2] / 64); }); }
  cara([1, 0, 0], [x, y, z], [x, y, -z], [x, -y, z], [x, -y, -z], u + d + w, v + d, u + d + w + d, v + d + h);
  cara([-1, 0, 0], [-x, y, -z], [-x, y, z], [-x, -y, -z], [-x, -y, z], u, v + d, u + d, v + d + h);
  cara([0, 1, 0], [-x, y, -z], [x, y, -z], [-x, y, z], [x, y, z], u + d, v, u + d + w, v + d);
  cara([0, -1, 0], [-x, -y, z], [x, -y, z], [-x, -y, -z], [x, -y, -z], u + d + w, v + d, u + d + w + w, v);
  cara([0, 0, 1], [-x, y, z], [x, y, z], [-x, -y, z], [x, -y, z], u + d, v + d, u + d + w, v + d + h);
  cara([0, 0, -1], [x, y, -z], [-x, y, -z], [x, -y, -z], [-x, -y, -z], u + d + w + d, v + d, u + d + w + d + w, v + d + h);
}
// Dos cuerpos en un solo búfer: brazos normales y finos. Cada pieza cuelga de su articulación
var PIEZAS = {}, CUERPO = (function () {
  var o = [];
  [4, 3].forEach(function (w, f) {
    function pieza(k, a, h, d, b, c, g, cy, cx) { [[b, 0], [c, g]].forEach(function (q, i) { PIEZAS[k + f + i] = o.length / 8; caraCaja(o, a, h, d, q[0][0], q[0][1], q[1], cx || 0, cy, 0); }); }
    var ex = w === 4 ? 1 : .5;
    pieza('to', 8, 12, 4, [16, 16], [16, 32], .25, 6); pieza('ca', 8, 8, 8, [0, 0], [32, 0], .5, 4);
    pieza('bD', w, 12, 4, [40, 16], [40, 32], .25, -4, -ex); pieza('bI', w, 12, 4, [32, 48], [48, 48], .25, -4, ex);
    pieza('pD', 4, 12, 4, [0, 16], [0, 32], .25, -6); pieza('pI', 4, 12, 4, [16, 48], [0, 48], .25, -6);
  });
  return new Float32Array(o);
})();
// Las skins de 64×32 pasan a 64×64 copiando brazo y pierna en espejo, como hace el juego
function normalizar(lienzo, img) {
  var x = lienzo.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 64, 64); x.drawImage(img, 0, 0);
  if (img.height !== 32) return;
  function cp(sx, sy, w, h, dx, dy) { x.save(); x.translate(dx + w, dy); x.scale(-1, 1); x.drawImage(lienzo, sx, sy, w, h, 0, 0, w, h); x.restore(); }
  [[0, 16], [40, 32]].forEach(function (p) { var o = p[0], d = p[1]; cp(o + 4, 16, 4, 4, d + 4, 48); cp(o + 8, 16, 4, 4, d + 8, 48); cp(o, 20, 4, 12, d + 8, 52); cp(o + 4, 20, 4, 12, d + 4, 52); cp(o + 8, 20, 4, 12, d, 52); cp(o + 12, 20, 4, 12, d + 12, 52); });
  var d = x.getImageData(32, 0, 32, 16).data, hueco = false; for (var i = 3; i < d.length; i += 4) if (d[i] < 255) { hueco = true; break; }
  if (!hueco) x.clearRect(32, 0, 32, 16);
}
function esFina(lienzo) { var d = lienzo.getContext('2d').getImageData(54, 20, 2, 12).data; for (var i = 3; i < d.length; i += 4) if (d[i]) return false; return true; }
function esSkin(i) { return i.width === 64 && (i.height === 64 || i.height === 32); }
// Para quien no tiene skin: ropa y pelo salen de su nombre, siempre los mismos
function pielDe(nombre) {
  var h = 7, c = document.createElement('canvas'), x = c.getContext('2d'), i, j; c.width = c.height = 64; for (i = 0; i < nombre.length; i++) h = (h * 31 + nombre.charCodeAt(i)) >>> 0;
  var az = azarDe(h % 99991 + 3), piel = ['#e3b08a', '#c68b62', '#efc6a0', '#8d5a3c'][(h >>> 9) % 4], pelo = ['#3b2616', '#6b4423', '#1d1a1f', '#b5792f', '#7d2f2a', '#d8b56a'][(h >>> 4) % 6], ropa = ['#d9534a', '#3f8fd6', '#e0a32a', '#58ab46', '#23a596', '#dd6f9d', '#5a6b86', '#e6e8ec'][h % 8], pan = ['#2f4a80', '#454852', '#5b3f2a'][(h >>> 7) % 3];
  function tono(col, f) { return '#' + [1, 3, 5].map(function (q) { return ('0' + tope(Math.round(parseInt(col.substr(q, 2), 16) * f), 0, 255).toString(16)).slice(-2); }).join(''); }
  function r(col, a, b, w, al) { for (var i = a; i < a + w; i++) for (var j = b; j < b + al; j++) { x.fillStyle = tono(col, [1, .94, 1.06, .97][az() * 4 | 0]); x.fillRect(i, j, 1, 1); } }
  r(piel, 0, 0, 32, 16); r(pelo, 8, 0, 8, 8); r(pelo, 0, 8, 32, 2); r(pelo, 24, 8, 8, 6); r(pelo, 0, 10, 2, 3); r(pelo, 6, 10, 2, 2); r(pelo, 16, 10, 2, 2); r(pelo, 22, 10, 2, 3); r(pelo, 8, 10, 1, 1); r(pelo, 15, 10, 1, 1);
  x.fillStyle = '#fff'; x.fillRect(9, 12, 1, 1); x.fillRect(14, 12, 1, 1); x.fillStyle = ['#41407a', '#2f6f4f', '#5b3a22'][(h >>> 3) % 3]; x.fillRect(10, 12, 1, 1); x.fillRect(13, 12, 1, 1); r(tono(piel, .78), 11, 14, 2, 1); r(tono(piel, .88), 11, 13, 2, 1);
  r(ropa, 16, 16, 24, 16); r(tono(ropa, .8), 16, 30, 24, 2); r(tono(ropa, 1.15), 22, 20, 4, 1); r(piel, 23, 20, 2, 1);
  [[40, 16], [32, 48]].forEach(function (p) { r(ropa, p[0], p[1], 16, 9); r(tono(ropa, .8), p[0], p[1] + 8, 16, 1); r(piel, p[0], p[1] + 9, 16, 7); r(piel, p[0] + 8, p[1], 4, 4); });
  [[0, 16], [16, 48]].forEach(function (p) { r(pan, p[0], p[1], 16, 13); r('#2a2624', p[0], p[1] + 13, 16, 3); r('#2a2624', p[0] + 8, p[1], 4, 4); });
  return c;
}

// ---------- Sombreadores ----------
var LUZ_FS = 'uniform vec3 tinte,niebla;uniform vec2 lejos;uniform float fuerza;vec3 luz(vec3 c,float l,vec3 g,float d){vec3 o=c*l*tinte+c*g*fuerza;return mix(o,niebla,clamp((d-lejos.x)/lejos.y,0.,.82));}';
var MUNDO_VS = 'attribute vec3 p;attribute vec2 u;attribute float l,n;attribute vec3 g;uniform mat4 v;uniform float prog,t;varying vec2 q;varying float s,d;varying vec3 b;void main(){q=u;s=l;b=g;gl_Position=v*vec4(p,1.);d=gl_Position.w;if(n>prog&&prog<1.)gl_Position=vec4(2.,2.,2.,1.);}';
var MUNDO_FS = 'precision highp float;uniform sampler2D x;uniform float t,brote,opaco;varying vec2 q;varying float s,d;varying vec3 b;' + LUZ_FS +
  'float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,17.7)))*4375.85);}float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}void main(){if(q.x<-8.){if(q.x<-60.){vec2 f=vec2(floor(-q.x-61.),floor(q.y));float z=step(20.,f.x);f.x-=z*32.;float T=floor(t*11.)/11.,c=(f.x-7.5)/8.;float al=(7.+17.*ruido(vec2(f.x*.3+z*9.,T*1.5)))*(1.-c*c*.95);float n=ruido(vec2(f.x*.34+z*7.,f.y*.24-T*4.2))*.6+ruido(vec2(f.x*.7,f.y*.5-T*6.5))*.4;float k=1.-f.y/al+(n-.5)*.95;if(k<.1)discard;gl_FragColor=vec4(k>.86?vec3(.93,1.,1.):k>.6?vec3(.55,.98,1.):k>.34?vec3(.1,.78,1.):vec3(.03,.4,.95),opaco);return;}vec2 a=vec2(floor(-q.x-9.),floor(q.y));float k=sin(a.x*.42+a.y*.23+t*1.7)+sin(a.y*.34-t*1.3+sin(a.x*.3+t)*1.6)+sin((a.x-a.y)*.2+t*.9);vec3 c=k>1.5?vec3(.82,1.,1.):k>.5?vec3(.18,.9,1.):k>-.7?vec3(.02,.55,1.):vec3(.03,.27,.86);gl_FragColor=vec4(mix(c,vec3(.8,1.,1.),brote*.6),opaco);return;}vec4 c=texture2D(x,q);if(c.a<.5)discard;gl_FragColor=vec4(luz(c.rgb,s,b,d),opaco);}';
var GENTE_VS = 'attribute vec3 p,n;attribute vec2 u;uniform mat4 m,v;varying vec2 q;varying vec3 w;varying float d;void main(){w=normalize(mat3(m)*n);q=u;gl_Position=v*m*vec4(p,1.);d=gl_Position.w;}';
var GENTE_FS = 'precision mediump float;uniform sampler2D x;uniform float capa,claro,ve,opaco;uniform vec3 g,borde;varying vec2 q;varying vec3 w;varying float d;' + LUZ_FS +
  'void main(){vec4 c=texture2D(x,q);if(capa>.5&&c.a<.1)discard;if(ve<1.&&fract(sin(dot(floor(q*64.),vec2(12.9,78.2)))*43758.5)>ve)discard;vec3 n=gl_FrontFacing?w:-w;float l=.6+.22*n.y+.34*max(0.,dot(n,normalize(vec3(-.4,.45,.8))));vec3 r=borde*pow(max(0.,dot(n,normalize(vec3(.75,.35,-.55)))),1.);vec3 o=luz(c.rgb,l,g*(.55+.45*n.y*.5+.25),d);gl_FragColor=vec4(mix(o,c.rgb*l*1.06,claro)+c.rgb*r,opaco);}';
var MAR_VS = 'attribute vec2 a;uniform mat4 v;varying vec2 w;varying float d;void main(){w=a;gl_Position=v*vec4(a.x,-1.18,a.y,1.);d=gl_Position.w;}';
var MAR_FS = 'precision highp float;varying vec2 w;varying float d;uniform float t;uniform vec3 mar,mar2,niebla;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}void main(){float e=d<26.?8.:d<52.?4.:2.;vec2 p=floor(w*e)/e;float o=sin(p.x*.9+t*.6+sin(p.y*.7)*1.5)+sin(p.y*1.7-t*.8+p.x*.35);float b=h(floor(vec2(p.x*.7+floor(t*.7)*.13,p.y*3.)));vec3 c=mix(mar,mar2,step(.9,o)*.55+step(.965,b)*.8);gl_FragColor=vec4(mix(c,niebla,clamp((d-16.)/60.,0.,.9)),1.);}';
var CIELO_VS = 'attribute vec2 a;varying vec2 q;void main(){q=a*.5+.5;gl_Position=vec4(a,.9999,1.);}';
var CIELO_FS = 'precision highp float;varying vec2 q;uniform vec2 tam;uniform float hz,t,noche;uniform vec3 c0,c1,c2,c3,sol;uniform vec4 disco;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}' +
  'void main(){vec2 p=floor(q*tam);float y=clamp((p.y/tam.y-hz)/(1.-hz),0.,1.);float k=3.-y*3.4+(mod(p.x+p.y,2.)-.5)*.16;k=floor(clamp(k,0.,3.)*2.+.5)/2.;vec3 c=k<1.?mix(c0,c1,k):k<2.?mix(c1,c2,k-1.):mix(c2,c3,k-2.);' +
  'if(noche>.5&&p.y/tam.y>hz){float s=h(p);if(s>.9975)c=mix(c,vec3(1.),.35+.5*step(.3,fract(s*917.+t*.12)));}' +
  'vec2 e=abs(p-floor(disco.xy*tam));float R=disco.z;float m=max(e.x,e.y);if(m<R)c=sol;else if(m<R*1.45)c=mix(c,sol,.28);else if(m<R*2.)c=mix(c,sol,.12);gl_FragColor=vec4(c,1.);}';
var ALMA_VS = 'attribute vec4 a;uniform mat4 v;uniform float k;varying float o;void main(){gl_Position=v*vec4(a.xyz,1.);gl_PointSize=max(2.,k*.085/gl_Position.w);o=a.w;}';
var ALMA_FS = 'precision mediump float;varying float o;void main(){vec2 p=abs(gl_PointCoord-.5);vec3 c=max(p.x,p.y)<.26?vec3(.9,1.,1.):vec3(.15,.78,1.);gl_FragColor=vec4(c*o,o);}';
var SOMBRA_VS = 'attribute vec2 a;uniform mat4 v;uniform vec4 o;varying vec2 q;void main(){q=a;gl_Position=v*vec4(o.x+a.x*o.w,o.y+.012,o.z+a.y*o.w,1.);}';
var SOMBRA_FS = 'precision mediump float;varying vec2 q;uniform float f;void main(){vec2 p=(floor(q*7.)+.5)/7.;float d=length(p);if(d>1.)discard;gl_FragColor=vec4(0.,0.,.03,f*(d<.55?.5:d<.8?.34:.18));}';

function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
var HORAS = {
  noche: { cielo: ['#0a1030', '#121d4c', '#1c2f6b', '#34508f'], mar: ['#10234f', '#2b549c'], tinte: [.52, .6, .86], nube: '#33457f', fuerza: 1.15, borde: [.1, .42, .62], claro: .4, disco: [.79, .8, 9], sol: '#e8f2ff', noche: 1 },
  amanecer: { cielo: ['#4f74b8', '#8a9fcb', '#e8b3a2', '#ffd9a0'], mar: ['#3f77ab', '#ffd9b0'], tinte: [1.02, .86, .8], nube: '#ffe9d6', fuerza: .6, borde: [.5, .3, .16], claro: .22, disco: [.64, .66, 12], sol: '#fff3cf' },
  dia: { cielo: ['#3f9be0', '#5eb2ea', '#8bcdf3', '#bfe6f8'], mar: ['#2b83c4', '#8fd3f0'], tinte: [1, 1, 1], nube: '#ffffff', fuerza: .22, borde: [.12, .14, .16], claro: .1, disco: [.8, .86, 11], sol: '#fffbe0' },
  atardecer: { cielo: ['#2f4a8f', '#6a5f9c', '#e07a66', '#ffb45e'], mar: ['#33568f', '#ffb27a'], tinte: [1, .8, .74], nube: '#f7b69a', fuerza: .8, borde: [.62, .32, .12], claro: .24, disco: [.64, .62, 13], sol: '#fff0b8' }
};
function horaActual() { var h = new Date().getHours(); return h < 5 || h >= 19 ? 'noche' : h < 7 ? 'amanecer' : h < 17 ? 'dia' : 'atardecer'; }

// Dónde aparece cada quien al abrir: [x, z, hacia dónde mira, pose]. Los primeros son los que mejor se ven y ninguno tapa el portal
var SITIOS = [[-2.5, -3.5, .42, 'parado'], [3.75, -3.5, -.4, 'parado'], [-2.85, -7.62, .35, 'sentado'], [1.95, -5.4, -.12, 'parado'], [4.95, -6.1, -.5, 'brazos'], [-.98, -7.62, -.15, 'sentado'], [2.4, -8.4, -.2, 'parado'], [-1.5, -10.4, .1, 'parado'], [2.55, -10.6, -.1, 'parado'], [-4.4, -4.1, .5, 'brazos'], [5.6, -8.2, -.5, 'parado'], [-5.3, -11.5, .35, 'parado'], [6.8, -11.5, -.4, 'brazos'], [-4.6, -9.6, .35, 'brazos'], [6.2, -4.2, -.7, 'parado'], [-3.2, -12, .2, 'parado']];
// Los troncos de la fogata: asiento, hacia dónde mira y desde dónde se sube
var BANCOS = [[-2.85, -7.62, .35, -2.7, -6.6], [-.98, -7.62, -.15, -.7, -6.6], [-3.55, -5.6, 1.2, -2.6, -4.7]];

window.Escena = function (canvas, nombres) {
  var gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: false }); if (!gl) return null;
  function prog(vs, fs, at) {
    var p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); var o = { p: p, a: at, u: {} }, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var k = gl.getActiveUniform(p, i).name; o.u[k] = gl.getUniformLocation(p, k); } o.at = at.map(function (a) { return [gl.getAttribLocation(p, a[0]), a[1], a[2]]; }); return o;
  }
  function bufer(d, dyn) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; }
  function usar(o, b, paso) { gl.useProgram(o.p); gl.bindBuffer(gl.ARRAY_BUFFER, b); var i; for (i = 0; i < 8; i++) gl.disableVertexAttribArray(i); o.at.forEach(function (a) { if (a[0] < 0) return; gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, paso * 4, a[2] * 4); }); }
  function textura(c) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); return t; }
  var P = {
    mundo: prog(MUNDO_VS, MUNDO_FS, [['p', 3, 0], ['u', 2, 3], ['l', 1, 5], ['g', 3, 6], ['n', 1, 9]]), gente: prog(GENTE_VS, GENTE_FS, [['p', 3, 0], ['n', 3, 3], ['u', 2, 6]]),
    mar: prog(MAR_VS, MAR_FS, [['a', 2, 0]]), cielo: prog(CIELO_VS, CIELO_FS, [['a', 2, 0]]), alma: prog(ALMA_VS, ALMA_FS, [['a', 4, 0]]), sombra: prog(SOMBRA_VS, SOMBRA_FS, [['a', 2, 0]])
  };
  if (!gl.getProgramParameter(P.mundo.p, gl.LINK_STATUS)) return null;
  var M = crearMundo(), bMundo = bufer(M.v), bGente = bufer(CUERPO), bCuad = bufer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), bMar = bufer(new Float32Array([-110, 8, 110, 8, -110, -130, 110, -130])), bAlmas = bufer(new Float32Array(4 * 260), true), tMundo = textura(dibujarTexturas()); M.v = null;
  // Nubes: cajas planas y lejanas
  var bNubes = (function () { var V = [], u = TEX.indexOf('blanco'), U = [((u % LADO) * 16 + 8) / 128, (Math.floor(u / LADO) * 16 + 8) / 128]; for (var i = 0; i < 9; i++) { var x = (fijo(i, 3) - .5) * 130, y = 9 + fijo(i, 5) * 11, z = -72 - fijo(i, 7) * 24; [[0, 0, 10 + fijo(i, 9) * 9, 1.5], [3, 1.5, 5 + fijo(i, 11) * 5, 1.5]].forEach(function (q) { var a = x + q[0], b = a + q[2], c = y + q[1], d = c + q[3]; [[a, d, 1], [a, c, .92], [b, d, 1], [b, d, 1], [a, c, .92], [b, c, .92]].forEach(function (p) { V.push(p[0], p[1], z, U[0], U[1], p[2], 0, 0, 0, 0); }); }); } return { b: bufer(new Float32Array(V)), n: V.length / 10 }; })();

  // ---------- Estado ----------
  var quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, W = 0, H = 0, hora = null, prg = 1, meta = 1, dormido = false, T = 0, antes = performance.now(), ultimo = 0;
  var raton = [0, 0], tomado = null, inercia = 0, rumbo = -.28, velo = 1, brote = 0, vista = { x: 0, d: 0, y: 0, z: 0 }, modo = 'portada', arranque = 0, encima = null, PV, almas = [], gente = [], pieles = {}, yoNombre = '';
  function ser(nombre) { var l = document.createElement('canvas'); l.width = l.height = 64; return { nombre: nombre, lienzo: l, tex: null, fino: false, saluda: 9, salto: 9, golpe: 9, asiente: 9, pres: 1, fase: Math.random() * 9, mira: 0, x: 0, z: 0, y: 0, giro: 0 }; }
  function vestir(s, img, fino) { if (!esSkin(img)) return false; normalizar(s.lienzo, img); s.fino = fino == null ? esFina(s.lienzo) : !!fino; if (!s.tex) s.tex = textura(s.lienzo); else { gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.lienzo); } return true; }
  var yo = ser(''); vestir(yo, pielDe('?'), false); yo.x = HX; yo.z = HZ; yo.susto = 9; yo.lat = yo.latv = yo.vuelta = 0;
  // ---------- Lo que llevas puesto: lo dibuja el motor del Vestidor (cos-motor.js) con la postura y la luz de aquí ----------
  var puesto = null, look = null, ropero3d = null, crece = 0, meta3d = null, foco = null;
  function ponerRopa() {
    var K = window.Vestidor; puesto = null; if (!K || !K.VIVO || !look || !Object.keys(look).length) return;
    if (!ropero3d) ropero3d = K.Motor(canvas, { gl: gl }); if (!ropero3d) return;
    var l = { skin: ['tuya', 0, 1] }; for (var k in look) l[k] = look[k]; puesto = K.partes3d(l, yo.fino); puesto.piel = K.componer(l, yo.fino, yo.lienzo); puesto.alto = altoDe(puesto.vivos);
  }
  // Cuánto sobresale lo de la cabeza, en píxeles: la cámara le hace sitio y tu nombre queda encima
  function altoDe(vivos) {
    var y = 8, e = { t: 2.4, k: 0, g: 0, fase: 18, camina: 0, sube: 0, sa: 0, vy: 0, lat: 0, susto: 9, P: {} };
    function baja(n, m) { if (n.suelto || n.varios || n.brillo && n.ver) return; if (n.f) m = por(m, n.f(e)); var c = typeof n.c === 'function' ? n.c(e) : n.c; if (c && c.b1) for (var i = 0; i < 8; i++) { var p = [i & 1 ? c.b0[0] : c.b1[0], i & 2 ? c.b0[1] : c.b1[1], i & 4 ? c.b0[2] : c.b1[2]]; y = Math.max(y, m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]); } (n.h || []).forEach(function (q) { baja(q, m); }); }
    try { vivos.forEach(function (n) { if (n.a === 'ca') baja(n, mover(0, 0, 0)); }); } catch (x) { return 0; } return tope(y - 8, 0, 20);
  }

  // Cámara sin inclinar, con el encuadre corrido: las verticales quedan rectas y tú ocupas casi todo el alto
  var TG = .247, OJO = 1.2;
  function encuadre() {
    var asp = W / H, movil = canvas.clientWidth <= 820, v = modo === 'vestidor';
    // Dónde van los pies y la coronilla, en fracción del alto (0 arriba)
    var pies = movil ? (v ? .45 : .655) : v ? .63 : .865, cab = movil ? (v ? .2 : .27) : v ? .2 : .2, x = v && !movil ? -.675 : 0;
    var ojo = OJO, D = (1.98 + (v ? crece : crece * .8) * S) / ((pies - cab) * 2 * TG), sy = (1 - 2 * pies) + ojo / (D * TG);
    if (v && foco) { D *= movil ? foco[1] * .92 : foco[1] * .82; sy = (1 - 2 * (movil ? .27 : .4)) + (ojo - foco[0]) / (D * TG); } // de cerca, con esa altura del cuerpo al centro
    return { x: x, d: D, y: sy, asp: asp };
  }
  function camara(dt) {
    crece = entre(crece, puesto ? Math.max(0, puesto.alto - 1) : 0, arranque < 2 ? 1 : 1 - Math.exp(-dt * 5)); var e = encuadre(), k = arranque < 2 || quieto ? 1 : 1 - Math.exp(-dt * 5.5); arranque++;
    vista.x = entre(vista.x, e.x, k); vista.d = entre(vista.d, e.d, k); vista.y = entre(vista.y, e.y, k);
    var n = .4, f = 220, t = 1 / TG;
    var L = new Float32Array([t / e.asp, 0, 0, 0, 0, t, 0, 0, -vista.x, -vista.y, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
    PV = por(L, mover(-HX, -OJO, -(HZ + vista.d)));
  }
  function proyectar(x, y, z) { var w = PV[3] * x + PV[7] * y + PV[11] * z + PV[15]; return [(PV[0] * x + PV[4] * y + PV[8] * z + PV[12]) / w * .5 + .5, .5 - (PV[1] * x + PV[5] * y + PV[9] * z + PV[13]) / w * .5, w]; }

  var S = .9375 / 16;
  function comun(o, h) { gl.uniform3fv(o.u.tinte, h.tinte); gl.uniform3fv(o.u.niebla, rgb(h.cielo[3])); gl.uniform2f(o.u.lejos, 13, 50); gl.uniform1f(o.u.fuerza, h.fuerza * (quieto ? 1 : 1 + Math.sin(T * 9) * .03 + Math.sin(T * 23) * .03)); }
  function pintarSer(s, h, esYo) {
    var o = P.gente, f = s.fino ? 1 : 0, t = T + s.fase, sent = s.pose === 'sentado', resp = Math.cos(t * 1.8) * .04 + .05, va = Math.sin(t * 1.34) * .05, an = s.paso || 0, ag = s.agacha || 0;
    var salto = s.salto < .56 ? Math.sin(s.salto / .56 * Math.PI) * (esYo ? .42 : .75) : 0, sal = tope(Math.min(s.saluda * 5, (1.9 - s.saluda) * 5), 0, 1), paso = Math.sin(s.ciclo || 0) * (s.corre ? .7 : .46) * an, gol = s.golpe < .3 ? Math.sin(s.golpe / .3 * Math.PI) : 0, hab = s.habla > 0 ? Math.min(1, s.habla * 3, (1.6 - s.habla) * 3) : 0;
    var base = por(mover(s.x, s.y + salto + (sent ? .5 - 12 * S + 2 * S : 0), s.z), por(girar('y', s.giro + (esYo ? rumbo : 0)), escala(S)));
    // El cuerpo cuelga del cuello, así al agacharse o correr se inclina como en el juego
    var inc = ag * .5 + (s.corre ? an * .12 : 0), tor = por(por(base, mover(0, 24 - 3.2 * ag, 0)), por(girar('x', inc), mover(0, -12, 0))), cad = -12 * Math.sin(inc) * (ag > .01 ? .7 : 1);
    if (!sent && an < .1) tor = por(tor, girar('y', Math.sin(t * .7) * .03 + gol * .25));
    var Q = esYo && puesto ? {} : null;
    function pinta(k, m) { if (Q) { Q[k] = m; return; } gl.uniformMatrix4fv(o.u.m, false, m); for (var i = 0; i < 2; i++) { gl.uniform1f(o.u.capa, i); if (i) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, PIEZAS[k + f + i], 36); } }
    gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.uniform1f(o.u.ve, s.pres); var g = s.brillo || (s.brillo = M.brillo([s.x, s.y + 1.1, s.z])); if (esYo && velo < 1) g = g.map(function (q) { return q * velo; }); gl.uniform3fv(o.u.g, g); gl.uniform1f(o.u.claro, esYo ? Math.min(1, h.claro + .22) : h.claro); gl.uniform3fv(o.u.borde, h.borde);
    var cy = s.mira + (esYo || an > .1 ? 0 : Math.sin(t * .53) * .1), cx = (s.miraX || 0) + Math.sin(t * .37) * .04;
    pinta('to', tor); pinta('ca', por(por(por(base, mover(0, 24 - 4.2 * ag, 0)), girar('y', cy)), girar('x', cx)));
    var cruz = s.pose === 'brazos' && an < .05 && sal < .01 && !ag && !s.hola, bD = por(tor, mover(-5, 10, 0)), bI = por(tor, mover(5, 10, 0));
    if (cruz) { bD = por(por(por(bD, girar('x', -.95 + va * .3)), girar('y', .62)), girar('z', .1)); bI = por(por(por(bI, girar('x', -.86 + va * .3)), girar('y', -.62)), girar('z', -.1)); }
    else { bD = por(por(bD, girar('x', (sent ? -.55 : va) * (1 - sal) - paso - gol * 1.5 - hab * (.8 + Math.sin(t * 5) * .2) - ag * .1)), girar('z', -resp * (1 - sal) + sal * (-2.6 + Math.sin(s.saluda * 9) * .35))); bI = por(por(bI, girar('x', (sent ? -.5 : -va) + paso - hab * (.4 + Math.cos(t * 4) * .15) - ag * .1)), girar('z', resp)); }
    pinta('bD', bD); pinta('bI', bI);
    var pz = sent ? .12 : esYo ? .035 : .02; pinta('pD', por(por(por(base, mover(-1.95, 12, cad)), girar('y', sent ? -.12 : 0)), por(girar('x', sent ? -1.42 : paso), girar('z', -pz)))); pinta('pI', por(por(por(base, mover(1.95, 12, cad)), girar('y', sent ? .12 : 0)), por(girar('x', sent ? -1.42 : -paso), girar('z', pz))));
    if (!Q) return;
    var fz = h.fuerza * (quieto ? 1 : 1 + Math.sin(T * 9) * .03 + Math.sin(T * 23) * .03), aire = salto / S, vy = salto ? .42 / S * Math.PI / .56 * Math.cos(s.salto / .56 * Math.PI) : 0;
    ropero3d.piel(puesto.piel); puesto.t = T; puesto.k = puesto.camina = 0; puesto.sube = puesto.sa = aire; puesto.vy = vy; puesto.lat = quieto ? 0 : s.lat; puesto.susto = s.susto; puesto.golpe = s.susto < .35 ? (1 - s.susto / .35) * .35 : 0; puesto.fino = s.fino; puesto.noche = !!h.noche; puesto.lejos = 1; puesto.reposo = s.reposo = salto || Math.abs(s.lat) > .1 ? 0 : (s.reposo || 0) + .016;
    puesto.ext = { pv: PV, ojo: [HX, OJO, HZ + vista.d], s: S, base: por(mover(s.x, s.y, s.z), por(girar('y', s.giro + rumbo), escala(S))), cuerpo: base, Q: Q, amb: h.tinte, bri: g.map(function (q) { return q * fz; }), bor: h.borde, claro: Math.min(1, h.claro + .22) };
    ropero3d.dibuja(puesto);
  }
  function alma(x, y, z, n) { for (var i = 0; i < n && almas.length < 250; i++) almas.push({ x: x + (Math.random() - .5) * .8, y: y + Math.random() * 1.6, z: z + (Math.random() - .5) * .6, v: .4 + Math.random() * .9, e: 0, d: .7 + Math.random() * .8, f: Math.random() * 6 }); }
  function vivir(dt) {
    if (!quieto && Math.min(prg, velo) > .9) { if (Math.random() < dt * 5) almas.push({ x: FUEGO[0] + .5 + (Math.random() - .5) * .6, y: .7, z: FUEGO[2] + .5 + (Math.random() - .5) * .5, v: .45 + Math.random() * .4, e: 0, d: 2 + Math.random() * 1.6, f: Math.random() * 6 }); if (Math.random() < dt * 3) almas.push({ x: PORTAL[0] + (Math.random() - .5) * 2, y: PORTAL[1] + 1 + Math.random() * 3, z: PORTAL[2] + .8, v: .1, e: 0, d: 2, f: Math.random() * 6 }); if (Math.random() < dt * 1.6) almas.push({ x: (Math.random() - .5) * 15, y: .3 + Math.random() * 1.2, z: -2 - Math.random() * 8, v: .13, e: 0, d: 4, f: Math.random() * 6 }); }
    almas = almas.filter(function (a) { a.e += dt; a.y += a.v * dt; a.x += Math.sin(T * 1.6 + a.f) * .16 * dt; return a.e < a.d; });
    var seg = modo === 'vestidor' ? .5 : 1; yo.mira = entre(yo.mira, Math.cos(rumbo) < 0 ? 0 : tope(-Math.atan2(Math.sin(rumbo), Math.cos(rumbo)) + raton[0] * .85 * seg, -1.05, 1.05), 1 - Math.exp(-dt * 7)); yo.miraX = entre(yo.miraX || 0, tope(raton[1] * .3, -.3, .26), 1 - Math.exp(-dt * 7));
    if (!tomado) { rumbo += inercia * dt; inercia *= Math.exp(-dt * 4); } yo.saluda += dt; yo.salto += dt; yo.susto += dt;
    // Lo de la espalda se enseña solo: das la vuelta y te quedas así hasta que te giren
    if (meta3d != null && !tomado) { var gi = Math.atan2(Math.sin(meta3d - rumbo), Math.cos(meta3d - rumbo)); rumbo += gi * (quieto ? 1 : 1 - Math.exp(-dt * 5)); inercia = 0; if (Math.abs(gi) < .01) meta3d = null; }
    // Lo que cuelga se queda atrás al girar y vuelve con rebote
    if (puesto) { var w = tope((rumbo - (yo.ru == null ? rumbo : yo.ru)) / Math.max(dt, .001), -9, 9); yo.latv += (-70 * yo.lat - 6 * yo.latv) * dt + (w - yo.vuelta) * .55; yo.vuelta = w; yo.lat = tope(yo.lat + yo.latv * dt, -.8, .8); } yo.ru = rumbo;
    brote = Math.max(0, brote - dt * 1.1); velo = tope(velo + (modo === 'vestidor' ? -1 : 1) * dt * 2, 0, 1);
    gente = gente.filter(function (s) { if (vivirUno(s, dt)) return true; if (s.et) s.et.remove(); return false; });
  }
  // ---------- Vida de los demás: por dónde se camina ----------
  var X0 = -14, Z0 = -22, AN = 29, FO = 21, CAM = null;
  function pasa(i, j) { return M.libre(i, j); }
  function cabe(x, z) { return [-.28, .28].every(function (a) { return [-.28, .28].every(function (b) { return pasa(Math.floor(x + a), Math.floor(z + b)); }); }); }
  function recto(a, b) { var d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .2), h = null; for (var i = 1; i < n; i++) { var x = entre(a[0], b[0], i / n), z = entre(a[1], b[1], i / n), y; if (!cabe(x, z)) return false; y = alto(x, z); if (h !== null && Math.abs(y - h) > 1) return false; h = y; } return true; }
  // Camino por casillas alrededor de árboles, troncos y casa, y después estirado para que no vaya en zigzag
  function camino(x, z, a, b) {
    var n = AN * FO, de = new Int16Array(n).fill(-1), c0 = (Math.floor(z) - Z0) * AN + Math.floor(x) - X0, c1 = (Math.floor(b) - Z0) * AN + Math.floor(a) - X0, D = new Float32Array(n).fill(1e9), pend = [c0], q, i, j; D[c0] = 0;
    while (pend.length) {
      for (i = 0, j = 0; i < pend.length; i++) if (D[pend[i]] < D[pend[j]]) j = i; q = pend.splice(j, 1)[0]; if (q === c1) break; var qx = q % AN + X0, qz = Math.floor(q / AN) + Z0, hq = alto(qx, qz);
      for (i = -1; i <= 1; i++) for (j = -1; j <= 1; j++) { var nx = qx + i, nz = qz + j, k = (nz - Z0) * AN + nx - X0; if (!i && !j || nx < X0 || nz < Z0 || nx >= X0 + AN || nz >= Z0 + FO || (!pasa(nx, nz) && k !== c1) || Math.abs(alto(nx, nz) - hq) > 1 || i && j && (!pasa(qx + i, qz) || !pasa(qx, qz + j))) continue; var d = D[q] + (i && j ? 1.41 : 1); if (d < D[k] - .001) { if (D[k] > 1e8) pend.push(k); D[k] = d; de[k] = q; } }
    }
    if (c1 !== c0 && de[c1] < 0) return null;
    var r = [[a, b]]; for (q = de[c1]; q >= 0 && q !== c0; q = de[q]) r.unshift([q % AN + X0 + .5, Math.floor(q / AN) + Z0 + .5]);
    var o = [], p = [x, z]; for (i = 0; i < r.length; i = j + 1) { for (j = r.length - 1; j > i && !recto(p, r[j]); j--); o.push(r[j]); p = r[j]; } return o;
  }
  function azar(a, b) { return a + Math.random() * (b - a); }
  function uno(l) { return l[Math.random() * l.length | 0]; }
  function enPlano(x, z) { if (!PV) return Math.abs(x) < 4; var p = proyectar(x, 1, z)[0]; return p > .04 && p < .96; }
  function lejosDeTodos(x, z, s, d) { return !gente.some(function (o) { if (o === s) return false; var m = o.meta || [o.x, o.z]; return Math.hypot(m[0] - x, m[1] - z) < d; }); }
  function sitioLibre(s, f) { for (var i = 0; i < 70; i++) { var x = azar(-11, 11), z = azar(-13.5, -2.6); if (cabe(x, z) && Math.hypot(x - PORTAL[0], z - PORTAL[2] - 2) > 2.6 && f(x, z) && lejosDeTodos(x, z, s, 1.3)) return [x, z]; } return null; }
  function aLaVista(x, z) { return enPlano(x, z) && !(Math.abs(x - HX) < .9 - (z - HZ) * .02) ; }
  function ir(s, m, corre, luego) { var r = m && camino(s.x, s.z, m[0], m[1]); if (!r) return false; s.ruta = r; s.meta = m; s.corre = !!corre; s.luego = luego; s.pose = 'parado'; s.hace = null; return true; }
  function hacer(s, k, t, mas) { s.hace = { k: k, t: t, e: 0, con: null, g: .3 }; for (var i in mas || {}) s.hace[i] = mas[i]; }
  function hacia(s, x, z) { return Math.atan2(x - s.x, z - s.z); }
  function aCamara(s) { return hacia(s, HX, HZ + vista.d); }
  function ocioso(o) { return !o.ruta && !o.sale && !o.hola && !o.cola && o.pose !== 'sentado' && o.hace && o.hace.k === 'quieto' && o.pres > .9 && enPlano(o.x, o.z); }
  function pausa(s) { hacer(s, 'quieto', azar(8, 20), { rumbo: aCamara(s) + azar(-.7, .7) }); s.pose = Math.random() < .3 ? 'brazos' : 'parado'; }
  function andando(s) { return gente.filter(function (o) { return o !== s && o.ruta && !o.sale; }).length; }
  var IDEAS = {
    pasear: [3, function (s) { return ir(s, sitioLibre(s, aLaVista), false, pausa); }],
    // Se va del plano y vuelve al rato, a veces por el otro lado
    fuera: [2.5, function (s) { if (gente.filter(function (o) { return o.fuera; }).length >= Math.max(1, Math.round(gente.length / 3))) return false; var m = sitioLibre(s, function (x, z) { var p = PV && proyectar(x, 1, z)[0]; return z > -11 && (p < -.07 || p > 1.07); }); return m && (s.fuera = ir(s, m, false, function () { hacer(s, 'quieto', azar(20, 50), { luego: function () { s.fuera = false; if (!ir(s, sitioLibre(s, aLaVista), false, pausa)) pausa(s); } }); })); }],
    sentarse: [2, function (s) { var l = BANCOS.filter(function (b) { return lejosDeTodos(b[0], b[1], s, .8); }); if (!l.length) return false; var b = uno(l); return ir(s, [b[3], b[4]], false, function () { s.ruta = [[b[0], b[1]]]; s.meta = [b[0], b[1]]; s.sube = true; s.luego = function () { s.pose = 'sentado'; hacer(s, 'quieto', azar(25, 55), { rumbo: b[2], luego: function () { s.pose = 'parado'; s.ruta = [[b[3], b[4]]]; s.sube = true; s.luego = decidir; } }); }; }); }],
    charlar: [5, function (s) { var o = uno(gente.filter(function (o) { return o !== s && ocioso(o); })); if (!o) return false; var l = Math.random() < .5 ? 1 : -1, m = [[1.25 * l, .15], [-1.25 * l, .15], [1.1 * l, -.6], [-1.1 * l, -.6]].map(function (q) { return [o.x + q[0], o.z + q[1]]; }).filter(function (q) { return cabe(q[0], q[1]) && lejosDeTodos(q[0], q[1], s, .9); })[0]; if (!m || !ir(s, m, false, function () { if (o.sale || o.ruta || o.hola) return pausa(s); var t = azar(14, 28); o.pose = 'parado'; hacer(s, 'charla', t, { con: o }); hacer(o, 'charla', t + .6, { con: s, g: 2.4 }); s.saluda = 0; })) return false; hacer(o, 'quieto', 20, { mira: s }); return true; }],
    picar: [.6, function (s) { var l = M.troncos.filter(function (q) { return enPlano(q[0] + .5, q[1] + .5); }), q = l.length && uno(l), m = q && [[0, 1.15], [1.15, 0], [-1.15, 0]].map(function (d) { return [q[0] + .5 + d[0], q[1] + .5 + d[1]]; }).filter(function (p) { return cabe(p[0], p[1]) && lejosDeTodos(p[0], p[1], s, .9); })[0]; return m && ir(s, m, false, function () { hacer(s, 'golpea', azar(4, 7), { rumbo: hacia(s, q[0] + .5, q[1] + .5), luego: function () { pausa(s); } }); }); }]
  };
  function decidir(s) {
    s.meta = null; s.ruta = null; if (andando(s) >= Math.max(2, Math.round(gente.length / 5))) return pausa(s); // pocos caminan a la vez
    var ks = Object.keys(IDEAS).filter(function (k) { return k !== s.antes; });
    for (var i = 0; i < 5; i++) { var t = 0, r, k; ks.forEach(function (q) { t += IDEAS[q][0]; }); r = Math.random() * t; k = ks.filter(function (q) { return (r -= IDEAS[q][0]) <= 0; })[0] || ks[0]; if (IDEAS[k][1](s)) { s.antes = k; return; } }
    pausa(s);
  }
  // El portal es una lámina: quien está detrás no se ve, así que entrar y salir es solo cruzarla
  var UMBRAL = PORTAL[2] + .5, DETRAS = PORTAL[2] - .55;
  function llegar(s, cola) { s.x = PORTAL[0] + azar(-.3, .3); s.z = DETRAS; s.y = PORTAL[1] + 1; s.pres = 1; s.giro = 0; s.cola = .15 + cola * .8; s.pose = 'parado'; s.hace = null; s.ruta = null; }
  function cruzar(s) { brote = 1; alma(s.x, PORTAL[1] + 1, UMBRAL + .5, 14); s.corre = false; s.ruta = [[s.x, PORTAL[2] + 1.9]]; s.sube = true; s.luego = function () { s.saluda = 0; s.salto = 0; hacer(s, 'quieto', 1.5, { rumbo: aCamara(s), luego: function () { if (!ir(s, sitioLibre(s, function (x, z) { return aLaVista(x, z) && z > -9; }), false, pausa)) decidir(s); } }); }; }
  function irse(s) {
    s.sale = true; s.fuera = false; s.hola = null; s.cola = 0; if (s.et) s.et.lastChild.textContent = 'Desconectado';
    if (modo !== 'portada' || s.pres < .5) { s.adios = true; return; }
    if (s.z < UMBRAL) { s.ruta = [[s.x, DETRAS]]; s.sube = true; s.luego = function () { s.fin = true; }; return; }
    var a = PORTAL[0] + azar(-.3, .3), b = PORTAL[2] + 1.9; if (s.pose === 'sentado') { s.x = s.x > -3.3 ? s.x : -2.9; s.z = s.z < -7 ? -6.65 : s.z; }
    if (!ir(s, [a, b], true, function () { brote = 1; alma(a, PORTAL[1] + 1, UMBRAL + .5, 14); s.corre = false; s.ruta = [[a, DETRAS]]; s.sube = true; s.luego = function () { s.fin = true; }; })) s.adios = true;
  }
  function suave(s, r, v) { var d = Math.atan2(Math.sin(r - s.giro), Math.cos(r - s.giro)); s.giro += d * v; }
  function vivirUno(s, dt) {
    s.saluda += dt; s.salto += dt; s.golpe += dt; s.asiente += dt;
    if (!velo && !s.adios) return true; // en Personalizar se quedan en pausa
    var hay = !s.adios && pisa(s) ? 1 : 0; s.pres = tope(s.pres + (hay ? 1 : -1) * dt * (hay ? 2.4 : 3.4), 0, 1); if (s.fin || s.adios && !s.pres) return false; if (!hay) return true;
    var agacha = 0, mira = null, v, h = s.hace, giro = 1 - Math.exp(-dt * 5), paso = 0;
    if (s.cola > 0) { s.cola -= dt; if (s.cola <= 0) { s.cola = 0; cruzar(s); } return true; }
    if (s.hola) { // le hicieron clic: deja lo que hacía y te contesta
      s.hola.t += dt; var t = s.hola.t; suave(s, s.pose === 'sentado' ? s.giro : aCamara(s), giro); mira = aCamara(s);
      if (s.hola.k === 1 && s.pose !== 'sentado') { agacha = t < 1.1 && t % .55 < .3 ? 1 : 0; if (t > 1.1 && t - dt <= 1.1) s.saluda = 0; } else if (s.pose !== 'sentado' && t > .6 && t - dt <= .6) s.salto = 0;
      if (t > 3) s.hola = null;
    } else if (s.ruta) {
      if (!s.ruta.length) { s.ruta = null; s.sube = false; v = s.luego; s.luego = null; if (v) v(s); }
      else { var a = s.ruta[0], dx = a[0] - s.x, dz = a[1] - s.z, d = Math.hypot(dx, dz); s.vel = entre(s.vel || 0, s.corre ? 2.4 : 1.15, 1 - Math.exp(-dt * 4)); v = s.vel * dt; paso = 1; if (d <= v) { s.x = a[0]; s.z = a[1]; s.ruta.shift(); } else { suave(s, Math.atan2(dx, dz), giro); s.x += dx / d * v; s.z += dz / d * v; } }
    } else if (h) {
      h.t -= dt; h.e += dt; h.g -= dt; v = h.con;
      if (v && v.sale) { s.hace = null; pausa(s); return true; }
      if (h.k === 'charla') { mira = hacia(s, v.x, v.z); suave(s, mira + (s.x < v.x ? -.45 : .45), giro); if (h.g <= 0) { h.g = azar(2.6, 5); if (Math.random() < .5) s.asiente = 0; else s.habla = 1.6; } }
      else if (h.k === 'golpea') { suave(s, h.rumbo, giro); mira = h.rumbo; if (s.golpe > .6) s.golpe = 0; }
      else { if (h.rumbo != null) suave(s, h.rumbo, giro * .6); if (h.mira) mira = hacia(s, h.mira.x, h.mira.z); else if (h.g <= 0) { h.g = azar(3, 8); h.m = Math.random() < .4 ? 0 : azar(-.7, .7); } if (Math.random() < dt * .008) s.saluda = 0; }
      if (h.t <= 0 && s.hace === h) { s.hace = null; if (h.luego) h.luego(); else decidir(s); }
    } else decidir(s);
    if (s === encima && !s.ruta) mira = aCamara(s);
    s.habla = Math.max(0, (s.habla || 0) - dt); s.anda = paso; s.paso = entre(s.paso || 0, paso, 1 - Math.exp(-dt * 7)); if (!paso) s.vel = 0; s.ciclo = (s.ciclo || 0) + dt * (s.vel || 0) * 4.6 * paso; s.agacha = entre(s.agacha || 0, agacha, 1 - Math.exp(-dt * 26));
    var m = mira == null ? (h && h.m || 0) * (paso ? 0 : 1) : Math.atan2(Math.sin(mira - s.giro), Math.cos(mira - s.giro)); s.mira = entre(s.mira, tope(m, -1.15, 1.15), 1 - Math.exp(-dt * 3.5)); s.miraX = s.asiente < 1.2 ? Math.sin(s.asiente / 1.2 * Math.PI * 4) * .16 : (s.miraX || 0) * Math.exp(-dt * 8);
    if (s.pose !== 'sentado') { var y = s.sube && s.z > -10 ? s.y : alto2(s.x, s.z); if (y > s.y + .5 && s.salto > .5 && paso) s.salto = .12; s.y = entre(s.y, y, 1 - Math.exp(-dt * 13)); } if (paso) s.brillo = null;
    // Que no se atraviesen al cruzarse
    s.tramo = paso ? (s.tramo || 0) + dt : 0; if (paso && s.tramo < 7 && !s.sube && !s.sale && s.meta && Math.hypot(s.meta[0] - s.x, s.meta[1] - s.z) > 1.3) gente.forEach(function (o) { if (o === s || !o.pres || o.z < UMBRAL) return; var a = s.x - o.x, b = s.z - o.z, d = Math.hypot(a, b); if (d < .7 && d > .01) { var f = (.7 - d) * .3, nx = s.x + (a / d - b / d * .6) * f, nz = s.z + (b / d + a / d * .6) * f; if (cabe(nx, nz)) { s.x = nx; s.z = nz; } } });
    return true;
  }
  function alto2(x, z) { return z < PORTAL[2] + 1 && Math.abs(x - PORTAL[0]) < 1 ? PORTAL[1] + 1 : alto(x, z); }
  // Mientras la isla se construye, cada quien aparece cuando ya tiene suelo
  function pisa(s) { return prg > .93 || prg > .15 + Math.hypot(s.x - HX, s.z - HZ) / 30 * .62; }
  function alto(x, z) { var h = M.suelo(Math.floor(x), Math.floor(z)); return h < 0 ? 0 : h; }
  function dibujar() {
    var h = HORAS[hora || horaActual()], i; gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.cullFace(gl.BACK); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Cielo, en píxeles gordos como los de la interfaz
    var e = P.cielo, px = Math.max(1, Math.round(2 * W / (canvas.clientWidth || W))); gl.depthMask(false); gl.disable(gl.CULL_FACE); usar(e, bCuad, 2); gl.uniform2f(e.u.tam, W / px, H / px); gl.uniform1f(e.u.hz, .5 + .5 * vista.y); gl.uniform1f(e.u.t, quieto ? 0 : T); gl.uniform1f(e.u.noche, h.noche ? 1 : 0); [0, 1, 2, 3].forEach(function (k) { gl.uniform3fv(e.u['c' + k], rgb(h.cielo[k])); }); gl.uniform3fv(e.u.sol, rgb(h.sol)); gl.uniform4f(e.u.disco, h.disco[0] + vista.x * .5, h.disco[1] + (vista.y - .076) * .5, h.disco[2] * 1.3, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
    e = P.mundo; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tMundo);
    usar(e, bNubes.b, 10); comun(e, h); var nb = rgb(h.nube); gl.uniform3fv(e.u.tinte, nb); gl.uniform2f(e.u.lejos, 60, 90); gl.uniform1f(e.u.prog, 1); gl.uniform1f(e.u.opaco, 1); gl.uniform1f(e.u.t, T); [-150, 0].forEach(function (d) { gl.uniformMatrix4fv(e.u.v, false, por(PV, mover((quieto ? 0 : T * .35 % 150) + d + 20, 0, 0))); gl.drawArrays(gl.TRIANGLES, 0, bNubes.n); });
    var m = P.mar; usar(m, bMar, 2); gl.uniformMatrix4fv(m.u.v, false, PV); gl.uniform1f(m.u.t, quieto ? 0 : T); gl.uniform3fv(m.u.mar, rgb(h.mar[0])); gl.uniform3fv(m.u.mar2, rgb(h.mar[1])); gl.uniform3fv(m.u.niebla, rgb(h.cielo[3])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    var otros = velo > 0 ? gente.filter(function (s) { return s.pres > 0 && !(s.cola > 0); }) : [], v2 = velo * velo * (3 - 2 * velo);
    function isla(cuanto, opaco) { gl.enable(gl.CULL_FACE); usar(e, bMundo, 10); comun(e, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tMundo); gl.uniformMatrix4fv(e.u.v, false, PV); gl.uniform1f(e.u.prog, cuanto); gl.uniform1f(e.u.opaco, opaco); gl.uniform1f(e.u.brote, brote); gl.uniform1f(e.u.t, T); gl.drawArrays(gl.TRIANGLES, 0, M.n); }
    function sombras(l, f) { var o = P.sombra; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); usar(o, bCuad, 2); gl.disable(gl.CULL_FACE); gl.uniformMatrix4fv(o.u.v, false, PV); l.forEach(function (s) { if (s.pose === 'sentado' || s.z < UMBRAL + .3) return; gl.uniform4f(o.u.o, s.x, s.y, s.z, .52); gl.uniform1f(o.u.f, s.pres * f); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }); gl.depthMask(true); gl.disable(gl.BLEND); }
    function personas(l, opaco) { var o = P.gente; usar(o, bGente, 8); comun(o, h); gl.uniformMatrix4fv(o.u.v, false, PV); gl.uniform1f(o.u.opaco, opaco); l.forEach(function (s) { pintarSer(s, h, s === yo); }); }
    if (velo < 1) isla(Math.min(prg, .06), 1); // en Personalizar solo queda el suelo bajo tus pies
    if (velo === 1) { isla(prg, 1); sombras(otros, 1); personas(otros, 1); }
    else if (velo > 0) { // primero la profundidad y después el color, para que se desvanezca entera y no se vea por dentro
      gl.colorMask(false, false, false, false); isla(prg, 1); personas(otros, 1); gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); isla(prg, v2); personas(otros, v2); gl.disable(gl.BLEND);
    }
    sombras([yo], 1); personas([yo], 1);
    if (almas.length) { var A = new Float32Array(almas.length * 4); almas.forEach(function (a, i) { A.set([a.x, a.y, a.z, Math.min(1, a.e * 4, (a.d - a.e) * 1.6) * (h.noche ? 1 : .85)], i * 4); }); var o = P.alma; usar(o, bAlmas, 4); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A); gl.uniformMatrix4fv(o.u.v, false, PV); gl.uniform1f(o.u.k, H / TG / 2); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.POINTS, 0, almas.length); gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  // Nombres sobre cada cabeza; si dos chocan, gana quien está más cerca
  function etiquetas() {
    if (!nombres) return; var an = canvas.clientWidth, al = canvas.clientHeight, puestas = [], hy = proyectar(yo.x, yo.y + 1.95 + crece * S, yo.z); puestas.push([hy[0] * an - 80, hy[1] * al - 44, 160, 150]);
    if (yoNombre) { if (!yo.et) { yo.et = document.createElement('span'); yo.et.className = 'yo'; nombres.appendChild(yo.et); } if (yo.et.textContent !== yoNombre) { yo.et.textContent = yoNombre; yo.an = 0; } if (!yo.an) yo.an = yo.et.offsetWidth; yo.et.style.transform = 'translate(' + Math.round(hy[0] * an - yo.an / 2) + 'px,' + Math.round(hy[1] * al - 44) + 'px)'; } else if (yo.et) { yo.et.remove(); yo.et = null; }
    gente.slice().sort(function (a, b) { return (b === encima) - (a === encima) || (b.visto ? 3 : 0) + b.z - (a.visto ? 3 : 0) - a.z; }).forEach(function (s) {
      var e = s.et; if (!e) { e = s.et = document.createElement('span'); e.appendChild(document.createElement('b')).textContent = s.nombre; e.appendChild(document.createElement('small')).textContent = 'Conectado'; nombres.appendChild(e); s.an = 0; } if (!s.an) s.an = e.offsetWidth;
      var p = proyectar(s.x, s.y + (s.pose === 'sentado' ? 1.62 : 2.02), s.z), X = p[0] * an, Y = p[1] * al - 4, c = [tope(X - s.an / 2, 4, an - s.an - 4), Y - 56, s.an, 56], ve = modo === 'portada' && s.pres > .5 && !s.fin && s.z > UMBRAL && X > 10 && X < an - 10 && Y > 60, m = s.visto ? -8 : 4;
      if (s !== encima) ve = ve && !puestas.some(function (q) { return c[0] < q[0] + q[2] + m && c[0] + c[2] + m > q[0] && c[1] < q[1] + q[3] + m && c[1] + c[3] + m > q[1]; });
      s.visto = ve; if (ve) puestas.push(c); e.style.transform = 'translate(' + Math.round(c[0]) + 'px,' + Math.round(c[1]) + 'px)'; e.className = (ve ? 've ' : '') + (s === encima ? 'encima ' : '') + (s.sale ? 'sale' : '');
    });
  }
  function medir() { var r = Math.min(devicePixelRatio || 1, 2), a = Math.max(2, canvas.clientWidth * r | 0), b = Math.max(2, canvas.clientHeight * r | 0); if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; } W = a; H = b; }
  function cuadro(ahora) {
    requestAnimationFrame(cuadro); if (document.hidden || dormido || !canvas.clientWidth) { antes = ahora; return; }
    // Sin foco baja el ritmo: el launcher no debe gastar mientras juegas o haces otra cosa
    var min = document.hasFocus() || prg !== meta ? 15 : 60; if (ahora - ultimo < min) return; ultimo = ahora;
    var dt = Math.min(.06, (ahora - antes) / 1000); antes = ahora; T += dt;
    if (prg !== meta) { var d = meta - prg; prg += Math.sign(d) * Math.min(Math.abs(d), Math.max(dt * .22, Math.abs(d) * dt * 2.4)); if (Math.abs(meta - prg) < .0005) prg = meta; }
    medir(); vivir(dt); camara(dt); dibujar(); etiquetas();
  }

  // ---------- Mouse ----------
  function donde(e) { var b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; }
  function quien(p) { var r = null, a = canvas.clientWidth / canvas.clientHeight, hy = proyectar(yo.x, .95, yo.z), t = 1 / (TG * hy[2]) * .5; if (Math.abs(p[0] - hy[0]) * a < t * .5 && Math.abs(p[1] - hy[1]) < t) return yo; gente.filter(function (s) { return s.pres > .5 && !s.cola; }).sort(function (a, b) { return b.z - a.z; }).some(function (s) { var q = proyectar(s.x, s.y + .95, s.z), t = 1 / (TG * q[2]) * .5; if (Math.abs(p[0] - q[0]) * a < t * .45 && Math.abs(p[1] - q[1]) < t) { r = s; return true; } }); return r; }
  addEventListener('pointermove', function (e) { var p = donde(e), hy = PV ? proyectar(yo.x, 1.6, yo.z) : [.5, .3]; raton = [tope((p[0] - hy[0]) * 2, -1.2, 1.2), tope((p[1] - hy[1]) * 2, -1, 1.2)]; if (tomado) { if (tomado.giro) canvas.style.cursor = 'grabbing'; var d = (e.clientX - tomado.x) * .011; if (Math.abs(e.clientX - tomado.x0) > 4) tomado.giro = true; tomado.x = e.clientX; rumbo += d; inercia = d * 40; } });
  canvas.addEventListener('pointermove', function (e) { if (tomado) return; var s = PV && quien(donde(e)); encima = s && s !== yo ? s : null; canvas.style.cursor = s === yo && modo !== 'portada' ? 'grab' : s ? 'pointer' : ''; if (api.sobreYo) api.sobreYo(s === yo); });
  canvas.addEventListener('pointerleave', function () { encima = null; });
  canvas.addEventListener('pointerdown', function (e) { var s = quien(donde(e)); if (s && s !== yo) { if (s.sale) return; s.veces = (s.veces || 0) + 1; s.hola = { t: 0, k: (s.veces + (s.fase | 0)) % 2 }; s.salto = s.hola.k || s.pose === 'sentado' ? 9 : 0; s.saluda = s.hola.k && s.pose !== 'sentado' ? 9 : 0; alma(s.x, s.y + .3, s.z, 10); return; } tomado = { x: e.clientX, x0: e.clientX, yo: s === yo }; inercia = 0; meta3d = null; canvas.setPointerCapture(e.pointerId); });
  ['pointerup', 'pointercancel'].forEach(function (k) { canvas.addEventListener(k, function () { var t = tomado; tomado = null; canvas.style.cursor = ''; if (k !== 'pointerup' || !t || !t.yo || t.giro) return; if (modo === 'portada' && api.clicYo) return api.clicYo(); yo.salto = 0; yo.saluda = 0; yo.susto = 0; }); });
  canvas.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') rumbo -= .3; if (e.key === 'ArrowRight') rumbo += .3; });
  requestAnimationFrame(cuadro);

  function pielEn(s) {
    var p = pieles[s.nombre]; if (s.puesta === (p ? p.png : '-')) return; if (!p) { s.puesta = '-'; vestir(s, pielDe(s.nombre), false); return; }
    s.puesta = p.png; var i = new Image(); i.onload = function () { if (s.puesta === p.png && vestir(s, i, p.fino)) alma(s.x, s.y, s.z, 4); }; i.src = 'data:image/png;base64,' + p.png; if (!s.tex) vestir(s, pielDe(s.nombre), false);
  }
  var primera = true, ultimos = [];
  var api = {
    esFino: false,
    skin: function (img, f) { if (!vestir(yo, img, f)) return false; api.esFino = yo.fino; api.sello++; ponerRopa(); return true; },
    fino: function (f) { api.esFino = yo.fino = !!f; api.sello++; ponerRopa(); },
    // Accesorios: l = { ranura: [pieza, color] }. sello cambia con la skin; piel es su lienzo, para las miniaturas
    sello: 0, piel: yo.lienzo, ropa: function (l) { look = l; ponerRopa(); }, susto: function () { yo.susto = 0; }, girarA: function (a) { meta3d = a; }, deEspaldas: function () { return Math.cos(meta3d == null ? rumbo : meta3d) < .2; }, acercar: function (f) { foco = f; },
    yo: function (n) { if (n === yoNombre) return; yoNombre = n; api.jugadores(ultimos); },
    gesto: function (n) { yo.saluda = 0; if (n) { yo.salto = 0; alma(yo.x, yo.y, yo.z, n); } },
    png: function () { return yo.lienzo.toDataURL('image/png').split(',')[1]; },
    pieles: function (p) { Object.keys(p).forEach(function (k) { if (p[k] && /^[A-Za-z0-9+\/=]+$/.test(p[k].png || '')) pieles[k] = p[k]; }); gente.forEach(pielEn); },
    jugadores: function (ns) {
      ultimos = ns; var otros = ns.filter(function (n) { return n !== yoNombre; }).slice(0, SITIOS.length);
      gente.forEach(function (s) { if (!s.sale && otros.indexOf(s.nombre) < 0) irse(s); });
      var cola = 0;
      otros.forEach(function (n, i) {
        var s = gente.filter(function (s) { return s.nombre === n; })[0];
        if (s) { if (s.sale) { s.sale = s.adios = false; if (s.et) s.et.lastChild.textContent = 'Conectado'; if (s.z < UMBRAL + .5) llegar(s, cola++); else decidir(s); } return; }
        s = ser(n); pielEn(s); gente.push(s);
        if (!primera) return llegar(s, cola++); // quien entra sale del portal
        var q = SITIOS[i]; s.x = q[0]; s.z = q[1]; s.giro = q[2]; s.pose = q[3]; s.y = alto(s.x, s.z); s.pres = 0; hacer(s, 'quieto', s.pose === 'sentado' ? azar(15, 40) : azar(3, 20), { rumbo: q[2] });
        if (s.pose === 'sentado') { var b = BANCOS[i === 2 ? 0 : 1]; s.hace.luego = function () { s.pose = 'parado'; s.ruta = [[b[3], b[4]]]; s.sube = true; s.luego = decidir; }; }
      });
      if (ns.length) primera = false;
    },
    progreso: function (p, ya) { meta = tope(p, 0, 1); if (ya) prg = meta; },
    vista: function (v) { modo = v; if (v === 'portada') { foco = null; if (Math.cos(rumbo) < .2) meta3d = -.28; } if (v !== 'portada') almas.forEach(function (a) { a.d = Math.min(a.d, a.e + .5); }); if (v === 'portada') rumbo = Math.atan2(Math.sin(rumbo), Math.cos(rumbo)); },
    hora: function (h) { hora = h; },
    dormir: function (s) { dormido = s; },
    // La misma isla a otra hora, copiada en un lienzo chico
    muestra: function (c, h) { var a = [hora, prg, almas, velo]; hora = h; prg = velo = 1; almas = []; medir(); if (!PV) camara(0); dibujar(); var w = c.canvas.width, al = c.canvas.height, sw = W, sh = W * al / w; c.drawImage(canvas, 0, Math.max(0, (H - sh) * .3), sw, sh, 0, 0, w, al); hora = a[0]; prg = a[1]; almas = a[2]; velo = a[3]; dibujar(); },
    foto: function () { return { bloques: M.bloques, vertices: M.n, gente: gente.map(function (s) { return { n: s.nombre, x: s.x, z: s.z, y: s.y, pres: s.pres, sale: !!s.sale, k: s.cola ? 'cola' : s.hola ? 'hola' : s.ruta ? 'camina' : s.hace && s.hace.k, pose: s.pose, p: PV && proyectar(s.x, s.y + 1, s.z) }; }) }; }
  };
  return api;
};
window.Escena.pielDe = pielDe;
})();
