/* Hoy: la portada de Personalizar. Todo lo que cambia solo, para que haya algo que mirar cada día y cada semana.
     Hoy.datos({ prestada: { id, color, quedan: horas }, sellos: 0..7, sellado: bool, manana: bool,
                 reto: { tema, pista, fase: 'armar' | 'votar' | 'listo', plazo, mio: look | null, voto: nombre | null, entradas: [{ nombre, look }] },
                 votacion: { plazo, mio: id | null, opciones: [{ id, n, votos }] },
                 gente: [{ nombre, look, png, fino }] })    lo manda el server; lo que no venga, no sale
                 quedada: { id } (la que te quedaste una semana), nota: texto, extra: función })   nota y extra solo los usa hoy-pruebas.js
     Lo que pide al server: 'sello' (se puso la prestada) · 'quedar' { id } (canjea 7 sellos) · 'reto' { look } · 'votar' { nombre } · 'proxima' { id } · 'pedir' { texto } */
(function () {
'use strict';
var K = window.Vestidor, D = null, X = null, $ = function (i) { return document.getElementById(i); }, W = function () { return window.Launcher; }, T = function () { return window.Tienda; };
var pieles = {};
function px(filas, q, k) { var n = filas[0].length, s = '', por = {}; filas.forEach(function (f, y) { f.split('').forEach(function (c, x) { if (q[c]) por[c] = (por[c] || '') + 'M' + x + ' ' + y + 'h1v1h-1z'; }); }); for (var c in por) s += '<path fill="' + q[c] + '" d="' + por[c] + '"/>'; return '<svg viewBox="0 0 ' + n + ' ' + filas.length + '" width="' + n * k + '" height="' + filas.length * k + '" shape-rendering="crispEdges" aria-hidden="true">' + s + '</svg>'; }
var LLAMA = ['....B.....', '....BB....', '...BBB.B..', '..BBLB.B..', '..BLLBBB..', '.BBLWLLBB.', '.BLLWWLBB.', '.BLWWWLLB.', '.BBLWWLB..', '..BBBBBB..'], SELLO = { B: '#00b4e6', L: '#6ff0ff', W: '#ffffff' };
var DIBUJOS = {
  nutria: [['................', '....CC....CC....', '...CCCCCCCCCC...', '...CCCCCCCCCC...', '...CNBCCCCNBC...', '...CNNCCCCNNC...', '...CCBBNNBBCC...', '...CBBBNNBBBC...', '....BBBBBBBB....', '..CCCCCCCCCCCC..', '.CCBBCCCCCCBBCC.', '.CCCCBBBBBBCCCCC', '..CCCCCCCCCCCCDC', '.......DD...DDD.', '............DD..', '................'], { C: '#8a5a38', D: '#5f3b24', B: '#e8d0aa', N: '#1b1420' }],
  charro: [['................', '......RRRR......', '.....RYRRYR.....', '.....RRRRRR.....', '....RRYRRYRR....', '....RRRRRRRR....', '....GGGGGGGG....', 'R..YRRRRRRRRY..R', 'RR.RRYRRRRYRR.RR', 'RRRRRRRRRRRRRRRR', '.YRRYRRYYRRYRRY.', '..DDDDDDDDDDDD..', '....DDDDDDDD....', '................', '................', '................'], { R: '#c23a3a', D: '#7c2030', Y: '#ffd34a', G: '#2f8a58' }],
  mate: [['...........SS...', '..........SS....', '.........SS.....', '........SS......', '...VVVVVSVVV....', '..MVGVVGVVGVM...', '..MMMMMMMMMMM...', '..SSSSSSSSSSS...', '..BBBBBBBBBBD...', '..BHBBBBBBBBD...', '..BHBBBBBBBDD...', '...BHBBBBBBD....', '...BBBBBBBDD....', '....BBBBBDD.....', '.....DDDDD......', '................'], { S: '#cfd8ea', V: '#6fae3c', G: '#a6d95e', M: '#6b3d22', B: '#a8632f', H: '#d9954f', D: '#74401f' }]
};
function nuevo(t, c, x) { return X.nuevo(t, c, x); }
function bot(t, f, primero) { var b = nuevo('button', 'ui-btn' + (primero ? ' ui-btn--primary' : ''), t); b.type = 'button'; b.onclick = f; return b; }
function pide(a, d, f, b) { if (b) b.disabled = true; T().pide(a, d).then(f || function () {}, function (e) { if (b) b.disabled = false; W().avisar({ titulo: 'No se pudo', texto: e && e.message || 'Vuelve a intentar en un momento.', icono: 'info', tono: 'danger' }); }); }
function nombre(q) { return q.n; }

// ---------- La prenda prestada y los sellos ----------
function prestada(g) {
  var p = D.prestada, q = p && K.POR[p.id]; if (!q) return; var d = nuevo('section', 'h-hoy' + (q.n.length > 15 ? ' largo' : '')), foto = X.grande(q, p.color || 0), t = nuevo('div', 'h-texto'), on = X.lleva(q.id), b;
  d.setAttribute('aria-label', 'La prenda prestada de hoy'); d.appendChild(foto); t.appendChild(nuevo('small', '', 'Hoy se presta')); t.appendChild(nuevo('h3', '', q.n)); t.appendChild(nuevo('p', '', 'Gratis para todos. Llévala en Tierras hasta la medianoche.'));
  b = bot(on ? 'La llevas puesta' : 'Ponérmela hoy', function () { X.ponte(q.id, p.color || 0); X.gesto(18); if (!D.sellado) pide('sello', {}, function () { W().avisar({ titulo: D.sellos >= 7 ? 'Tarjeta completa' : 'Un sello más', texto: D.sellos >= 7 ? 'Elige una prenda para llevarla una semana.' : 'Llevas ' + D.sellos + ' de 7.', icono: 'check', tono: 'success' }); }); }, true); b.dataset.k = 'prestada'; b.disabled = on; t.appendChild(b);
  t.appendChild(nuevo('i', '', p.quedan > 1 ? 'Quedan ' + p.quedan + ' horas' : 'Queda menos de una hora')); d.appendChild(t); g.appendChild(d);
}
function sellos(g) {
  if (D.sellos == null) return; var n = Math.min(7, D.sellos), d = nuevo('section', 'h-sellos'), f = nuevo('div', 'h-fila'), i, c; d.appendChild(nuevo('h3', '', 'Tus sellos'));
  for (i = 0; i < 7; i++) { c = nuevo('span', i < n ? 'si' : ''); if (i < n) c.innerHTML = px(LLAMA, SELLO, 3); f.appendChild(c); } f.setAttribute('role', 'img'); f.setAttribute('aria-label', n + ' de 7 sellos'); d.appendChild(f);
  if (n < 7) d.appendChild(nuevo('p', '', 'Ponte la prenda del día y ganas uno. Con 7 te quedas una semana con la que quieras. Si faltas, no pierdes ninguno.')); else { d.appendChild(nuevo('p', '', 'Tarjeta completa. Elige la prenda que llevarás una semana.')); d.appendChild(bot('Elegir prenda', elegir, true)); } g.appendChild(d);
}
function elegir() {
  W().abrir('Elige una prenda', '<p>Será tuya por 7 días. Estas son las que se prestaron hace poco.</p><div class="h-rejas" id="h-elige"></div>', ''); (D.recientes || []).forEach(function (id) { var q = K.POR[id]; if (!q) return; var b = nuevo('button', 'pre'); b.type = 'button'; b.appendChild(Accesorios.foto(q, q.ini || 0)); b.appendChild(nuevo('b', '', q.n)); b.onclick = function () { pide('quedar', { id: id }, function () { W().cerrar(); W().avisar({ titulo: q.n + ' es tuya por una semana', texto: 'Empiezas otra tarjeta.', icono: 'check', tono: 'success' }); }, b); }; $('h-elige').appendChild(b); });
}

// ---------- Lo de la semana ----------
function skinDe(n) { var p = pieles[n]; return p && p.c ? p : null; }
function figura(e) { var s = skinDe(e.nombre); return s ? X.persona(e.nombre, s.c, s.fino, e.look) : nuevo('canvas'); }
function reto(g) {
  var r = D.reto; if (!r) return; var d = nuevo('section', 'h-reto'), f = nuevo('div', 'h-figuras'), t = nuevo('div', 'h-texto'), b, listo = !!r.mio, lleno = X.vacio(); r.entradas.slice(0, 2).forEach(function (e) { f.appendChild(figura(e)); });
  t.appendChild(nuevo('small', '', 'Reto de looks')); t.appendChild(nuevo('h3', '', r.tema));
  if (r.fase === 'armar') {
    t.appendChild(nuevo('p', '', listo ? 'Tu look ya está dentro. Puedes cambiarlo hasta ' + r.plazo + '.' : 'Arma un look con lo que quieras, aunque no sea tuyo. Hay hasta ' + r.plazo + '.'));
    b = bot(lleno ? 'Armar mi look' : listo ? 'Cambiar por lo que llevo' : 'Enviar lo que llevo', function () { if (X.vacio()) return X.ir('ropero', null); pide('reto', { look: X.puesto() }, function () { X.gesto(12); W().avisar({ titulo: 'Look enviado', texto: 'La votación empieza el sábado.', icono: 'check', tono: 'success' }); }, this); });
  } else if (r.fase === 'votar') { t.appendChild(nuevo('p', '', r.voto ? 'Votaste por ' + r.voto + '. Se cierra ' + r.plazo + '.' : 'Ya están los ' + r.entradas.length + ' looks. Vota hasta ' + r.plazo + '.')); b = bot(r.voto ? 'Ver los looks' : 'Ver y votar', votar); }
  else { t.appendChild(nuevo('p', '', 'Ganó ' + r.gano + '. Lleva su look completo toda la semana.')); b = bot('Ver los looks', votar); }
  t.appendChild(b); d.appendChild(f); d.appendChild(t); g.appendChild(d);
}
function votar() {
  var r = D.reto, yo = W().yo(); W().abrir(r.tema, '<p>' + (r.fase === 'votar' ? 'Elige el que más te guste. No puedes votar por el tuyo.' : 'Todos los looks de este reto.') + '</p><div class="h-rejas" id="h-votos"></div>', '');
  r.entradas.forEach(function (e) { var b = nuevo('button', 'pre alta'); b.type = 'button'; b.appendChild(figura(e)); b.appendChild(nuevo('b', '', e.nombre)); b.setAttribute('aria-pressed', r.voto === e.nombre); b.disabled = r.fase !== 'votar' || e.nombre === yo; b.onclick = function () { pide('votar', { nombre: e.nombre }, function () { W().cerrar(); W().avisar({ titulo: 'Voto guardado', texto: 'Puedes cambiarlo hasta ' + r.plazo + '.', icono: 'check', tono: 'success' }); }, b); }; $('h-votos').appendChild(b); });
}
function proxima(g) {
  var v = D.votacion; if (!v) return; var d = nuevo('section', 'h-proxima'), f = nuevo('div', 'h-fila'), total = v.opciones.reduce(function (n, o) { return n + o.votos; }, 0); d.appendChild(nuevo('small', '', 'La próxima pieza la eligen ustedes')); d.appendChild(nuevo('h3', '', '¿Cuál hacemos?'));
  v.opciones.forEach(function (o) {
    var b = nuevo('button'), z = DIBUJOS[o.id], c = Math.round(total ? o.votos / total * 100 : 0); b.type = 'button'; b.dataset.k = 'px-' + o.id; b.setAttribute('aria-pressed', v.mio === o.id); b.innerHTML = z ? px(z[0], z[1], 3) : ''; b.appendChild(nuevo('b', '', o.n)); if (v.mio) { b.appendChild(nuevo('i', '', c + ' %')); b.style.setProperty('--v', c + '%'); b.className = 'con'; }
    b.onclick = function () { if (v.mio !== o.id) pide('proxima', { id: o.id }); }; f.appendChild(b);
  }); d.appendChild(f); g.appendChild(d);
}
function gente(g) {
  if (!D.gente || !D.gente.length) return; X.titulo(g, 'Así andan hoy', 'Toca a alguien para probarte su look'); var f = nuevo('div', 'h-gente');
  D.gente.slice(0, 7).forEach(function (e) { var b = nuevo('button'); b.type = 'button'; b.dataset.k = 'q-' + e.nombre; b.appendChild(figura(e)); b.appendChild(nuevo('b', '', e.nombre)); b.setAttribute('aria-pressed', X.igual(e.look)); b.onclick = function () { X.look(e.look); }; X.prueba(b, e.look); f.appendChild(b); }); g.appendChild(f);
}
function fila(g, t, ids, mas, precio) {
  var l = ids.map(function (i) { return K.POR[i]; }).filter(Boolean).slice(0, 6); if (!l.length) return; X.titulo(g, t, '', ['Ver ' + (mas[1] || 'más'), function () { X.ir('ropero', mas[0]); }]); l.forEach(function (q) { X.prenda(g, q, null, precio); });
}
function pintar(g, x) {
  X = x; if (D.nota) g.appendChild(nuevo('p', 'h-nota', D.nota)); prestada(g); sellos(g); reto(g); proxima(g); gente(g);
  var gus = [].concat.apply([], T().listas('gustos').map(function (z) { return z[1]; })), reb = [].concat.apply([], T().listas('ofertas').map(function (z) { return z[1]; })), nue = Accesorios.catalogo().filter(function (q) { return q.para === 'nueva' && !q.de; }).reverse().map(function (q) { return q.id; });
  if (D.extra) D.extra(g, nuevo, bot);
  fila(g, 'Te podría gustar', gus, ['gustos', 'las ' + gus.length]); fila(g, 'Recién llegadas', nue, ['nuevo', 'las ' + nue.length]); fila(g, 'Con rebaja para ti', reb, ['rebaja', 'las ' + reb.length], true);
}
// En la portada del launcher: qué se presta hoy, sin tener que entrar a mirar
function portada() {
  var b = $('b-hoy'), p = D && D.prestada, q = p && K.POR[p.id]; if (!b) return; b.hidden = !q || !window.Accesorios || !Accesorios.venta; if (b.hidden || b.dataset.id === q.id) return; b.dataset.id = q.id; b.textContent = ''; b.appendChild(Accesorios.foto(q, p.color || 0)); var t = document.createElement('span'), s = document.createElement('small'); s.textContent = 'Hoy se presta'; t.appendChild(s); t.appendChild(document.createTextNode(q.n)); b.appendChild(t); b.onclick = function () { $('b-personalizar').click(); };
}
window.Hoy = {
  hay: function () { return !!D; }, pintar: pintar,
  datos: function (d) {
    D = d || null; portada(); if (!D) return;
    (D.gente || []).concat(D.reto ? D.reto.entradas : []).forEach(function (e) {
      if (!e.png || pieles[e.nombre] && pieles[e.nombre].png === e.png) return; var p = pieles[e.nombre] = { png: e.png, fino: !!e.fino, c: null }, i = new Image();
      i.onload = function () { var c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').drawImage(i, 0, 0); p.c = c; clearTimeout(pieles.$); pieles.$ = setTimeout(function () { if (Accesorios.abierto()) Accesorios.pintar(); }, 60); }; i.src = 'data:image/png;base64,' + e.png;
    });
  },
  pedir: function (t) { pide('pedir', { texto: t }, function () { W().avisar({ titulo: 'Pedido anotado', texto: D && D.nota ? '«' + t + '» queda solo en esta PC mientras está en pruebas.' : '«' + t + '» entra a la lista de ideas.', icono: 'check', tono: 'success' }); }); }
};
})();
