/* Interfaz del launcher. Habla con la app de Windows por mensajes:
     UI  -> app : {cmd:'listo'|'jugar'|'reintentar'|'version'|'ajuste'|'accion'|'ventana'|'cuenta'|'ajustes'|'juego'|'skin', ...}
     app -> UI  : {estado?, progreso?, archivo?, hechos?, total?, mb?, error?, minecraft?, fecha?, version?, ajustes?, server?, novedades?, cuentas?, juego?, recursos?, shaders?, mods?, entrar?, skinBuscada?, pieles?,
                    queda?, lento?, caida?, cuentaNueva?, cuentaError?, copiado?, resumen?, recargar?}
   Sin app (en un navegador) corre una demostración con datos de ejemplo. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }, svg = ERDMUI.svg;
var host = window.chrome && window.chrome.webview;
function enviar(m) { if (host) host.postMessage(m); else Demo.recibir(m); }
var S = { estado: 'comprobando', progreso: 0, version: 'esencial', ajustes: { memoria: 4, memoriaMax: 16, memoriaIdeal: 4, cerrar: false, companera: host ? '' : 'El Rincón', app: '2.7.0' }, server: null, novedades: [], cuentas: [], juego: null, mods: null };
var PACKS = {
  'esencial': { nombre: 'Esencial', texto: 'Ligera y fluida. Para laptops o si juegas mucho rato.' },
  'graficos-sofisticados': { nombre: 'Gráficos sofisticados', texto: 'Sombras, animaciones y sonido ambiente. Pide tarjeta de video.' }
};
var ESTADOS = {
  comprobando: { t: 'Buscando novedades', b: 'Un momento', off: 1 },
  actualizando: { t: 'Construyendo la actualización', b: 'Actualizando', off: 1, barra: 1, x: ['Cancelar', { cmd: 'accion', valor: 'cancelar' }] },
  listo: { t: 'Todo al día', b: 'Jugar', i: 'play' },
  abriendo: { t: 'Abriendo Minecraft', d: 'La primera vez tarda unos minutos.', b: 'Abriendo', off: 1 },
  jugando: { t: 'Estás en el Rincón', d: 'Esta ventana descansa mientras juegas.', b: 'Jugando', off: 1 },
  sinred: { t: 'Sin conexión', d: 'Puedes abrir el juego con lo que ya tienes. Sigo probando.', b: 'Jugar', i: 'play', x: ['Reintentar', { cmd: 'reintentar', valor: 'suave' }] },
  pausada: { t: 'Actualización en pausa', d: 'Lo que ya bajó se conserva.', b: 'Continuar' },
  error: { t: 'La actualización no terminó', b: 'Reintentar', x: ['Pedir ayuda', { cmd: 'accion', valor: 'resumen' }] }
};
function falta(s) { return s < 50 ? 'queda menos de 1 min' : s < 3600 ? 'quedan cerca de ' + Math.max(1, Math.round(s / 60)) + ' min' : 'queda más de 1 hora'; }
// La isla en 3D. En un equipo sin WebGL queda la de antes, plana y sin personaje
var Mundo = window.Escena && Escena($('isla'), $('nombres')), en3d = !!Mundo;
if (!en3d) { Isla.iniciar($('isla'), $('nombres')); Mundo = Isla; }
if (window.Accesorios) { if (en3d) Accesorios.mundo(Mundo); else window.Accesorios = null; }
function pintar() {
  var e = ESTADOS[S.estado] || ESTADOS.comprobando, b = $('b-jugar'), d = e.d || '';
  $('titulo').textContent = e.t;
  if (S.estado === 'listo') d = 'Minecraft ' + (S.minecraft || '') + (!S.fecha ? '' : /^[\d.]+$/.test(S.fecha) ? ', pack ' + S.fecha : ', pack del ' + S.fecha);
  if (S.estado === 'actualizando') d = S.total ? S.hechos + ' de ' + S.total + ' archivos' + (S.queda > 0 ? ', ' + falta(S.queda) : '') : (S.archivo || 'Preparando');
  if (S.estado === 'error') d = S.error || 'Revisa tu internet y vuelve a intentar.';
  if (S.estado === 'sinred' && S.error) d = S.error;
  var x = e.x; if (S.estado === 'abriendo' && S.lento) { d = 'Está tardando. Quizá Prism baja Minecraft o te pide algo.'; x = ['Ver Prism', { cmd: 'accion', valor: 'prism' }]; }
  $('b-extra').hidden = !x; if (x) { $('b-extra').textContent = x[0]; $('b-extra').onclick = function () { enviar(x[1]); }; }
  $('detalle').textContent = d; $('detalle').className = S.estado === 'error' || S.estado === 'sinred' || S.lento ? 'largo' : '';
  $('barra').hidden = !e.barra; $('detalle').hidden = !d;
  var v = Math.round(S.progreso * 100); $('barra').firstElementChild.style.setProperty('--v', S.progreso); $('barra').setAttribute('aria-valuenow', v);
  b.innerHTML = e.i ? svg(e.i, 32) : ''; b.appendChild(document.createTextNode(e.b)); b.disabled = !!e.off;
  Mundo.progreso(S.estado === 'actualizando' ? S.progreso : S.estado === 'error' ? Math.min(S.progreso, .9) : 1);
  Mundo.dormir(S.estado === 'jugando' && !V); // con el juego abierto la isla descansa, menos en Personalizar
  $('b-version').textContent = S.version === 'esencial' ? 'Versión Esencial' : PACKS[S.version].nombre;
  $('b-version').disabled = S.estado === 'actualizando' || S.estado === 'abriendo' || S.estado === 'jugando';
  var ap = $('b-companera'), an = S.ajustes.companera; ap.hidden = !an; // un .exe de antes no la manda: no hay botón
  if (an) { ap.title = an; ap.setAttribute('aria-label', an); }
}
function novedades() {
  var n = S.novedades[0], b = $('noticia'); b.hidden = !n; if (!n) return;
  b.children[1].textContent = n.titulo; b.children[2].textContent = n.texto || '';
}
function verNovedades() {
  abrir('Novedades', '<div id="lista" tabindex="0"></div>', '', true); var l = $('lista');
  S.novedades.forEach(function (n) {
    var a = document.createElement('article');
    [['h3', n.titulo], ['p', n.texto], ['time', n.fecha]].forEach(function (p) { if (!p[1]) return; var e = document.createElement(p[0]); e.textContent = p[1]; a.appendChild(e); });
    l.appendChild(a);
  });
}
function recibir(m) {
  var antesE = S.estado, antesS = JSON.stringify(S.server), antesN = S.novedades;
  if (m.estado) { S.lento = false; if (m.estado !== antesE) { S.queda = -1; if (m.estado !== 'error') S.error = null; } }
  Object.assign(S, m);
  if (m.pedirVersion) elegirVersion(true);
  if (m.cuentas) { S.cuentas.forEach(conSuSkin); perfil(); personaje(); if (V && (!activa() || activa().id !== V.id)) salir(); if (abierta === 'perfiles') perfiles(!!$('velo').firstElementChild.dataset.jugar); }
  if (abierta === 'ajustes' && ('juego' in m || m.mods || (m.estado && m.estado !== antesE))) hoja();
  if (m.pedirCuenta) perfiles(true);
  if (m.puerta && window.Conexion) Conexion.puerta(m.puerta);
  if (m.pieles && en3d) Mundo.pieles(m.pieles);
  if (m.skinBuscada && V) { if (m.skinBuscada.error) decir(m.skinBuscada.error); else poner('data:image/png;base64,' + m.skinBuscada.png, m.skinBuscada.fino, 'propia', V.busca); }
  if (S.novedades !== antesN) novedades();
  if (m.server && JSON.stringify(S.server) !== antesS) Mundo.jugadores(S.server.nombres || []);
  if (m.aviso) avisar(m.aviso);
  if (m.caida) caida(m.caida);
  if (m.capturas) llegaron(m.capturas);
  if (m.capturaBorrada) borrada(m.capturaBorrada);
  if (m.cuentaNueva) bienvenida(m.cuentaNueva);
  if (m.cuentaError) { if ($('f-cuenta')) errorCuenta(m.cuentaError); else avisar({ titulo: 'No se agregó', texto: m.cuentaError, icono: 'info', tono: 'danger' }); }
  else if (m.cuentas && $('f-cuenta')) $('si').disabled = false; // un .exe de antes avisa de otra forma
  if ('copiado' in m) copiado(m);
  if (m.cos) Conexion.recibir(m.cos);
  if (m.ajustes && window.Conexion && !S.conecto && m.ajustes.tienda) { S.conecto = true; Conexion.refrescar(); Conexion.entrar(); }
  if (m.cos && m.cos.evento === 'vinculado' && V) decir('');
  pintarHola();
  if (m.recargar) { S.recargar = true; if ($('velo').hidden) enviar({ cmd: 'recargar' }); }
  pintar();
  if (window.Musica) Musica.estado(S.estado);
}

// El mismo aviso no se repite mientras se ve, y nunca hay más de tres
function avisar(a) {
  var v = Array.prototype.slice.call(document.querySelectorAll('.ui-toast')), k = a.titulo + '|' + a.texto;
  v.forEach(function (t) { if (t.dataset.k === k) t.remove(); });
  v = document.querySelectorAll('.ui-toast'); if (v.length > 2) v[0].remove();
  ERDMUI.avisar(Object.assign({ ms: a.tono === 'danger' ? 7000 : 4500 }, a)).dataset.k = k;
}

// ---------- Cuando algo sale mal ----------
function caida(c) {
  var otra = { memoria: ['Ver memoria', function () { tab = 'juego'; ajustes(); }], mods: ['Ver mis mods', function () { tab = 'mods'; ajustes(); }], cuenta: ['Agregar cuenta', function () { perfiles(); }] }[c.ayuda], reparar = c.ayuda === 'reparar' || c.ayuda === 'mods';
  abrir(c.titulo, '<p id="q"></p>', (otra ? '<button class="ui-btn ui-btn--primary" id="otra"></button>' : '') + (reparar ? '<button class="ui-btn' + (otra ? '' : ' ui-btn--primary') + '" id="reparar">Reparar el juego</button>' : '') + '<button class="ui-btn" id="ayuda">Copiar resumen para Discord</button>');
  $('q').textContent = c.texto; if (otra) { $('otra').textContent = otra[0]; $('otra').onclick = otra[1]; }
  if (reparar) $('reparar').onclick = function () { cerrar(); enviar({ cmd: 'accion', valor: 'reparar' }); };
  $('ayuda').onclick = function () { enviar({ cmd: 'accion', valor: 'resumen' }); };
}
function copiado(m) {
  if (m.copiado) return avisar({ titulo: 'Resumen copiado', texto: 'Pégalo en el Discord del Rincón.', icono: 'check', tono: 'success' });
  // El portapapeles estaba ocupado: que lo copie a mano
  abrir('Copia este resumen', '<textarea id="resumen" class="ui-field__input" readonly></textarea>', '<button class="ui-btn" id="no">Cerrar</button>', true); $('resumen').value = m.resumen; $('resumen').select(); $('no').onclick = function () { cerrar(); };
}
function bienvenida(n) {
  abrir('Hola, ' + n, '<p id="hola"></p>', '<button class="ui-btn ui-btn--primary ui-btn--lg" id="si">Jugar</button><button class="ui-btn" id="no"></button>');
  $('si').onclick = function () { cerrar(); jugar(); }; $('no').onclick = function () { cerrar(); }; $('hola').dataset.n = n; pintarHola();
}
// Se puede poner el nombre mientras baja la actualización: Jugar aparece aquí mismo al terminar
function pintarHola() {
  if (!$('hola')) return; var ya = S.estado === 'listo' || S.estado === 'sinred', baja = S.estado === 'actualizando' || S.estado === 'comprobando';
  var dc = window.Conexion && Conexion.nombre(), otro = dc && $('hola').dataset.n !== dc;
  $('hola').textContent = (otro ? 'La cuenta quedó guardada, pero en el Rincón sigues jugando como ' + dc + ', el nombre de tu Discord.' : 'Tu nombre quedó guardado. No tendrás que repetir esto.') + (baja ? ' El juego se está actualizando' + (S.total && S.estado === 'actualizando' ? ' (' + Math.round(S.progreso * 100) + ' %)' : '') + '. Podrás jugar cuando termine.' : '');
  $('si').hidden = !ya; $('no').textContent = ya ? 'Ahora no' : 'Entendido'; $('no').classList.toggle('ui-btn--primary', !ya);
}
function jugar() {
  if (window.Conexion && Conexion.falta()) return Conexion.entrar();
  if (!S.server || S.server.encendido || S.entrar === false) return enviar({ cmd: 'jugar' });
  abrir('El server está apagado', '<p>Puedes abrir Minecraft igual y entrar cuando vuelva.</p>', '<button class="ui-btn ui-btn--primary" id="si">Abrir Minecraft</button><button class="ui-btn" id="no">Mejor espero</button>');
  $('si').onclick = function () { cerrar(); enviar({ cmd: 'jugar', valor: 'sin-server' }); }; $('no').onclick = function () { cerrar(); };
}

// ---------- Ventanas ----------
var foco;
function abrir(titulo, cuerpo, acciones, ancha, fija) {
  if ($('velo').hidden) foco = document.activeElement; abierta = null;
  var w = document.createElement('section'); w.className = 'ui-window' + (ancha ? ' ancha' : ''); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', titulo);
  w.innerHTML = '<div class="ui-window__bar"><h2 class="ui-window__title"></h2>' + (fija ? '' : '<button class="ui-window__close" aria-label="Cerrar">' + svg('close') + '</button>') + '</div><div class="ui-window__body">' + cuerpo + '</div>' + (acciones ? '<div class="ui-window__actions">' + acciones + '</div>' : '');
  w.querySelector('h2').textContent = titulo;
  $('velo').textContent = ''; $('velo').appendChild(w); $('velo').hidden = false; $('velo').dataset.fija = fija ? '1' : '';
  var c = w.querySelector('.ui-window__close'); if (c) c.onclick = function () { cerrar(); };
  ERDMUI.mejorar(w); (w.querySelector('.ui-window__body button, .ui-window__body input') || w.querySelector('button')).focus({ preventScroll: true });
  return w;
}
function cerrar(sigue) { abierta = null; $('velo').hidden = true; $('velo').textContent = ''; if (foco) foco.focus({ preventScroll: true }); if (S.recargar) setTimeout(function () { if ($('velo').hidden) enviar({ cmd: 'recargar' }); }, 400);
  // Sin Discord, al cerrar cualquier ventana vuelve la de entrar
  if (sigue !== true && window.Conexion && Conexion.falta()) setTimeout(function () { if ($('velo').hidden && Conexion.falta()) Conexion.entrar(); }, 300); }
addEventListener('keydown', function (e) {
  if ($('velo').hidden) return;
  if (e.key === 'Escape' && !$('velo').dataset.fija) { e.preventDefault(); cerrar(); }
  if (e.key === 'Tab') { var f = $('velo').querySelectorAll('button:not(:disabled),input'), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } }
});
function elegirVersion(primera) {
  var sel = S.version;
  var w = abrir(primera ? 'Elige tu versión' : 'Versión del juego',
    '<div class="packs" role="radiogroup" aria-label="Versión">' + Object.keys(PACKS).map(function (k) { return '<button class="pack" role="radio" data-k="' + k + '" aria-checked="' + (k === sel) + '"><canvas width="280" height="132"></canvas><b>' + PACKS[k].nombre + '</b><span>' + PACKS[k].texto + '</span></button>'; }).join('') + '</div><p class="nota">Puedes cambiarla cuando quieras. Tus controles y mundos no se tocan.</p>',
    '<button class="ui-btn ui-btn--primary ui-btn--lg" id="ok"></button>', true, primera);
  function rot() { $('ok').textContent = primera ? 'Instalar ' + PACKS[sel].nombre : sel === S.version ? 'Seguir con ' + PACKS[sel].nombre : 'Cambiar a ' + PACKS[sel].nombre; } rot();
  w.querySelectorAll('.pack').forEach(function (b) {
    // Muestra: la misma isla de día, y al atardecer con sus luces
    Mundo.muestra(b.querySelector('canvas').getContext('2d'), b.dataset.k === 'esencial' ? 'dia' : 'atardecer');
    b.onclick = function () { sel = b.dataset.k; w.querySelectorAll('.pack').forEach(function (o) { o.setAttribute('aria-checked', o === b); }); rot(); };
  });
  $('ok').onclick = function () { var cambio = primera || sel !== S.version; cerrar(); if (cambio) enviar({ cmd: 'version', valor: sel }); };
}
// ---------- Perfiles ----------
function piel(c, img64) {
  var x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // Sin piel guardada: una cara sencilla
  x.fillStyle = '#b8835f'; x.fillRect(0, 0, 8, 8); x.fillStyle = '#3b2719'; x.fillRect(0, 0, 8, 2); x.fillRect(0, 2, 1, 1); x.fillRect(7, 2, 1, 1); x.fillRect(3, 6, 2, 1);
  x.fillStyle = '#fff'; x.fillRect(1, 4, 1, 1); x.fillRect(6, 4, 1, 1); x.fillStyle = '#41407a'; x.fillRect(2, 4, 1, 1); x.fillRect(5, 4, 1, 1);
  if (!/^[A-Za-z0-9+\/=]+$/.test(img64 || '')) return;
  var i = new Image(); i.onload = function () { x.clearRect(0, 0, 8, 8); x.drawImage(i, 8, 8, 8, 8, 0, 0, 8, 8); x.drawImage(i, 40, 8, 8, 8, 0, 0, 8, 8); }; i.src = 'data:image/png;base64,' + img64;
}
function nuevo(tag, clase, texto) { var e = document.createElement(tag); if (clase) e.className = clase; if (texto != null) e.textContent = texto; return e; }
function activa() { return S.cuentas.filter(function (c) { return c.activa; })[0] || (S.cuentas.length === 1 ? S.cuentas[0] : null); }
function cara(c) { var k = nuevo('canvas', 'cara'); k.width = k.height = 8; k.setAttribute('aria-hidden', 'true'); piel(k, c && c.piel); return k; }
function perfil() {
  var b = $('b-perfil'), c = activa(); b.textContent = ''; b.appendChild(cara(c)); b.appendChild(nuevo('span', '', c ? c.nombre : S.cuentas.length ? 'Elegir perfil' : 'Agregar cuenta'));
}
var abierta = null; // la ventana que se vuelve a pintar cuando la app manda datos: 'perfiles' o 'ajustes'
function perfiles(jugar) {
  var dc = window.Conexion ? Conexion.nombre() : ''; if (window.Conexion && Conexion.falta()) return Conexion.entrar(); // primero, Discord
  var w = abrir(S.cuentas.length ? 'Tus perfiles' : 'Agrega tu cuenta', '<div id="perfiles"></div>',
    '<button class="ui-btn ui-btn--block' + (S.cuentas.length ? '' : ' ui-btn--primary') + '" id="agregar-cuenta">' + svg('plus') + (dc ? 'Entrar con otro Discord' : 'Agregar cuenta') + '</button>' +
    '<button class="ui-btn ui-btn--block" id="agregar">' + svg('plus') + 'Agregar cuenta de Microsoft</button>');
  abierta = 'perfiles'; w.dataset.jugar = jugar ? '1' : '';
  $('agregar-cuenta').onclick = dc ? function () { Conexion.cerrarSesion(true); } : agregarCuenta; $('agregar').onclick = agregar; listaPerfiles();
}
// ---------- Tu personaje ----------
function imagen(src, listo, mal) { var i = new Image(); i.onload = function () { listo(i); }; i.onerror = mal || null; i.src = src; }
function uri(c) { return c && /^[A-Za-z0-9+\/=]+$/.test(c.piel || '') ? 'data:image/png;base64,' + c.piel : Escena.pielDe(c ? c.nombre : 'Rincón').toDataURL(); }
var yoPuesta = '', yoRopa = null;
function personaje() {
  var c = activa();
  $('b-personalizar').textContent = c ? 'Personalizar' : S.cuentas.length ? 'Elegir perfil' : 'Agregar cuenta'; $('b-personalizar').hidden = !en3d;
  if (!en3d) return;
  Mundo.yo(c ? c.nombre : ''); if (window.Accesorios && yoRopa !== (yoRopa = c ? c.id : '')) Mundo.ropa(c ? Accesorios.look(c.id) : null);
  if (V && V.cambiada) return; // se está probando otra: no pisarla
  var k = c ? c.id + (c.piel || '') + (c.fino ? 'f' : '') : '-'; if (k === yoPuesta) return; var antes = yoPuesta; yoPuesta = k;
  imagen(uri(c), function (i) { if (k !== yoPuesta) return; Mundo.skin(i, c && c.piel ? c.fino : null); if (antes) Mundo.gesto(16); });
}

// ---------- Personalizar ----------
var V = null; // la cuenta que se está vistiendo
// Las últimas skins usadas en este equipo, para volver a una sin buscar el archivo
function ropero() { try { return JSON.parse(localStorage.getItem('ropero')) || []; } catch (e) { return enMemoria; } }
var enMemoria = [];
function recordar(png, fino, de) {
  var l = ropero(); if (l.some(function (x) { return x.png === png; })) l.forEach(function (x) { if (x.png === png) { x.fino = !!fino; if (de) x.de = de; } }); else l.unshift({ png: png, fino: !!fino, de: de });
  guardarRopero(l.slice(0, 11));
}
// La skin elegida queda en este equipo, también en cuentas que no son de Microsoft. Si la cuenta trae después otra distinta, manda esa
var pieles = {};
function pielDe(id, v) { if (v) { pieles[id] = v; try { localStorage.setItem('piel-' + id, JSON.stringify(v)); } catch (e) {} return v; } try { return JSON.parse(localStorage.getItem('piel-' + id)) || pieles[id]; } catch (e) { return pieles[id]; } }
function conSuSkin(c) {
  c.deCuenta = c.pielDeNombre ? '' : c.piel || ''; var p = pielDe(c.id); if (!p || !/^[A-Za-z0-9+\/=]+$/.test(p.png || '')) return;
  if (c.deCuenta !== p.png && [].concat(p.antes).indexOf(c.deCuenta) < 0) { delete pieles[c.id]; try { localStorage.removeItem('piel-' + c.id); } catch (e) {} return; }
  c.piel = p.png; c.fino = !!p.fino;
}
function guardarSkin() {
  var png = Mundo.png(), fino = Mundo.esFino, v = V, c = S.cuentas.filter(function (x) { return x.id === v.id; })[0];
  v.actual = png; v.cambiada = false; recordar(png, fino); yoPuesta = '';
  if (c) { pielDe(v.id, { png: png, fino: fino, antes: [c.deCuenta || ''].concat((pielDe(v.id) || {}).antes || []).slice(0, 5) }); c.piel = png; c.fino = fino; perfil(); }
  if (v.microsoft) enviar({ cmd: 'skin', clave: 'guardar', id: v.id, valor: png, fino: fino });
  if (c && window.Conexion) Conexion.skin({ jugador: c.nombre, png: png, fino: fino, de: (ropero().filter(function (x) { return x.png === png; })[0] || {}).de || (c.microsoft ? c.nombre : null) });
}
function guardarRopero(l) { enMemoria = l; try { localStorage.setItem('ropero', JSON.stringify(l)); } catch (e) {} }
function decir(t) { $('s-nota').textContent = t; }
// Saca una skin de las recientes de este equipo. No cambia la que llevas, y se puede deshacer
function olvidar(x, n) {
  var l = ropero(), i = l.findIndex(function (q) { return q.png === x.png; }), nota = $('s-nota').textContent, b = nuevo('button', 'enlace', 'Deshacer'), q; if (i < 0) return;
  l.splice(i, 1); guardarRopero(l); listarRopero(); decir('Skin eliminada de las recientes. '); b.type = 'button'; $('s-nota').appendChild(b);
  b.onclick = function () { var l = ropero(); if (!l.some(function (q) { return q.png === x.png; })) { l.splice(i, 0, x); guardarRopero(l.slice(0, 11)); } listarRopero(); decir(/Deshacer$/.test(nota) ? '' : nota); q = $('v-ropero').querySelectorAll('.borra')[n]; if (q) q.focus({ preventScroll: true }); };
  b.focus({ preventScroll: true });
}
// La primera vez se entra por «Skin»; quien ya tiene la suya entra por «Ofertas»
function yaConSkin(c) {
  var vino = false; try { vino = !!localStorage.getItem('vestido-' + c.id); localStorage.setItem('vestido-' + c.id, '1'); } catch (e) {}
  return !!(pielDe(c.id) || vino && c.microsoft && c.deCuenta);
}
function vestidor() {
  var c = activa(); if (!c) return perfiles();
  if (!$('velo').hidden) cerrar();
  V = { id: c.id, microsoft: c.microsoft, cambiada: false, puesta: '' };
  Mundo.dormir(false);
  $('app').classList.add('vistiendo'); $('app').classList.remove('sobre-yo'); $('vestidor').hidden = $('v-volver').hidden = false; Mundo.vista('vestidor'); if (window.Accesorios) { Accesorios.abrir(V.id, yaConSkin(c)); Conexion.refrescar(); } $('guardar').disabled = true;
  notaSkin(c.skinPendiente ? 'Tu skin nueva se aplica cuando pulses Jugar.' : '', c.microsoft);
  if (c.piel) poner(uri(c), c.fino); else { finos(); listarRopero(); }
  $('v-volver').focus({ preventScroll: true });
}
// Los cosméticos solo se prueban: hasta que estén a la venta no se sale con ellos puestos
function volver() {
  if (V && window.Accesorios && Accesorios.venta && Accesorios.debeQuitar()) return Tienda.alSalir(salir);
  if (!V) return; if (!window.Accesorios || !Accesorios.debeQuitar()) return salir();
  abrir('Quítate los cosméticos', '<p>Todavía no están a la venta, así que por ahora solo puedes probártelos aquí.</p>', '<button class="ui-btn ui-btn--primary" id="quitar-salir">Quitar todo y salir</button><button class="ui-btn" id="seguir">Seguir probando</button>');
  $('quitar-salir').onclick = function () { cerrar(); salir(); }; $('seguir').onclick = cerrar; $('quitar-salir').focus({ preventScroll: true });
}
function salir() {
  if (!V) return; if (V.cambiada) guardarSkin(); if (window.Accesorios) Accesorios.cerrar(); V = null; pintar(); $('vestidor').hidden = $('v-volver').hidden = true; $('app').classList.remove('vistiendo'); Mundo.vista('portada'); personaje(); $('b-personalizar').focus({ preventScroll: true });
}
function finos() { $('s-finos').textContent = ''; interruptor($('s-finos'), 'Brazos finos', Mundo.esFino, function (f) { Mundo.fino(f); cambio(); }); }
function poner(src, fino, nueva, de) {
  var v = V;
  imagen(src, function (i) {
    if (V !== v) return;
    if (!Mundo.skin(i, fino)) return decir('Esa imagen no es una skin: tiene que medir 64×64 o 64×32.');
    V.puesta = Mundo.png(); if (!nueva) V.actual = V.puesta; if (!nueva || nueva === 'propia') recordar(V.puesta, Mundo.esFino, de); listarRopero(); finos();
    if (nueva) { Mundo.gesto(18); cambio(); }
  }, function () { decir('No se pudo leer esa imagen.'); });
}
function cambio() { V.cambiada = true; $('guardar').disabled = false; notaSkin('Se guarda al salir o con el botón.', V.microsoft); }
// Qué falta para llevarla en el server: nada si el Discord está vinculado; con cuenta de Microsoft también llega por Mojang
function notaSkin(t, microsoft) {
  var c = window.Conexion, b; if (microsoft || c && c.vinculado()) return decir(t);
  if (!c || !c.puede()) return decir('Se guarda en tu launcher. Para llevarla en el server, escribe ahí /skin set y un nombre.');
  decir('Para que llegue sola al server, falta '); b = nuevo('button', 'enlace', 'vincular tu Discord'); b.type = 'button'; b.onclick = function () { c.vincular(); }; $('s-nota').appendChild(b);
}
// Tu skin de frente, en plano: cada parte con su segunda capa encima
function deFrente(c, png, fino) {
  var w = fino ? 3 : 4, x = c.getContext('2d'); c.width = 18; c.height = 34; x.imageSmoothingEnabled = false;
  imagen('data:image/png;base64,' + png, function (i) { [[8, 8, 8, 8, 5, 1], [40, 8, 8, 8, 5, 1], [20, 20, 8, 12, 5, 9], [20, 36, 8, 12, 5, 9], [44, 20, w, 12, 5 - w, 9], [44, 36, w, 12, 5 - w, 9], [36, 52, w, 12, 13, 9], [52, 52, w, 12, 13, 9], [4, 20, 4, 12, 5, 21], [4, 36, 4, 12, 5, 21], [20, 52, 4, 12, 9, 21], [4, 52, 4, 12, 9, 21]].forEach(function (p) { x.drawImage(i, p[0], p[1], p[2], p[3], p[4], p[5], p[2], p[3]); }); });
}
function listarRopero() {
  var r = $('v-ropero'), b = nuevo('button'); r.textContent = ''; b.innerHTML = svg('plus', 24); b.appendChild(nuevo('span', '', 'Elegir imagen')); b.onclick = function () { $('v-archivo').click(); }; r.appendChild(b);
  ropero().forEach(function (x, n) {
    if (!/^[A-Za-z0-9+\/=]+$/.test(x.png)) return; var b = nuevo('button'), k = nuevo('canvas'); deFrente(k, x.png, x.fino); b.appendChild(k);
    b.setAttribute('aria-pressed', x.png === V.puesta); b.setAttribute('aria-label', 'Skin guardada ' + (n + 1)); b.onclick = function () { if (x.png !== V.puesta) poner('data:image/png;base64,' + x.png, x.fino, 'otra'); };
    // La que llevas puesta no se borra: volvería sola a la lista
    var d = nuevo('div', 'con-borra'), q; d.appendChild(b); r.appendChild(d); if (x.png === V.actual) return; var k2 = r.querySelectorAll('.borra').length;
    q = nuevo('button', 'borra'); q.type = 'button'; q.title = 'Eliminar de las recientes'; q.setAttribute('aria-label', 'Eliminar la skin guardada ' + (n + 1)); q.innerHTML = svg('close', 16); q.onclick = function () { olvidar(x, k2); }; d.appendChild(q);
  });
}
function iniciarVestidor() {
  var zona = $('app'), inp = $('v-archivo');
  function archivo(f) { if (f && en3d) { if (!V) vestidor(); if (!V) return; var l = new FileReader(); l.onload = function () { poner(l.result, null, 'propia'); }; l.readAsDataURL(f); } }
  inp.onchange = function () { archivo(this.files[0]); this.value = ''; };
  // Soltar una skin en cualquier parte del launcher te la prueba
  zona.addEventListener('dragover', function (e) { e.preventDefault(); }); zona.addEventListener('drop', function (e) { e.preventDefault(); archivo(e.dataTransfer.files[0]); });
  $('buscar').onsubmit = function (e) { e.preventDefault(); var q = $('quien').value.trim(); if (!/^\w{2,16}$/.test(q)) return decir('Escribe el nombre exacto del jugador.'); decir('Buscando a ' + q); if (V) V.busca = q; enviar({ cmd: 'skin', clave: 'buscar', valor: q }); };
  $('guardar').onclick = function () {
    guardarSkin(); $('guardar').disabled = true; notaSkin('', V.microsoft); listarRopero(); Mundo.gesto(24);
  };
  $('v-volver').innerHTML = '<svg viewBox="0 0 16 16" width="48" height="48" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M7 2h2v2H7zM5 4h2v2H5zM3 6h2v1h9v2H5v1H3V9H2V7h1zM5 10h2v2H5zM7 12h2v2H7z"/></svg>'; $('v-volver').onclick = volver;
  ERDMUI.mejorar($('vestidor'));
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && V && $('velo').hidden && !e.defaultPrevented) volver(); });
  // A dónde va lo que se paga: se queda al pie del panel hasta que lo cierren
  var pr = $('v-promesa'); try { pr.hidden = localStorage.getItem('promesa-2') === 'vista'; } catch (e) {}
  pr.querySelector('button').innerHTML = svg('close'); pr.querySelector('button').onclick = function () { pr.hidden = true; try { localStorage.setItem('promesa-2', 'vista'); } catch (e) {} $('v-volver').focus({ preventScroll: true }); };
  $('b-personalizar').onclick = vestidor;
  // Tu personaje es el botón grande de Personalizar
  if (en3d) { Mundo.clicYo = function () { $('b-personalizar').click(); }; Mundo.sobreYo = function (s) { $('app').classList.toggle('sobre-yo', s && !V); }; }
}
function listaPerfiles() {
  var l = $('perfiles'), act = activa(); if (!l) return; l.textContent = '';
  if (!S.cuentas.length) { l.appendChild(nuevo('p', '', 'Agrega tu cuenta para jugar. Después eliges tu perfil aquí.')); return; }
  var deJugar = l.closest('.ui-window').dataset.jugar, dc = window.Conexion ? Conexion.nombre() : '';
  if (dc) l.appendChild(nuevo('p', '', 'En el Rincón juegas como ' + dc + ', el nombre de tu Discord.'));
  if (deJugar && !act) l.appendChild(nuevo('p', '', '¿Con cuál juegas?'));
  S.cuentas.forEach(function (c) {
    var f = nuevo('div', 'perfil'), b = nuevo('button', 'perfil__elegir'), q = nuevo('button', 'ui-btn ui-btn--icon ui-btn--sm');
    b.setAttribute('aria-pressed', c === act); b.appendChild(cara(c)); b.appendChild(nuevo('span', '', c.nombre)); if (c === act) b.insertAdjacentHTML('beforeend', svg('check'));
    if (dc && c.nombre !== dc) { b.disabled = true; b.title = 'No es el nombre de tu Discord'; f.classList.add('perfil--otro'); }
    b.onclick = function () { if (c !== act) enviar({ cmd: 'cuenta', clave: 'elegir', valor: c.id }); if (deJugar) { cerrar(); jugar(); } };
    q.innerHTML = svg('close'); q.setAttribute('aria-label', 'Quitar ' + c.nombre); q.title = 'Quitar'; q.onclick = function () { quitar(c); };
    f.appendChild(b); f.appendChild(q); l.appendChild(f);
  });
  if (act && !deJugar) { boton(l, 'Personalizar', vestidor); }
}
function agregarCuenta() {
  if (window.Conexion && S.ajustes.tienda) Conexion.agregar(escribirCuenta); else escribirCuenta();
}
function escribirCuenta() {
  abrir('Agregar cuenta',
    '<form class="ui-field" id="f-cuenta"><label for="nombre-cuenta">Nombre</label><input class="ui-field__input" id="nombre-cuenta" maxlength="16" placeholder="Tu nombre en Minecraft" autocomplete="off" spellcheck="false"><span class="ui-field__hint" id="e-cuenta" role="alert"></span></form>',
    '<button class="ui-btn ui-btn--primary" id="si">Agregar</button><button class="ui-btn" id="no">Volver</button>');
  var inp = $('nombre-cuenta'), err = $('e-cuenta'), f = $('f-cuenta');
  function guardar(e) {
    if (e) e.preventDefault();
    var n = inp.value.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { f.classList.add('ui-field--error'); err.textContent = 'Usa entre 3 y 16 letras, números o _.'; inp.focus(); return; }
    $('si').disabled = true; enviar({ cmd: 'cuenta', clave: 'nueva', valor: n }); // responde cuentaNueva o cuentaError
  }
  inp.oninput = function () { f.classList.remove('ui-field--error'); err.textContent = ''; };
  f.onsubmit = guardar; $('si').onclick = guardar; $('no').onclick = function () { perfiles(); };
}
function errorCuenta(t) { $('f-cuenta').classList.add('ui-field--error'); $('e-cuenta').textContent = t; $('si').disabled = false; $('nombre-cuenta').focus(); }
function agregar() {
  abrir('Agregar cuenta de Microsoft', '<ol class="pasos"><li>Se abre Prism, el programa que guarda tu cuenta. Arriba a la derecha entra a Cuentas y luego a Administrar cuentas.</li><li>Pulsa Agregar Microsoft y entra con tu cuenta.</li></ol><p>Al terminar, vuelves aquí solo.</p>', '<button class="ui-btn ui-btn--primary" id="si">Abrir Prism</button><button class="ui-btn" id="no">Volver</button>');
  $('si').onclick = function () { enviar({ cmd: 'cuenta', clave: 'agregar' }); perfiles(); }; $('no').onclick = function () { perfiles(); };
}
function quitar(c) {
  // La de tu Discord no se quita suelta: volvería sola. Se cierra la sesión
  if (window.Conexion && Conexion.nombre() === c.nombre && !c.microsoft) return Conexion.cerrarSesion();
  abrir('Quitar perfil', '<p id="q"></p>', '<button class="ui-btn ui-btn--danger" id="si">Quitar</button><button class="ui-btn" id="no">Mejor no</button>');
  $('q').textContent = c.nombre + ' sale de este launcher. Tu cuenta de Minecraft no se borra y puedes agregarla otra vez.';
  $('si').onclick = function () { enviar({ cmd: 'cuenta', clave: 'quitar', valor: c.id }); perfiles(); }; $('no').onclick = function () { perfiles(); };
}

// ---------- Ajustes ----------
var IDIOMAS = { es_mx: 'Español (México)', es_es: 'Español (España)', es_ar: 'Español (Argentina)', es_cl: 'Español (Chile)', es_ec: 'Español (Ecuador)', es_uy: 'Español (Uruguay)', es_ve: 'Español (Venezuela)', en_us: 'Inglés' };
var TABS = [['juego', 'Juego'], ['video', 'Video'], ['sonido', 'Sonido'], ['mods', 'Mods'], ['packs', 'Texturas'], ['launcher', 'Launcher']], tab = 'juego';
var RAROS = { fps: { 260: 'Sin límite' }, interfaz: { 0: 'Automático' } };
function juego(que, id, valor) { enviar({ cmd: 'juego', que: que, clave: id, valor: valor }); }
function slider(padre, texto, id, min, max, paso, unidad, valor, guardar) {
  var l = nuevo('label', 'ui-slider'), r = nuevo('input', 'ui-slider__input'), h = nuevo('span', 'ui-slider__head'), v = nuevo('span', 'ui-slider__value');
  h.appendChild(nuevo('span', '', texto)); h.appendChild(v); r.type = 'range'; r.min = min; r.max = max; r.step = paso; r.value = valor; r.dataset.unidad = unidad; l.appendChild(h); l.appendChild(r); padre.appendChild(l);
  ERDMUI.mejorar(l); var raro = function () { var t = (RAROS[id] || {})[r.value]; if (t) v.textContent = t; }; r.addEventListener('input', raro); raro();
  r.onchange = function () { guardar(+r.value); };
}
var serie = 0;
function interruptor(padre, texto, valor, guardar, nota) {
  var f = nuevo('div', 'fila'), t = nuevo('span', '', texto), b = nuevo('button', 'ui-toggle'); t.id = 'l' + (++serie); if (nota) t.appendChild(nuevo('small', '', nota));
  b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', !!valor); b.setAttribute('aria-labelledby', t.id);
  b.innerHTML = '<span class="ui-toggle__state">' + (valor ? 'Sí' : 'No') + '</span><span class="ui-toggle__track"><span class="ui-toggle__knob"></span></span>';
  b.addEventListener('ui-cambio', function (e) { guardar(e.detail); }); f.appendChild(t); f.appendChild(b); padre.appendChild(f); ERDMUI.mejorar(f); return b;
}
function ciclo(padre, texto, ops, valor, guardar) {
  var claves = Object.keys(ops), b = nuevo('button', 'ui-btn ui-cycle ui-btn--block'); b.setAttribute('data-ui-cycle', claves.map(function (k) { return ops[k]; }).join('|'));
  b.appendChild(nuevo('span', '', texto)); b.appendChild(nuevo('span', 'ui-cycle__value', ops[valor] || valor)); b.insertAdjacentHTML('beforeend', svg('play'));
  b.addEventListener('ui-cambio', function (e) { guardar(claves.filter(function (k) { return ops[k] === e.detail; })[0]); }); padre.appendChild(b); ERDMUI.mejorar(b);
}
function boton(padre, texto, accion, peligro) { var b = nuevo('button', 'ui-btn ui-btn--block' + (peligro ? ' ui-btn--danger' : ''), texto); b.onclick = accion; padre.appendChild(b); }
function ajustes() {
  var w = abrir('Ajustes', '<div class="ui-tabs" role="tablist" aria-label="Ajustes">' + TABS.map(function (t) { return '<button class="ui-tab" role="tab" data-id="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</button>'; }).join('') + '</div><div class="ui-panel" role="tabpanel" id="hoja" tabindex="0"></div>', '', true);
  w.classList.add('ajustes'); abierta = 'ajustes'; w.querySelector('.ui-tabs').addEventListener('ui-cambio', function (e) { tab = e.detail; hoja(); $('hoja').scrollTop = 0; });
  hoja(); enviar({ cmd: 'ajustes' });
}
var buscado = '';
function filtro(padre) {
  var i = nuevo('input', 'ui-field__input'); i.id = 'filtro'; i.placeholder = 'Buscar un mod'; i.setAttribute('aria-label', 'Buscar un mod'); i.autocomplete = 'off'; i.spellcheck = false; i.value = buscado;
  i.oninput = function () { buscado = i.value; filtrar(); }; padre.appendChild(i);
}
function filtrar() {
  var limpio = function (t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }, q = limpio(buscado.trim());
  document.querySelectorAll('.hoja .fila').forEach(function (f) { f.hidden = q !== '' && limpio(f.firstChild.textContent).indexOf(q) < 0; });
  document.querySelectorAll('.hoja h3').forEach(function (h) { var n = h.nextElementSibling, hay = false; while (n && n.classList.contains('fila')) { hay = hay || !n.hidden; n = n.nextElementSibling; } h.hidden = !hay; });
}
function hoja() {
  var p = $('hoja'); if (!p) return; var y = p.scrollTop, a = S.ajustes, j = S.juego, dentro, libre = S.estado !== 'jugando' && S.estado !== 'abriendo' && S.estado !== 'actualizando'; p.textContent = '';
  function opcion(id) { return function (v) { j[id] = v; juego('opcion', id, v); }; }
  function nota(t) { p.appendChild(nuevo('p', 'nota', t)); }
  if (tab !== 'launcher' && !libre) nota(S.estado === 'actualizando' ? 'Podrás cambiar esto cuando termine la actualización.' : 'Cierra Minecraft para cambiar esto.');
  else if (/juego|video|sonido/.test(tab) && !j) nota('El resto aparece aquí después de abrir Minecraft por primera vez.');
  dentro = nuevo('div', 'hoja'); dentro.inert = tab !== 'launcher' && !libre; p.appendChild(dentro);
  if (tab === 'juego') {
    slider(dentro, 'Memoria para Minecraft', 'memoria', 2, a.memoriaMax, 1, ' GB', a.memoria, function (v) { a.memoria = v; enviar({ cmd: 'ajuste', clave: 'memoria', valor: v }); });
    if (a.memoriaIdeal) dentro.lastChild.appendChild(nuevo('small', 'nota', 'Para tu PC recomendamos ' + a.memoriaIdeal + ' GB. Más no siempre va mejor.'));
    interruptor(dentro, 'Entrar directo al server', S.entrar, function (v) { S.entrar = v; juego('entrar', '', v); }, 'Sin pasar por el menú de Minecraft');
    if (j) { slider(dentro, 'Sensibilidad del mouse', 'sensibilidad', 0, 200, 5, ' %', j.sensibilidad, opcion('sensibilidad')); ciclo(dentro, 'Idioma', IDIOMAS, j.idioma, opcion('idioma')); }
  }
  if (tab === 'video' && j) {
    interruptor(dentro, 'Pantalla completa', j.pantalla, opcion('pantalla'));
    slider(dentro, 'Distancia de visión', 'distancia', 2, 32, 1, ' chunks', j.distancia, opcion('distancia'));
    slider(dentro, 'Campo de visión', 'fov', 30, 110, 1, '°', j.fov, opcion('fov'));
    slider(dentro, 'Cuadros por segundo', 'fps', 10, 260, 10, '', j.fps, opcion('fps'));
    slider(dentro, 'Tamaño de la interfaz', 'interfaz', 0, 6, 1, '', j.interfaz, opcion('interfaz'));
    interruptor(dentro, 'Sincronización vertical', j.vsync, opcion('vsync'), 'Evita cortes en la imagen');
  }
  if (tab === 'sonido' && j) { slider(dentro, 'Volumen general', 'volumen', 0, 100, 5, ' %', j.volumen, opcion('volumen')); slider(dentro, 'Música', 'musica', 0, 100, 5, ' %', j.musica, opcion('musica')); }
  if (tab === 'mods') {
    if (!S.mods) dentro.appendChild(nuevo('p', 'nota', 'Leyendo tus mods')); else { if (S.mods.length > 12) filtro(dentro); [[true, 'Tuyos'], [false, 'Del pack']].forEach(function (g) {
      var l = S.mods.filter(function (m) { return m.tuyo === g[0]; }); if (!l.length) return; dentro.appendChild(nuevo('h3', '', g[1]));
      l.forEach(function (m) { var b = interruptor(dentro, m.nombre, m.activo, function (v) { m.activo = v; juego('mod', m.id, v); }, m.pausa ? 'En pausa: no sirve en esta versión o ya viene en el pack' : ''); b.disabled = !!m.pausa; });
    }); if (S.mods.length > 12) filtrar(); }
  }
  if (tab === 'packs') {
    var sh = S.shaders || { lista: [] }, ops = { '': 'Ninguno' }; sh.lista.forEach(function (x) { ops[x.id] = x.nombre; });
    dentro.appendChild(nuevo('h3', '', 'Shaders'));
    if (sh.lista.length) ciclo(dentro, 'Shader', ops, sh.actual || '', function (v) { sh.actual = v; juego('shader', v); }); else dentro.appendChild(nuevo('p', 'nota', 'No tienes shaders. Ponlos en la carpeta shaderpacks.'));
    dentro.appendChild(nuevo('h3', '', 'Paquetes de texturas'));
    if (!S.recursos || !S.recursos.length) dentro.appendChild(nuevo('p', 'nota', 'No tienes paquetes. Ponlos en la carpeta resourcepacks.')); else if (!j) dentro.appendChild(nuevo('p', 'nota', 'Aparecen después de abrir Minecraft por primera vez.'));
    else S.recursos.forEach(function (x) { interruptor(dentro, x.nombre, x.activo, function (v) { x.activo = v; juego('recurso', x.id, v); }); });
  }
  if (tab === 'launcher') {
    if (a.app) { var nota = document.createElement('p'); nota.className = 'nota'; nota.textContent = 'Launcher ' + a.app + '. Se actualiza solo.'; dentro.appendChild(nota); }
    boton(dentro, 'Buscar actualizaciones', function () { cerrar(); enviar({ cmd: 'accion', valor: 'buscar' }); });
    interruptor(dentro, 'Cerrar al abrir el juego', a.cerrar, function (v) { a.cerrar = v; enviar({ cmd: 'ajuste', clave: 'cerrar', valor: v }); });
    var accion = function (x) { boton(dentro, x[1], function () { enviar({ cmd: 'accion', valor: x[0] }); }); };
    if (a.galeria) boton(dentro, 'Ver mis capturas', galeria); else accion(['capturas', 'Ver mis capturas']); // un .exe de antes abre la carpeta
    [['respaldo', 'Respaldar mis mundos'], ['carpeta', 'Abrir la carpeta del juego']].forEach(accion);
    var dis = window.Conexion && Conexion.ajuste(); if (dis) boton(dentro, dis[0], dis[1]);
    dentro.appendChild(nuevo('h3', '', 'Si algo falla'));
    boton(dentro, 'Reparar el juego', function () { cerrar(); enviar({ cmd: 'accion', valor: 'reparar' }); });
    [['resumen', 'Copiar resumen para pedir ayuda'], ['registro', 'Ver el registro completo']].forEach(accion);
    boton(dentro, 'Reponer la configuración del pack', reponer, true);
  }
  p.scrollTop = y;
}
function reponer() {
  abrir('Reponer configuración', '<p>Los ajustes de los mods vuelven a como vienen en el pack. Tus mundos, controles y video se quedan igual.</p>', '<button class="ui-btn ui-btn--danger" id="si">Reponer</button><button class="ui-btn" id="no">Mejor no</button>');
  $('si').onclick = function () { cerrar(); enviar({ cmd: 'accion', valor: 'reponer' }); }; $('no').onclick = function () { cerrar(); };
}

// ---------- Galería de capturas ----------
var G = null;
function galeria() {
  G = { lista: [], total: null, i: -1 };
  var w = abrir('Mis capturas', '<div id="galeria"></div>', '', true); w.classList.add('galeria'); abierta = 'galeria';
  pintarGaleria(); enviar({ cmd: 'capturas', clave: 'ver', valor: 0 });
}
function llegaron(c) {
  if (!G) return;
  G.total = c.total; G.lista = G.lista.slice(0, c.desde).concat(c.lista); G.pidiendo = false;
  if (abierta === 'galeria') pintarGaleria();
}
function borrada(id) {
  if (!G) return;
  var k = G.lista.findIndex(function (x) { return x.id === id; }); if (k < 0) return;
  G.lista.splice(k, 1); G.total--; G.i = G.i < 0 ? -1 : Math.min(k, G.lista.length - 1);
  if (abierta === 'galeria') pintarGaleria();
}
var MESES_LARGOS = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
function dia(f) { var p = f.slice(0, 10).split('-'); return +p[2] + ' de ' + MESES_LARGOS[p[1] - 1] + ' de ' + p[0]; }
function pintarGaleria() {
  var p = $('galeria'); if (!p) return; p.textContent = '';
  function nuevoBoton(padre, t, f, clase) { var b = nuevo('button', 'ui-btn' + (clase || ''), t); b.type = 'button'; b.onclick = f; padre.appendChild(b); return b; }
  if (G.total === null) return p.appendChild(nuevo('p', 'nota', 'Buscando tus capturas'));
  if (!G.total) return p.appendChild(nuevo('p', 'nota', 'Aún no tienes capturas. En el juego, pulsa F2 para sacar una.'));
  if (G.i >= 0) {
    var x = G.lista[G.i], v = p.appendChild(nuevo('div', 'visor'));
    var img = v.appendChild(document.createElement('img')); img.src = x.url; img.alt = 'Captura del ' + dia(x.fecha);
    v.appendChild(nuevo('p', 'nota', dia(x.fecha) + ', ' + x.fecha.slice(11) + ' · ' + (G.i + 1) + ' de ' + G.total));
    var n = v.appendChild(nuevo('div', 'fila-botones'));
    nuevoBoton(n, '‹ Anterior', function () { ver(G.i - 1); }).disabled = G.i === 0;
    nuevoBoton(n, 'Todas', function () { ver(-1); });
    nuevoBoton(n, 'Siguiente ›', function () { ver(G.i + 1); }).disabled = G.i >= G.total - 1;
    var h = v.appendChild(nuevo('div', 'fila-botones'));
    nuevoBoton(h, 'Copiar', function () { enviar({ cmd: 'capturas', clave: 'copiar', valor: x.id }); }, ' ui-btn--primary').id = 'g-copiar';
    nuevoBoton(h, 'Ver el archivo', function () { enviar({ cmd: 'capturas', clave: 'mostrar', valor: x.id }); });
    var seguro = false;
    nuevoBoton(h, 'Borrar', function (e) { if (!seguro) { seguro = true; e.target.textContent = '¿A la papelera?'; return; } enviar({ cmd: 'capturas', clave: 'borrar', valor: x.id }); }, ' ui-btn--danger');
    $('g-copiar').focus({ preventScroll: true });
    return;
  }
  var ultimo = '', rejilla;
  G.lista.forEach(function (x, k) {
    if (dia(x.fecha) !== ultimo) { ultimo = dia(x.fecha); p.appendChild(nuevo('h3', '', ultimo)); rejilla = p.appendChild(nuevo('div', 'rejilla')); }
    var b = rejilla.appendChild(document.createElement('button')); b.type = 'button'; b.className = 'foto'; b.setAttribute('aria-label', 'Captura del ' + ultimo + ', ' + x.fecha.slice(11));
    var i = b.appendChild(document.createElement('img')); i.src = x.mini; i.alt = ''; i.loading = 'lazy';
    b.onclick = function () { ver(k); };
  });
  if (G.lista.length < G.total) nuevoBoton(p, 'Ver más (' + (G.total - G.lista.length) + ')', pedirMas, ' ui-btn--block');
}
function pedirMas() { if (!G.pidiendo) { G.pidiendo = true; enviar({ cmd: 'capturas', clave: 'ver', valor: G.lista.length }); } }
function ver(k) {
  if (k >= G.lista.length) { pedirMas(); k = G.lista.length - 1; }
  G.i = k; pintarGaleria();
  if (G.i >= G.lista.length - 2 && G.lista.length < G.total) pedirMas();
}
addEventListener('keydown', function (e) {
  if (abierta !== 'galeria' || !G || G.i < 0) return;
  if (e.key === 'ArrowLeft' && G.i > 0) { e.preventDefault(); ver(G.i - 1); }
  if (e.key === 'ArrowRight' && G.i < G.total - 1) { e.preventDefault(); ver(G.i + 1); }
});

// ---------- Botones ----------
$('b-ajustes').innerHTML = '<svg class="ui-icon" viewBox="0 0 8 8" width="16" height="16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M0 1h8v1h-8zM0 6h8v1h-8zM2 0h1v3h-1zM5 5h1v3h-1zM1 0h1v3h-1zM4 5h1v3h-1z"/></svg>';
$('b-min').innerHTML = svg('minus'); $('b-cerrar').innerHTML = svg('close');
$('b-ajustes').onclick = ajustes; $('b-perfil').onclick = function () { perfiles(); }; $('b-version').onclick = function () { elegirVersion(false); };
$('b-jugar').onclick = function () { if (S.estado === 'error' || S.estado === 'pausada') enviar({ cmd: 'reintentar' }); else jugar(); };
$('b-min').onclick = function () { enviar({ cmd: 'ventana', valor: 'minimizar' }); }; $('b-cerrar').onclick = function () { if (V && V.cambiada) guardarSkin(); enviar({ cmd: 'ventana', valor: 'cerrar' }); };

// ---------- Demostración (solo en navegador) ----------
var Demo = {
  piel: function () { return Escena.pielDe('Samukis').toDataURL().split(',')[1]; },
  reloj: 0,
  ir: function (k) {
    clearInterval(Demo.reloj); if (!$('velo').hidden) cerrar();
    if (k === 'primera') { recibir({ estado: 'comprobando' }); Mundo.progreso(0, true); return elegirVersion(true); }
    if (k !== 'actualizando') { recibir({ estado: k, progreso: k === 'error' ? .62 : 1, error: 'Se cortó la descarga de Sodium. Lo que ya bajó se conserva.' }); return; }
    var n = 0, T = 166; Mundo.progreso(0, true); recibir({ estado: k, progreso: 0, hechos: 0, total: T, queda: 150 });
    Demo.reloj = setInterval(function () { n = Math.min(T, n + 1 + Math.floor(Math.random() * 4)); if (n >= T) { clearInterval(Demo.reloj); return recibir({ estado: 'listo', progreso: 1 }); } recibir({ progreso: n / T, hechos: n, queda: Math.ceil(150 * (1 - n / T)) }); }, 130);
  },
  capturas: function (desde) {
    return Array.from({ length: Math.min(24, 40 - desde) }, function (_, k) {
      var n = desde + k, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 360;
      g.fillStyle = 'hsl(' + (200 + n * 7 % 60) + ',55%,' + (55 - n % 5 * 6) + '%)'; g.fillRect(0, 0, 640, 360);
      g.fillStyle = 'hsl(' + (90 + n * 11 % 50) + ',40%,32%)'; for (var x = 0; x < 640; x += 40) g.fillRect(x, 230 - (x * (n + 3) % 5) * 16, 40, 200);
      var u = c.toDataURL('image/jpeg'); return { id: 'demo' + n, url: u, mini: u, fecha: (n < 9 ? '2027-01-01' : '2026-12-30') + ' 2' + (3 - n % 3) + ':1' + n % 10, peso: 1 };
    });
  },
  recibir: function (m) {
    if (m.cmd === 'jugar') { Demo.ir('abriendo'); Demo.reloj = setTimeout(function () { Demo.ir('jugando'); }, 2200); }
    else if (m.cmd === 'reintentar') Demo.ir('actualizando');
    else if (m.cmd === 'accion' && m.valor === 'cancelar') { clearInterval(Demo.reloj); recibir({ estado: 'pausada' }); }
    else if (m.cmd === 'accion' && m.valor === 'buscar') Demo.ir('comprobando');
    else if (m.cmd === 'accion' && m.valor === 'reparar') Demo.ir('actualizando');
    else if (m.cmd === 'accion' && m.valor === 'resumen') recibir({ copiado: true });
    else if (m.cmd === 'capturas' && m.clave === 'ver') recibir({ capturas: { desde: m.valor, total: 40, lista: Demo.capturas(m.valor) } });
    else if (m.cmd === 'capturas' && m.clave === 'borrar') recibir({ capturaBorrada: m.valor });
    else if (m.cmd === 'capturas') recibir({ aviso: { titulo: 'Solo en la app', texto: 'Aquí no hay archivos.', icono: 'info', tono: 'info' } });
    else if (m.cmd === 'version') { recibir({ version: m.valor }); Demo.ir('actualizando'); }
    else if (m.cmd === 'skin' && m.clave === 'buscar') recibir({ skinBuscada: { error: 'Buscar jugadores solo funciona en la app.' } });
    else if (m.cmd === 'skin') recibir({ cuentas: S.cuentas.map(function (c) { return c.id === m.id ? Object.assign({}, c, { piel: m.valor, fino: m.fino }) : c; }), aviso: { titulo: 'Skin guardada', texto: 'Se verá la próxima vez que entres.', icono: 'check', tono: 'success' } });
    else if (m.cmd === 'cuenta' && m.clave === 'nueva') {
      if (S.cuentas.some(function (c) { return c.nombre.toLowerCase() === m.valor.toLowerCase(); })) recibir({ cuentaError: 'Ya tienes una cuenta con ese nombre.' });
      else recibir({ cuentas: S.cuentas.map(function (c) { return Object.assign({}, c, { activa: false }); }).concat([{ id: 'off-' + Date.now(), nombre: m.valor, activa: true, microsoft: false }]), cuentaNueva: m.valor });
    }
    else if (m.cmd === 'cuenta' && m.clave !== 'agregar') recibir({ cuentas: S.cuentas.filter(function (c) { return m.clave !== 'quitar' || c.id !== m.valor; }).map(function (c) { return { id: c.id, nombre: c.nombre, piel: c.piel, fino: c.fino, microsoft: c.microsoft, activa: m.clave === 'elegir' ? c.id === m.valor : c.activa }; }) });
    else if (m.cmd === 'accion' || m.cmd === 'cuenta') avisar({ titulo: 'Solo en la app', texto: 'Aquí es una demostración.', icono: 'info', tono: 'info' });
  },
  iniciar: function () {
    var d = $('demo'); d.hidden = false; var t = document.createElement('span'); t.textContent = 'Ver estado'; d.appendChild(t);
    [['actualizando', 'Actualizando'], ['listo', 'Listo'], ['primera', 'Primera vez'], ['sinred', 'Sin internet'], ['error', 'Error'], ['jugando', 'Jugando'], ['caida', 'Se cerró']].forEach(function (p) { var b = document.createElement('button'); b.className = 'ui-btn ui-btn--sm'; b.textContent = p[1]; b.onclick = function () { if (p[0] !== 'caida') return Demo.ir(p[0]); Demo.ir('listo'); recibir({ caida: { titulo: 'Minecraft se cerró solo', texto: 'Minecraft se quedó sin memoria. Súbela un poco en Ajustes, o baja la distancia de visión.', ayuda: 'memoria' } }); }; d.appendChild(b); });
    t = document.createElement('span'); t.textContent = 'Hora'; d.appendChild(t);
    [['amanecer', 'Amanecer'], ['dia', 'Día'], ['atardecer', 'Atardecer'], ['noche', 'Noche']].forEach(function (p) { var b = document.createElement('button'); b.className = 'ui-btn ui-btn--sm'; b.textContent = p[1]; b.onclick = function () { Mundo.hora(p[0]); }; d.appendChild(b); });
    t = document.createElement('span'); t.textContent = 'Gente'; d.appendChild(t);
    [['Entra alguien', function () { var n = todos.filter(function (x) { return gente.indexOf(x) < 0; })[0]; if (n) hay(gente.concat(n)); }], ['Sale alguien', function () { if (gente.length > 1) hay(gente.slice(0, -1)); }], ['Server apagado', function () { gente = ['Samukis']; recibir({ server: { encendido: false, jugando: 0, nombres: [] } }); }]].forEach(function (p) { var b = document.createElement('button'); b.className = 'ui-btn ui-btn--sm'; b.textContent = p[0]; b.onclick = p[1]; d.appendChild(b); });
    var mod = function (n, tuyo, off, pausa) { return { id: n, nombre: n, activo: !off, tuyo: !!tuyo, pausa: !!pausa }; };
    recibir({ ajustes: Object.assign({}, S.ajustes, { galeria: true }) }); recibir({ cuentas: [{ id: '1', nombre: 'Samukis', activa: true, microsoft: true, piel: Demo.piel() }, { id: '2', nombre: 'Invitado', activa: false, microsoft: false }], entrar: true,
      juego: { pantalla: false, distancia: 12, fov: 70, interfaz: 0, fps: 260, vsync: true, volumen: 80, musica: 40, sensibilidad: 100, idioma: 'es_mx' },
      mods: [mod('Mi minimapa', 1), mod('Mod antiguo', 1, 1, 1), mod('Iris'), mod('ItemSwapper'), mod('Mouse Tweaks'), mod('PingWheel'), mod('Sodium'), mod('Zoomify', 0, 1)],
      shaders: { actual: '', lista: [{ id: 'a', nombre: 'Shader de ejemplo' }] }, recursos: [{ id: 'r', nombre: 'Texturas de ejemplo', activo: true }] });
    var todos = window.GENTE_DEMO ? Object.keys(window.GENTE_DEMO) : ['Magik', 'Jugador_2', 'Jugador_3', 'Jugador_4', 'Jugador_5', 'Jugador_6', 'Jugador_7', 'Jugador_8', 'Jugador_9'], gente = ['Samukis'].concat(todos.slice(0, 7));
    function hay(n) { gente = n; recibir({ server: { encendido: true, jugando: n.length, nombres: n } }); }
    recibir({ minecraft: '26.3', fecha: '21 de diciembre', pieles: window.GENTE_DEMO || {}, server: { encendido: true, jugando: gente.length, nombres: gente },
      novedades: [{ titulo: 'Minecraft 26.3', texto: 'Tu juego se actualiza solo. No tienes que instalar nada.', fecha: 'Texto de ejemplo' }, { titulo: 'Un launcher nuevo', texto: 'La isla se construye mientras baja la actualización.', fecha: 'Texto de ejemplo' }] });
    Demo.ir(location.hash.slice(1) || 'listo');
  }
};
$('b-companera').onclick = function () { enviar({ cmd: 'accion', valor: 'companera' }); };
iniciarVestidor(); $('noticia').onclick = verNovedades; pintar(); novedades(); perfil(); personaje();
if (host) { document.documentElement.classList.add('app'); host.addEventListener('message', function (e) { recibir(e.data); }); enviar({ cmd: 'listo' }); } else Demo.iniciar();
if (!en3d && document.fonts) document.fonts.ready.then(Isla._medir);
window.Launcher = { vestir: function () { yoRopa = null; personaje(); }, recibir: recibir, enviar: enviar, pintarAjustes: function () { if (abierta === 'ajustes') hoja(); }, pintarPerfiles: function () { if (abierta === 'perfiles') perfiles(!!$('velo').firstElementChild.dataset.jugar); }, estado: S, abrir: abrir, cerrar: cerrar, avisar: avisar, interruptor: interruptor, gesto: function (n) { Mundo.gesto(n); }, yo: function () { var c = activa(); return c ? c.nombre : ''; }, cara: function (n) { var p = S.pieles && S.pieles[n]; return cara({ piel: p ? p.png : Escena.pielDe(n).toDataURL().split(',')[1] }); } };
})();
