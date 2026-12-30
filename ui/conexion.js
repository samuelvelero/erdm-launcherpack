/* Conexión: une la Tienda con la web del Rincón a través de la app de Windows (app/Cosmeticos.cs), que guarda la llave.
     UI -> app : {cmd:'cos', clave: acción, n, datos}    app -> UI : {cos: {n, ok, datos | codigo, texto, vinculado} | {evento:'vinculado'|'vencido'|'error', nombre, vinculado}}
   Precios, comodines y si la venta está abierta los dice siempre el server. Con un .exe anterior o sin respuesta, la tienda queda cerrada. */
(function () {
'use strict';
var W = function () { return window.Launcher; }, A = function () { return window.Accesorios; }, $ = function (i) { return document.getElementById(i); };
var serie = 0, espera = {}, vinculado = false, abierta = false, alVincular = null, intento = null, equipo = null, mio = 0, lista = false;
function error(c, t) { var e = new Error(t); e.codigo = c; return e; }
function pedir(que, datos) { return new Promise(function (si, no) { var n = ++serie; espera[n] = [si, no]; W().enviar({ cmd: 'cos', clave: que, n: n, datos: datos || null }); }); }
function hay() { return !!(A() && W().estado.ajustes.tienda); }
function recibir(m) {
  if ('vinculado' in m) vinculado = !!m.vinculado;
  if (m.evento) return evento(m);
  var e = espera[m.n]; if (!e) return; delete espera[m.n]; if (m.ok) e[0](m.datos || {}); else e[1](error(m.codigo, m.texto));
}
// Lo último que dice el server. Si algo falla queda como estaba: nunca se abre la venta por un error
// Lo tuyo que llevas puesto se guarda en la web para que el server lo muestre. Solo se manda cuando cambia
var relojPuesto = null, saldoBien = false;
function puesto() { clearTimeout(relojPuesto); relojPuesto = setTimeout(mandarPuesto, 1200); }
function mandarPuesto() {
  if (!vinculado || !saldoBien || !A().venta) return; var l = A().puesto(), look = {}, antes = null;
  for (var s in l) if (s !== 'skin' && window.Tienda.tiene(l[s][0])) look[s] = { id: l[s][0], color: l[s][1] | 0 };
  var k = JSON.stringify(look); try { antes = localStorage.getItem('puesto-server'); } catch (e) {}
  if (k === antes || antes === null && k === '{}') return;
  pedir('puesto', { look: look }).then(function () { try { localStorage.setItem('puesto-server', k); } catch (e) {} },
    function (e) { if (!/^(sinred|vincular|http404|not_found|closed)$/.test(e.codigo)) W().avisar({ titulo: 'Los cosméticos no llegaron al server', texto: e.message, icono: 'info', tono: 'danger' }); });
}
function refrescar() {
  if (!hay()) return Promise.resolve(); var yo = ++mio;
  return pedir('tienda').then(function (t) { return vinculado ? pedir('yo').then(function (s) { return [t, s]; }, function () { return [t, null]; }) : [t, null]; }).then(function (r) {
    if (yo !== mio) return; var t = r[0], s = r[1]; abierta = !!(t.venta || s && s.venta) && !!t.precios; equipo = s && s.equipo || null;
    if (vinculado) mandarSkin(false); lista = true;
    saldoBien = !!s; A().vender(abierta, t); A().saldo(abierta && s || {}); puesto(); return s;
  }, function () {});
}
// ---------- Tu skin en el server ----------
// La app web la guarda con tu Discord y el plugin del server se la pone a quien tiene ese Discord. Queda en espera si algo falla: se manda otra vez al abrir el launcher
var skinPide = null;
function pendiente(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('piel-server')); if (v) localStorage.setItem('piel-server', JSON.stringify(v)); else localStorage.removeItem('piel-server'); } catch (e) {} return null; }
function skin(d) { if (!W().estado.ajustes.tienda) return; pendiente(d); mandarSkin(true); }
function mandarSkin(avisa) {
  var d = pendiente(); if (!d || !vinculado) return Promise.resolve(false); if (skinPide) return skinPide.then(function () { return mandarSkin(avisa); });
  var p = skinPide = pedir('skin', d).then(function () { var q = pendiente(); if (q && q.png === d.png && q.fino === d.fino && q.jugador === d.jugador) pendiente(null); if (avisa) W().avisar({ titulo: 'Skin enviada al server', texto: 'La llevarás puesta al entrar.', icono: 'check', tono: 'success' }); return true; },
    function (e) { if (/^(wrong_player|bad_player|bad_skin)$/.test(e.codigo)) pendiente(null); if (avisa && !/^(sinred|vincular|http404|not_found)$/.test(e.codigo)) W().avisar({ titulo: 'La skin no llegó al server', texto: e.message, icono: 'info', tono: 'danger' }); return false; });
  p.then(function () { skinPide = null; }); return p;
}
function clave() { var b = new Uint8Array(16); crypto.getRandomValues(b); return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
// Si se corta la red no se sabe si llegó: repetir lo mismo usa la misma clave, y el server no lo cobra dos veces
function unaVez(que, d) {
  var k = que + JSON.stringify(d); if (!intento || intento.k !== k) intento = { k: k, clave: clave() }; var x = {}; for (var i in d) x[i] = d[i]; x.clave = intento.clave;
  return pedir(que, x).then(function (r) { intento = null; return r; }, function (e) { if (e.codigo !== 'sinred' && !/^http5/.test(e.codigo)) intento = null; throw e; });
}
// Lo que cuesta dinero se paga en la web: se abre el navegador y aquí se espera a que el server lo dé
var vigia = null;
function tengo(s) { return JSON.stringify([(s.mios || []).slice().sort(), s.comodines | 0]); }
function esperarPago() {
  pedir('yo').then(function (s0) {
    var antes = tengo(s0), tope = Date.now() + 10 * 60000; clearInterval(vigia);
    vigia = setInterval(function () {
      if (Date.now() > tope) return clearInterval(vigia);
      pedir('yo').then(function (s) { if (tengo(s) === antes) return; clearInterval(vigia); equipo = s.equipo || null; A().saldo(s); A().pintar(); puesto(); W().avisar({ titulo: 'Pago confirmado', texto: 'Ya está en tu cuenta.', icono: 'check', tono: 'success' }); }, function () {});
    }, 5000);
  }, function () {});
}
function pagar(q) { return pedir('pagar', q).then(function () { esperarPago(); throw error('navegador', 'Sigue en tu navegador.'); }); }
function destinatario(nombre) {
  return pedir('destinatarios').then(function (r) {
    var p = (r.destinatarios || []).filter(function (x) { return String(x.nombre).toLowerCase() === String(nombre).toLowerCase(); })[0]; if (!p) throw error('quien', 'No encontramos a ' + nombre + '. Tiene que haber entrado a la app del Rincón con su Discord.');
    return String(p.id);
  });
}
function compra(d) { var q = { piezas: d.piezas || [] }; if (d.conjunto) q.conjunto = d.conjunto; return q; }
function hacer(accion, d) {
  if (accion === 'abrir') return pedir('abrir', { id: d.id });
  if (accion === 'comprar') {
    if (d.comodin) return unaVez('comprar', { piezas: d.piezas, comodin: true });
    var x = compra(d); if (d.comodines) x.comodin = true; return pagar(x);
  }
  if (accion === 'equipo') { if (equipo && equipo.dado && !d.mensual) return pedir('equipo-apagar'); var q = { mensual: !!d.mensual }; if (d.comodin) q.comodin = true; else if (d.conjunto) q.conjunto = d.conjunto; else q.piezas = d.piezas; return pedir('equipo', q); }
  if (accion === 'regalar') return destinatario(d.para).then(function (id) {
    if (d.comodin && A().comodines()) { var q = { para: id, piezas: [], comodin: true }; if (d.mensaje) q.mensaje = d.mensaje; return unaVez('regalar', q); }
    var x = d.comodin ? { piezas: [], comodin: true } : compra(d); x.para = id; return pagar(x);
  });
  return Promise.reject(error('datos', 'Eso no se puede hacer desde aquí.'));
}
function servidor(accion, d) {
  return hacer(accion, d || {}).then(function () { return pedir('yo'); }).then(function (s) { equipo = s.equipo || null; return s; });
}

// ---------- Entrar al Rincón ----------
// Con la web lista, sin Discord no se pasa de aquí. El nombre lo dice la web; solo se pide a quien no tiene
var entrando = false, conPuerta = false;
function cuentaDelRincon(n, elegir) { W().enviar({ cmd: 'cuenta', clave: elegir ? 'rincon-elegir' : 'rincon', valor: n }); }
// «Agregar cuenta» con la web lista: nada de escribir el nombre a mano, lo dice tu Discord
function agregar(aMano) {
  pedir('identidad').then(function (r) {
    conPuerta = r.disponible; if (!r.disponible) return aMano();
    if (!vinculado) return puerta();
    var y = r.yo || {}; if (!y.nombre) return pedirNombre(y.estado);
    W().abrir('Tu cuenta del Rincón', '<p id="r-dice"></p>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="r-si">Usar esta cuenta</button><button class="ui-btn" id="r-otro">Entrar con otro Discord</button>');
    $('r-dice').textContent = 'Tu Discord ya está vinculado. Entras como «' + y.nombre + '».';
    $('r-si').onclick = function () { W().cerrar(); cuentaDelRincon(y.nombre, true); }; $('r-otro').onclick = desvincular;
  }, function (e) { if (e.codigo === 'vincular') { conPuerta = true; puerta(); } else aMano(); });
}
function entrar() {
  if (entrando || !hay()) return; entrando = true;
  pedir('identidad').then(function (r) {
    entrando = false; conPuerta = r.disponible; if (!r.disponible) return;
    // Primero termina lo que ya esté preguntando (la versión, la primera vez)
    if ($('velo').dataset.fija && !$('velo').hidden && !$('c-codigo') && !$('n-nombre')) return void setTimeout(entrar, 800);
    if (!vinculado) return puerta();
    var y = r.yo || {};
    if (y.nombre) { cuentaDelRincon(y.nombre); if (y.estado === 'revisar') W().avisar({ titulo: 'Tu nombre espera aprobación', texto: 'Un moderador revisará «' + y.nombre + '» porque ya hubo un jugador así.', icono: 'info' }); }
    else pedirNombre(y.estado);
  }, function (e) { entrando = false; if (e.codigo === 'vincular') { conPuerta = true; puerta(); } }); // sin internet se juega como siempre
}
function puerta() {
  W().abrir('Entra con Discord', '<p>Para jugar en el Rincón, este launcher necesita saber quién eres. Solo se hace una vez.</p><p id="c-dice"></p><div id="c-codigo" aria-live="polite" hidden></div>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="c-si">Entrar con Discord</button>', false, true);
  botonVincular();
}
function pedirNombre(estado) {
  var antes = W().yo();
  W().abrir('Tu nombre en el Rincón', '<p id="n-dice"></p><label class="ui-field"><input class="ui-field__input" id="n-nombre" maxlength="16" autocomplete="off" spellcheck="false" aria-label="Nombre de jugador"></label>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="n-si">Usar este nombre</button>', false, true);
  $('n-dice').textContent = /^(ocupado|otro|rechazado)$/.test(estado) ? 'El nombre anterior no se pudo usar. Elige otro.' : 'Si ya jugaste en el Rincón, escribe tu nombre igual que antes, con sus mayúsculas: de eso depende tu inventario.';
  $('n-nombre').value = antes;
  $('n-si').onclick = function () {
    var b = this, n = $('n-nombre').value.trim(); if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { $('n-dice').textContent = 'Usa entre 3 y 16 letras, números o _.'; return; }
    b.disabled = true;
    pedir('nombre', { nombre: n }).then(function (y) {
      W().cerrar(); cuentaDelRincon(y.nombre || n, true);
      W().avisar(y.estado === 'revisar' ? { titulo: 'Tu nombre espera aprobación', texto: 'Un moderador tiene que revisarlo.', icono: 'info' } : { titulo: 'Listo', texto: 'Entrarás como ' + (y.nombre || n) + '.', icono: 'check', tono: 'success' });
    }, function (e) { if (!$('n-si')) return; b.disabled = false; if (e.codigo === 'linked') { W().cerrar(); entrar(); } else $('n-dice').textContent = e.message; });
  };
}
function botonVincular() {
  $('c-si').onclick = function () {
    var b = this; b.disabled = true; b.textContent = 'Un momento';
    pedir('vincular').then(function (r) { if (!$('c-codigo')) return; $('c-codigo').hidden = false; $('c-codigo').textContent = r.codigo; $('c-dice').textContent = 'Confirma este código en tu navegador. Si no es el mismo, no lo aceptes.'; b.disabled = false; b.textContent = 'Abrir otra vez'; },
      function (e) { if (!$('c-si')) return; b.disabled = false; b.textContent = 'Reintentar'; $('c-dice').textContent = e.message; });
  };
}

// ---------- Vincular con Discord ----------
function vincular(f) {
  alVincular = f || null;
  W().abrir('Vincula tu Discord', '<p>Tu skin llegará sola al server, sin escribir comandos, y lo que es tuyo te seguirá a cualquier PC. Solo se hace una vez.</p><p id="c-dice"></p><div id="c-codigo" aria-live="polite" hidden></div>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="c-si">Abrir el navegador</button><button class="ui-btn" id="c-no">Ahora no</button>');
  $('c-dice').textContent = 'Se abre una página del Rincón: entra con tu Discord y confirma el código.'; $('c-no').onclick = function () { alVincular = null; pedir('cancelar'); W().cerrar(); };
  botonVincular();
}
function evento(m) {
  var v = $('c-codigo'), f = alVincular;
  if (m.evento === 'vinculado') {
    alVincular = null; if (v) W().cerrar(); W().avisar({ titulo: 'Discord vinculado', texto: m.nombre ? 'Hola, ' + m.nombre + '.' : 'Ya puedes seguir.', icono: 'check', tono: 'success' }); W().pintarAjustes();
    mandarSkin(true); refrescar().then(function () { if (v && f && abierta) f(); }); entrar();
  } else if (v) { v.hidden = true; $('c-dice').textContent = m.evento === 'vencido' ? 'El código venció. Pide otro.' : 'No se pudo vincular. Prueba otra vez.'; $('c-si').textContent = 'Pedir otro código'; $('c-si').disabled = false; }
}
function desvincular() {
  W().abrir('Desvincular tu Discord', '<p>Tus comodines y lo que tienes no se pierden. Vuelven cuando te vincules otra vez.</p>', '<button class="ui-btn ui-btn--danger" id="si">Desvincular</button><button class="ui-btn" id="no">Mejor no</button>');
  $('no').onclick = W().cerrar; $('si').onclick = function () { var b = this; b.disabled = true; pedir('desvincular').then(function () { W().cerrar(); refrescar(); entrar(); W().avisar({ titulo: 'Discord desvinculado', texto: 'Este launcher ya no usa tus comodines.', icono: 'check', tono: 'success' }); }, function (e) { b.disabled = false; W().avisar({ titulo: 'No se pudo', texto: e.message, icono: 'info', tono: 'danger' }); }); };
}
window.Conexion = { puesto: puesto, entrar: entrar, agregar: agregar, falta: function () { return conPuerta && !vinculado; },
  recibir: recibir, refrescar: refrescar, desvincular: desvincular, vincular: vincular,
  skin: skin, vinculado: function () { return vinculado; },
  // Para la skin hace falta que la web ya tenga esa parte
  puede: function () { return hay() && lista; },
  // Antes de comprar o regalar hace falta saber quién eres
  conCuenta: function (f) { if (vinculado || !hay()) f(); else vincular(f); },
  // En Ajustes: siempre si ya está vinculado; si no, cuando la web ya responda
  ajuste: function () { return !hay() ? null : vinculado ? ['Desvincular tu Discord', desvincular] : lista ? ['Vincular tu Discord', function () { vincular(); }] : null; }
};
if (window.Tienda) Tienda.servidor(servidor);
})();
