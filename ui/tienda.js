/* Tienda: comprar, regalar y usar comodines sin salir de Personalizar.
   Comprar y Regalar solo salen con VENTA encendida en accesorios.js.
     Accesorios.saldo({ mios: [id], comodines: 0, regalos: [{ id, de, pieza ('*' = comodín), mensaje }], equipo: null | { nombres: [], mensual: false, dado: false } })
       es la única entrada de datos: manda el server, y aquí no se inventa ni se guarda nada.
     Tienda.servidor(f)  f(accion, datos) devuelve una promesa con el saldo nuevo; si falla, su mensaje se le muestra a la persona.
       'comprar' { piezas, conjunto, comodin (paga con uno), comodines (cuántos compra) } · 'regalar' { para, piezas, conjunto, comodin, mensaje } · 'equipo' { piezas, comodin, mensual } · 'abrir' { id } */
(function () {
'use strict';
var K = window.Vestidor, $ = function (i) { return document.getElementById(i); }, A = function () { return window.Accesorios; }, W = function () { return window.Launcher; };
var MINIMO = 10, TOPE = Math.max.apply(null, K.PRENDAS.filter(function (q) { return !q.premio; }).map(function (q) { return q.precio || 0; }));
var D = { mios: {}, comodines: 0, regalos: [], equipo: null }, servidor = null, MES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
function saldo(s) { s = s || {}; D.mios = {}; (s.mios || []).forEach(function (i) { D.mios[i] = 1; }); D.comodines = Math.max(0, s.comodines | 0); D.regalos = (s.regalos || []).filter(function (r) { return r.pieza === '*' || K.POR[r.pieza]; }); D.equipo = s.equipo || null; D.meta = s.meta || null; D.ofertas = s.ofertas || null; D.sugeridos = s.sugeridos || []; D.conozco = Array.isArray(s.mios); D.prestadas = {}; if (s.hoy) [s.hoy.prestada, s.hoy.quedada].forEach(function (x) { if (x) D.prestadas[x.id] = 1; }); rebajas(); meta(); llegada(); if (window.Conexion && Conexion.puesto) Conexion.puesto(); }
// Pide algo al server con el botón en espera; solo si responde bien se da por hecho
function pedir(b, accion, datos, listo) {
  var t = b && b.textContent; if (b) { b.disabled = true; b.textContent = 'Un momento'; }
  (servidor ? servidor(accion, datos) : Promise.reject(new Error('Todavía no está disponible.'))).then(function (s) { saldo(s); listo(); }, function (e) { if (e && e.codigo === 'navegador') { W().cerrar(); W().avisar({ titulo: 'Sigue en tu navegador', texto: 'Cuando el pago se confirme, aparecerá aquí.', icono: 'info' }); return; } if (b) { b.disabled = false; b.textContent = t; } W().avisar({ titulo: 'No se pudo', texto: e && e.message || 'Vuelve a intentar en un momento.', icono: 'info', tono: 'danger' }); });
}
function conCuenta(f) { if (window.Conexion) Conexion.conCuenta(f); else f(); }
function lote(sel) { return { piezas: sel.filter(function (c) { return c.q; }).map(function (c) { return c.id; }), conjunto: sel.filter(function (c) { return c.c; }).map(function (c) { return c.id; })[0] || null }; }
function junta(a, b) { for (var k in b) a[k] = b[k]; return a; }
function nuevo(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function soles(n) { return 'S/ ' + n; }
function dibujo(filas, q, k) { var n = filas[0].length, s = ''; filas.forEach(function (f, y) { f.split('').forEach(function (c, x) { if (q[c]) s += '<path fill="' + q[c] + '" d="M' + x + ' ' + y + 'h1v1h-1z"/>'; }); }); return '<svg viewBox="0 0 ' + n + ' ' + filas.length + '" width="' + n * k + '" height="' + filas.length * k + '" shape-rendering="crispEdges" aria-hidden="true">' + s + '</svg>'; }
var CAJA = ['.RR...RR..', 'R..R.R..R.', '.RRRRRRR..', 'AAAARRAAAA', 'ALLLRRLLLA', 'DDDDrrDDDD', '.BBBRRBBB.', '.BBBRRBBB.', '.BBBRRBBB.', '.BBBRRBBB.', '.DDDrrDDD.'], TINTA = { R: '#ffd34a', r: '#c98a1c', A: '#2f74e0', L: '#7db6ff', B: '#2560cc', D: '#173a94' };
var VALE = ['.OOOOOOOOOOOO.', 'OYLLLLLLLLLLYO', 'OYYYYYWWYYYYYO', '.OYYWWWWWWYYO.', '.OYYYWWWWYYYO.', 'OYYYYWWWWYYYYO', 'OYYYWWYYWWYYYO', 'OSSSSSSSSSSSSO', '.OOOOOOOOOOOO.'], ORO = { O: '#7a4a08', Y: '#f0b428', L: '#ffe48a', W: '#fffbe6', S: '#c07f14' };
function caja(k) { return dibujo(CAJA, TINTA, k); } function vale(k) { return dibujo(VALE, ORO, k); }

// ---------- Qué es tuyo y qué falta pagar ----------
function mio(q) { return !!(D.mios[q.id] || q.de && D.mios[q.de]); }
// Lo prestado de hoy se puede llevar puesto, pero no es tuyo: no impide salir y se puede donar por él
function puedo(q) { return mio(q) || !!(D.prestadas && (D.prestadas[q.id] || q.de && D.prestadas[q.de])); }
function cosa(q) { return { id: q.id, n: q.n, precio: q.precio || 0, q: q, piezas: [q] }; }
function puestas() { var l = A().puesto(), r = []; for (var s in l) { var q = K.POR[l[s][0]]; if (q && s !== 'skin' && !puedo(q) && !q.de) r.push(q); } return r; }
function seVende(q) { return !q.premio && q.precio > 0; }
// Las piezas «mano» no tienen precio: solo las puede regalar el dueño
function seRegala(q) { return seVende(q) || !!(q.mano && D.equipo && D.equipo.gratis); }
function faltan() { return puestas().length; }
// Al dueño (el único que recibe «equipo») lo suyo le sigue mostrando cuánto cuesta, tachado
function tachado(q) { var e = document.createElement('small'), s = document.createElement('s'); e.className = 't-mio'; s.textContent = soles(q.precio); e.appendChild(s); e.appendChild(document.createTextNode(' Tuyo')); return e; }
function etiqueta(q) { return mio(q) ? D.equipo && q.precio && !q.premio ? tachado(q) : 'Tuyo' : q.mano ? 'Solo de regalo' : q.premio ? 'Se gana' : q.antes ? rebajado(q) : q.precio ? soles(q.precio) : ''; }

// ---------- La fila de Comprar y el regalo, bajo la pieza elegida ----------
function pintar() {
  var p = $('a-compra'), e = A().elegida(), suyo = e && e.piezas.every(mio), otras = puestas().filter(seVende), total = otras.reduce(function (n, q) { return n + q.precio; }, 0), b, g; p.textContent = '';
  var suelto = !e && !otras.length, dueno = !!(D.equipo && D.equipo.gratis); p.hidden = suelto && !dueno; b = nuevo('button', 'ui-btn'); b.type = 'button'; b.dataset.k = 'comprar';
  if (e && suyo) { b.textContent = 'Ya es tuyo'; b.disabled = true; } else if (e && !e.piezas.some(seVende)) { b.textContent = e.piezas.some(function (q) { return q.mano; }) ? 'Solo de regalo' : 'Se gana jugando'; b.disabled = true; }
  else { b.textContent = e ? 'Donar ' + soles(e.precio) : 'Donar por lo puesto, ' + soles(total); b.onclick = function () { conCuenta(function () { comprar(e); }); }; }
  g = nuevo('button', 'ui-btn t-regalo'); g.type = 'button'; g.dataset.k = 'regalar'; g.innerHTML = caja(2); g.title = 'Regalar'; g.setAttribute('aria-label', e ? 'Regalar ' + e.n : 'Regalar'); g.disabled = !!(e && !e.piezas.some(seRegala)); g.onclick = function () { conCuenta(function () { regalar(e); }); };
  // El dueño puede regalar un comodín aunque no lleve nada puesto ni le quede ninguno
  if (suelto && dueno) { g.appendChild(nuevo('span', '', 'Regalar un comodín')); g.setAttribute('aria-label', 'Regalar un comodín'); g.classList.add('t-solo'); } else p.appendChild(b); p.appendChild(g);
  llegada();
}
// Las rebajas de cada jugador: mientras duran, «precio» es el rebajado y «antes» el de siempre
function rebajas() {
  K.PRENDAS.forEach(function (q) { if (q.antes) { q.precio = q.antes; delete q.antes; } });
  ['hoy', 'semana'].forEach(function (k) {
    ((D.ofertas && D.ofertas[k] || {}).piezas || []).forEach(function (o) { var q = K.POR[o.id], n = +o.precio; if (q && !q.premio && n > 0 && q.precio > n) { q.antes = q.antes || q.precio; q.precio = n; } });
  });
}
function listas(k) {
  if (k === 'gustos') return [['', D.sugeridos || []]];
  var o = D.ofertas || {}; return [['hoy', 'Ofertas de hoy'], ['semana', 'Ofertas de la semana']].map(function (x) { return [x[1], ((o[x[0]] || {}).piezas || []).map(function (p) { return p.id; })]; });
}
function rebajado(q) { var e = document.createElement('small'), s = document.createElement('s'); s.textContent = soles(q.antes); e.appendChild(s); e.appendChild(document.createTextNode(' ' + soles(q.precio))); return e; }
// Lo que va pagado del server. El server dice si se ve: llenándose, «pagado» (solo a quien donó hace poco) o nada
var LLAMA = ['...X....', '...XX...', '..XXX...', '.XXXXX..', '.XX.XX..', 'XX...XX.', 'XX...XX.', '.XXXXX..'];
function meta() {
  var b = $('a-meta'), m = D.meta || {}, total = +m.total, tope = +m.meta, pagado = m.estado === 'gracias', ve = pagado || m.estado === 'progreso' && tope > 0 && total >= 0;
  if (!b) return; b.hidden = !ve; if (!ve) return;
  var texto = pagado ? 'Server pagado' : 'S/ ' + Math.floor(total) + ' de ' + Math.ceil(tope);
  b.classList.toggle('pagado', pagado); b.innerHTML = '<i></i>' + dibujo(LLAMA, { X: 'currentColor' }, 2) + '<span></span>';
  b.querySelector('i').style.width = pagado ? '100%' : Math.min(100, total / tope * 100) + '%'; b.querySelector('span').textContent = texto;
  b.title = pagado ? 'El server ya está pagado. Gracias.' : 'Lo donado para mantener el server'; b.setAttribute('aria-label', pagado ? texto : 'Meta del server: ' + texto);
  b.onclick = function () { W().abrir(pagado ? 'Server pagado' : 'Meta del server', '<p>' + (pagado ? 'Entre todos ya se cubrió lo que cuesta. Gracias por donar.' : 'Van ' + texto + ' para mantener el server encendido.') + '</p>', '<button class="ui-btn ui-btn--primary" id="t-si">Entendido</button>'); $('t-si').onclick = W().cerrar; };
}
// Arriba, en el sitio que dejan el estado del server, la app y los ajustes: solo para quien tenga algo
function llegada() {
  var n = D.regalos.length, t = $('a-regalo'), c = $('a-comodin'), m = D.comodines; $('b-personalizar').classList.toggle('con-regalo', !!n);
  t.hidden = !n; t.innerHTML = caja(2); if (n > 1) t.appendChild(nuevo('b', '', String(n))); t.title = n === 1 ? 'Abrir tu regalo' : 'Abrir tus ' + n + ' regalos'; t.setAttribute('aria-label', t.title); t.onclick = abrirRegalo;
  c.hidden = !m; c.innerHTML = vale(2); c.appendChild(nuevo('span', '', String(m))); c.title = m === 1 ? 'Tienes 1 comodín' : 'Tienes ' + m + ' comodines'; c.setAttribute('aria-label', c.title); c.onclick = comodines;
}

// ---------- Piezas de las ventanas ----------
function fila(c, on, f, tipo, nombre) {
  var l = nuevo('label', 'ui-check t-fila' + (tipo === 'radio' ? ' ui-check--radio' : '')), i = nuevo('input'), k = nuevo('span', 'ui-check__box'), x = nuevo('span', 't-nombre', c.n); i.type = tipo || 'checkbox'; if (nombre) i.name = nombre; i.checked = on; k.innerHTML = '<svg class="ui-icon" viewBox="0 0 8 8" width="16" height="16"><path fill="currentColor" d="M6 1h2v2h-1v1h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-2h2v1h1v-1h1v-1h1v-1h1z"/></svg>'; i.onchange = function () { f(i.checked); };
  l.appendChild(i); l.appendChild(k); if (c.id === '*') { var v = nuevo('span', 't-mini'); v.innerHTML = vale(3); l.appendChild(v); } else { var m = A().mini(c); m.className = 't-mini'; l.appendChild(m); }
  if (c.t) x.appendChild(nuevo('small', '', c.t)); l.appendChild(x); l.appendChild(nuevo('b', '', c.p != null ? c.p : soles(c.precio))); return l;
}
function suma(l) { return l.reduce(function (n, c) { return n + c.precio; }, 0); }
function minimo(n) { return n && n < MINIMO ? 'La compra mínima es ' + soles(MINIMO) + '. Faltan ' + soles(MINIMO - n) + '.' : ''; }
function candidatas(e, mias) { // lo elegido primero; después lo demás que llevas puesto
  var r = e ? [e] : [], ids = e ? e.piezas.map(function (q) { return q.id; }) : [], l = A().puesto();
  for (var s in l) { var q = K.POR[l[s][0]]; if (q && s !== 'skin' && !q.de && (mias ? seRegala(q) : seVende(q)) && ids.indexOf(q.id) < 0 && (mias || !mio(q))) { var c = cosa(q); if (mias && q.antes) c.precio = q.antes; r.push(c); }  } return r;
}

// ---------- Comprar ----------
function comprar(e) {
  var l = candidatas(e), sel = e ? [e] : l.slice(), vales = false;
  W().abrir('Donar', '<div id="t-lista"></div><div id="t-pago"></div><p class="nota" id="t-nota"></p>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="t-si"></button>');
  l.forEach(function (c) { $('t-lista').appendChild(fila(c, sel.indexOf(c) >= 0, function (on) { if (on) sel.push(c); else sel.splice(sel.indexOf(c), 1); total(); })); });
  // Sin comodines no hay contador arriba, así que el primero se compra desde aquí
  var vende = { id: '*', n: 'Un comodín', t: 'Para usarlo después o regalarlo', precio: TOPE, piezas: [] };
  if (!D.comodines) $('t-lista').appendChild(fila(vende, false, function (on) { if (on) sel.push(vende); else sel.splice(sel.indexOf(vende), 1); total(); }));
  function total() {
    var n = suma(sel), una = sel.length === 1 && sel[0].q, p = $('t-pago'); p.textContent = ''; if (!una || !D.comodines) vales = false;
    if (una && D.comodines) p.appendChild(fila({ id: '*', n: 'Usar un comodín', t: 'Tienes ' + D.comodines + '. Cubre cualquier precio.', p: '' }, vales, function (on) { vales = on; total(); }));
    $('t-nota').textContent = vales ? '' : minimo(n) || 'Los colores vienen incluidos.'; $('t-si').textContent = vales ? 'Usar 1 comodín' : n ? 'Donar ' + soles(n) : 'Elige una pieza'; $('t-si').disabled = !vales && n < MINIMO;
  }
  $('t-si').onclick = function () { pedir(this, 'comprar', junta(lote(sel), { comodin: vales, comodines: sel.indexOf(vende) >= 0 ? 1 : 0 }), function () { W().cerrar(); A().pintar(); W().gesto(12); W().avisar({ titulo: sel.length > 1 ? 'Ya son tuyos' : sel[0].n + ' ya es tuyo', texto: 'Se queda contigo en todas las temporadas.', icono: 'check', tono: 'success' }); }); }; total();
}

// ---------- Regalar ----------
function gente() { var yo = W().yo(); return (W().estado.server ? W().estado.server.nombres || [] : []).filter(function (n) { return n !== yo; }); }
function regalar(e) {
  if (e && e.q && e.q.antes) e = { id: e.id, n: e.n, precio: e.q.antes, q: e.q, piezas: e.piezas };
  var gratis = !!(D.equipo && D.equipo.gratis), otros = [], busca = '', l = candidatas(e, true), sel = e ? [e] : [], para = '', com = !e, mensual = !!(D.equipo && D.equipo.mensual), hoy = new Date().getMonth(), sig = 'El próximo sale el 1 de ' + MES[(hoy + 1) % 12] + '.', comodin = { id: '*', n: 'Un comodín', precio: TOPE, piezas: [] };
  W().abrir('Regalar', '<div id="t-lista"></div><h3>¿Para quién?</h3><div id="t-gente"></div><div id="t-quien"><input class="ui-field__input" id="t-para" maxlength="16" placeholder="Busca a un amigo" aria-label="Busca a quién regalar" autocomplete="off" spellcheck="false"></div><div id="t-extra"></div><p class="nota" id="t-nota"></p>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="t-si"></button>');
  function lista() {
    var d = $('t-lista'), mods = para === '@'; d.textContent = ''; if (e) e.p = mods || gratis ? 'Gratis' : null;
    (e ? [e] : []).forEach(function (c) { d.appendChild(fila(c, !com, function () { com = false; if (sel.indexOf(c) < 0) sel.unshift(c); lista(); }, 'radio', 't-que')); });
    comodin.t = para && !mods ? para + ' elige la pieza que quiera' : mods ? 'Cada quien elige la pieza que quiera' : 'Quien lo recibe elige la pieza'; comodin.p = mods || gratis ? 'Gratis' : D.comodines ? 'Tienes ' + D.comodines : null;
    d.appendChild(fila(comodin, com, function () { com = true; lista(); }, 'radio', 't-que'));
    if (!com && !mods && !gratis && sel[0] && sel[0].precio < MINIMO) l.slice(1).forEach(function (c) { d.appendChild(fila(c, sel.indexOf(c) >= 0, function (on) { if (on) sel.push(c); else sel.splice(sel.indexOf(c), 1); total(); })); }); else if (!com) sel = [e]; extra(); total();
  }
  function caras() {
    var g = $('t-gente'); g.textContent = '';
    if (D.equipo) { var m = nuevo('button', 't-cara t-mods'); m.type = 'button'; m.innerHTML = '<svg viewBox="0 0 8 8" width="40" height="40" shape-rendering="crispEdges" aria-hidden="true"><path fill="#4df0ff" d="M1 0h6v1h1v3h-1v2h-1v1h-1v1h-2v-1h-1v-1h-1v-2h-1v-3h1z"/><path fill="#0b37b4" d="M3 2h2v1h1v1h-1v1h-2v-1h-1v-1h1z"/></svg>'; m.appendChild(nuevo('span', '', 'Equipo')); m.setAttribute('aria-pressed', para === '@'); m.onclick = function () { para = '@'; com = true; $('t-para').value = ''; caras(); lista(); }; g.appendChild(m); }
    nombres().forEach(function (n) { var b = nuevo('button', 't-cara'); b.type = 'button'; b.appendChild(W().cara(n)); b.appendChild(nuevo('span', '', n)); b.setAttribute('aria-pressed', para === n); b.onclick = function () { para = n; busca = ''; $('t-para').value = ''; caras(); lista(); }; g.appendChild(b); });
  }
  // Sin escribir nada: tus amigos y quienes están jugando. Al escribir, cualquiera que coincida
  function nombres() {
    var yo = W().yo(), r = [], ya = {}, q = busca.toLowerCase();
    function mete(n) { var k = String(n).toLowerCase(); if (n && n !== yo && !ya[k] && k.indexOf(q) >= 0) { ya[k] = 1; r.push(n); } }
    otros.forEach(function (x) { if (x.amigo) mete(x.nombre); }); gente().forEach(mete);
    if (q) otros.forEach(function (x) { mete(x.nombre); });
    if (para && para !== '@' && !ya[para.toLowerCase()] && !q) r.unshift(para);
    return r;
  }
  function extra() {
    var x = $('t-extra'), v = $('t-msj') ? $('t-msj').value : x.dataset.msj || ''; x.dataset.msj = v; x.textContent = ''; $('t-quien').hidden = para === '@';
    if (para === '@') { x.appendChild(nuevo('p', '', D.equipo.nombres.join(', ') + '. Solo tú ves esta opción.')); if (com) W().interruptor(x, 'Repetir cada mes', mensual, function (s) { mensual = s; total(); }, 'Uno por persona, el día 1'); return; }
    var i = nuevo('input', 'ui-field__input'); i.id = 't-msj'; i.maxLength = 80; i.placeholder = 'Mensaje (opcional)'; i.setAttribute('aria-label', 'Mensaje'); i.autocomplete = 'off'; i.value = v; x.appendChild(i);
  }
  function total() {
    var b = $('t-si'), n = com ? TOPE : suma(sel), nota = '';
    if (para === '@') { b.disabled = !D.equipo.nombres.length; b.textContent = D.equipo.dado ? 'Guardar' : 'Regalar gratis a ' + D.equipo.nombres.length; nota = D.equipo.dado ? 'El regalo de ' + MES[hoy] + ' ya está entregado.' : ''; }
    else if (gratis) { b.disabled = !para || !com && !sel.length; b.textContent = !para ? 'Elige a quién' : 'Regalar gratis'; }
    else { var vale1 = com && D.comodines; nota = vale1 ? '' : minimo(n); if (nota && !com) nota += ' Suma otra pieza que lleves puesta o regala un comodín.'; b.disabled = !para || !!nota; b.textContent = !para ? 'Elige a quién' : vale1 ? 'Regalar mi comodín' : 'Regalar por ' + soles(n); }
    $('t-nota').textContent = nota;
  }
  $('t-para').oninput = function () {
    busca = this.value.trim(); var v = busca.toLowerCase(), igual = otros.filter(function (x) { return String(x.nombre).toLowerCase() === v; })[0];
    para = igual ? igual.nombre : /^\w{3,16}$/.test(busca) ? busca : ''; caras(); lista();
  };
  if (window.Conexion) Conexion.amigos().then(function (r) { otros = r; if ($('t-gente')) caras(); }, function () {});
  $('t-si').onclick = function () {
    var mods = para === '@', q = com ? 'un comodín' : sel.map(function (c) { return c.n; }).join(', ');
    var ya = mods && D.equipo.dado, d = junta(lote(com ? [] : sel), { comodin: com }); if (mods) d.mensual = mensual; else { d.para = para; d.mensaje = $('t-msj').value.trim(); if (gratis) { d.gratis = true; } }
    pedir(this, mods ? 'equipo' : 'regalar', d, function () {
      W().cerrar(); A().pintar(); if (!ya) W().gesto(18);
      W().avisar(ya ? { titulo: mensual ? 'Se repite cada mes' : 'Ya no se repite', texto: mensual ? sig : 'Puedes regalar a mano cuando quieras.', icono: 'check', tono: 'success' } : { titulo: mods ? 'Regalo enviado al equipo' : 'Regalo enviado a ' + para, texto: mods && mensual ? 'Recibieron ' + q + '. ' + sig : (mods ? 'Recibieron ' : 'Recibe ') + q + '.', icono: 'check', tono: 'success' });
    });
  }; caras(); lista();
}

// ---------- Recibir ----------
function abrirRegalo() { var r = D.regalos[0], q, rep; if (!r) return; q = r.pieza !== '*' && K.POR[r.pieza]; rep = q && mio(q); pedir(null, 'abrir', { id: r.id }, function () { muestraRegalo(r, q, rep); }); }
function muestraRegalo(r, q, rep) {
  var w;
  w = W().abrir('Regalo de ' + r.de, '<div class="t-abierto"><div id="t-foto"></div><h3></h3><p id="t-dice"></p></div>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="t-si"></button><button class="ui-btn" id="t-no">Guardarlo</button>');
  if (q && !rep) $('t-foto').appendChild(A().mini(cosa(q))); else $('t-foto').innerHTML = vale(10); w.querySelector('h3').textContent = q && !rep ? q.n : 'Un comodín';
  $('t-dice').textContent = rep ? 'Ya tenías ' + q.n + ', así que recibes un comodín.' : q ? (r.mensaje ? '«' + r.mensaje + '»' : '') : 'Vale por un solo artículo, el que quieras. No sirve para conjuntos.';
  $('t-si').textContent = q && !rep ? 'Ponérmelo' : 'Elegir una pieza'; $('t-si').onclick = function () { W().cerrar(); if (q && !rep) A().probar(q.id); else A().pintar(); }; $('t-no').onclick = function () { W().cerrar(); A().pintar(); }; A().pintar(); W().gesto(18);
}
function comodines() {
  W().abrir(D.comodines === 1 ? 'Tienes 1 comodín' : 'Tienes ' + D.comodines + ' comodines', '<div class="t-abierto"><div id="t-foto">' + vale(10) + '</div><p>Vale por un solo artículo, el que quieras. No sirve para conjuntos. Pruébate algo, pulsa Donar y úsalo ahí.</p></div>', '<button class="ui-btn ui-btn--primary" id="t-si">Elegir una pieza</button><button class="ui-btn" id="t-no">Regalar uno</button><button class="ui-btn" id="t-otro">Donar por otro, ' + soles(TOPE) + '</button>');
  $('t-otro').onclick = function () { pedir(this, 'comprar', { piezas: [], conjunto: null, comodin: false, comodines: 1 }, function () { W().cerrar(); W().avisar({ titulo: 'Tienes ' + D.comodines + ' comodines', texto: 'No caducan.', icono: 'check', tono: 'success' }); }); };
  $('t-si').onclick = W().cerrar; $('t-no').onclick = function () { regalar(null); };
}
// Salir con piezas que no son tuyas
function alSalir(salir) {
  var v = puestas().filter(seVende); W().abrir('No todo es tuyo', '<p></p>', (v.length ? '<button class="ui-btn ui-btn--primary" id="t-si">Donar</button>' : '') + '<button class="ui-btn" id="t-no">Quitarlas y salir</button>');
  $('velo').querySelector('p').textContent = 'Te estás probando: ' + puestas().map(function (q) { return q.n; }).join(', ') + '.'; if (v.length) $('t-si').onclick = function () { conCuenta(function () { comprar(null); }); }; $('t-no').onclick = function () { W().cerrar(); A().quitarAjenas(mio); salir(); };
}
window.Tienda = { listas: listas, prestada: function (id) { return !!(D.prestadas && D.prestadas[id]) && !D.mios[id]; }, sobra: function (q) { return !!D.conozco && !puedo(q); }, pide: function (a, d) { return (servidor ? servidor(a, d) : Promise.reject(new Error('Todavía no está disponible.'))).then(function (s) { A().saldo(s); return s; }); }, tiene: function (id) { var q = K.POR[id]; return !!q && mio(q); }, saldo: saldo, comodines: function () { return D.comodines; }, precios: function (t) { MINIMO = +t.minimo || MINIMO; TOPE = +(t.comodin || {}).precio || TOPE; }, servidor: function (f) { servidor = f; }, pintar: pintar, llegada: llegada, etiqueta: etiqueta, faltan: faltan, alSalir: alSalir };
})();
