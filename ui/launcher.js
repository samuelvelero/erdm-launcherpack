/* Interfaz del launcher. Habla con la app de Windows por mensajes:
     UI  -> app : {cmd:'listo'|'jugar'|'reintentar'|'version'|'ajuste'|'accion'|'ventana', ...}
     app -> UI  : {estado?, progreso?, archivo?, hechos?, total?, mb?, error?, minecraft?, fecha?, version?, ajustes?, server?, novedades?}
   Sin app (en un navegador) corre una demostración con datos de ejemplo. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }, svg = ERDMUI.svg;
var host = window.chrome && window.chrome.webview;
function enviar(m) { if (host) host.postMessage(m); else Demo.recibir(m); }
var S = { estado: 'comprobando', progreso: 0, version: 'esencial', ajustes: { memoria: 4, memoriaMax: 16, cerrar: false }, server: null, novedades: [] };
var PACKS = {
  'esencial': { nombre: 'Esencial', texto: 'Ligera y fluida. Para laptops o si juegas mucho rato.' },
  'graficos-sofisticados': { nombre: 'Gráficos sofisticados', texto: 'Sombras, animaciones y sonido ambiente. Pide tarjeta de video.' }
};
var ESTADOS = {
  comprobando: { t: 'Buscando novedades', b: 'Un momento', off: 1 },
  actualizando: { t: 'Construyendo la actualización', b: 'Actualizando', off: 1, barra: 1 },
  listo: { t: 'Todo al día', b: 'Jugar', i: 'play' },
  abriendo: { t: 'Abriendo Minecraft', d: 'La primera vez tarda unos minutos.', b: 'Abriendo', off: 1 },
  jugando: { t: 'Estás en el Rincón', d: 'Esta ventana descansa mientras juegas.', b: 'Jugando', off: 1 },
  sinred: { t: 'Sin conexión', d: 'Puedes abrir el juego con lo que ya tienes.', b: 'Jugar', i: 'play' },
  error: { t: 'La actualización no terminó', b: 'Reintentar' }
};
function pintar() {
  var e = ESTADOS[S.estado] || ESTADOS.comprobando, b = $('b-jugar'), d = e.d || '';
  $('titulo').textContent = e.t;
  if (S.estado === 'listo') d = 'Minecraft ' + (S.minecraft || '') + (S.fecha ? ', pack del ' + S.fecha : '');
  if (S.estado === 'actualizando') d = S.total ? S.hechos + ' de ' + S.total + ' archivos' + (S.mb ? ', faltan ' + S.mb + ' MB' : '') : (S.archivo || 'Preparando');
  if (S.estado === 'error') d = S.error || 'Revisa tu internet y vuelve a intentar.';
  $('detalle').textContent = d;
  $('barra').hidden = !e.barra; $('detalle').hidden = !d;
  var v = Math.round(S.progreso * 100); $('barra').firstElementChild.style.setProperty('--v', S.progreso); $('barra').setAttribute('aria-valuenow', v);
  b.innerHTML = e.i ? svg(e.i, 32) : ''; b.appendChild(document.createTextNode(e.b)); b.disabled = !!e.off;
  Isla.progreso(S.estado === 'actualizando' ? S.progreso : S.estado === 'error' ? Math.min(S.progreso, .9) : 1);
  Isla.dormir(S.estado === 'jugando');
  var t = $('t-version'); t.textContent = ''; var s = document.createElement('small'); s.textContent = 'Versión'; t.appendChild(s); t.appendChild(document.createTextNode(PACKS[S.version].nombre));
  $('b-version').disabled = S.estado === 'actualizando' || S.estado === 'abriendo' || S.estado === 'jugando';
  var o = $('online'), sv = S.server; o.hidden = !sv;
  if (sv) { o.className = 'ui-stat ui-stat--' + (sv.encendido ? 'success' : 'danger'); o.textContent = !sv.encendido ? 'Server apagado' : sv.jugando === 1 ? '1 en la isla' : sv.jugando + ' en la isla'; }
}
function novedades() {
  var l = $('lista'); l.textContent = '';
  $('novedades').hidden = !S.novedades.length;
  S.novedades.forEach(function (n) {
    var a = document.createElement('article');
    [['h3', n.titulo], ['p', n.texto], ['time', n.fecha]].forEach(function (p) { if (!p[1]) return; var e = document.createElement(p[0]); e.textContent = p[1]; a.appendChild(e); });
    l.appendChild(a);
  });
}
function recibir(m) {
  var antesS = JSON.stringify(S.server), antesN = S.novedades;
  Object.assign(S, m);
  if (m.pedirVersion) elegirVersion(true);
  if (S.novedades !== antesN) novedades();
  if (m.server && JSON.stringify(S.server) !== antesS) Isla.jugadores(S.server.nombres || []);
  if (m.aviso) ERDMUI.avisar(m.aviso);
  pintar();
}

// ---------- Ventanas ----------
var foco;
function abrir(titulo, cuerpo, acciones, ancha, fija) {
  foco = document.activeElement;
  var w = document.createElement('section'); w.className = 'ui-window' + (ancha ? ' ancha' : ''); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', titulo);
  w.innerHTML = '<div class="ui-window__bar"><h2 class="ui-window__title"></h2>' + (fija ? '' : '<button class="ui-window__close" aria-label="Cerrar">' + svg('close') + '</button>') + '</div><div class="ui-window__body">' + cuerpo + '</div>' + (acciones ? '<div class="ui-window__actions">' + acciones + '</div>' : '');
  w.querySelector('h2').textContent = titulo;
  $('velo').textContent = ''; $('velo').appendChild(w); $('velo').hidden = false; $('velo').dataset.fija = fija ? '1' : '';
  var c = w.querySelector('.ui-window__close'); if (c) c.onclick = cerrar;
  ERDMUI.mejorar(w); (w.querySelector('.ui-window__body button, .ui-window__body input') || w.querySelector('button')).focus({ preventScroll: true });
  return w;
}
function cerrar() { $('velo').hidden = true; $('velo').textContent = ''; if (foco) foco.focus({ preventScroll: true }); }
addEventListener('keydown', function (e) {
  if ($('velo').hidden) return;
  if (e.key === 'Escape' && !$('velo').dataset.fija) cerrar();
  if (e.key === 'Tab') { var f = $('velo').querySelectorAll('button:not(:disabled),input'), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } }
});
function elegirVersion(primera) {
  var sel = S.version;
  var w = abrir(primera ? 'Elige tu versión' : 'Versión del juego',
    '<div class="packs" role="radiogroup" aria-label="Versión">' + Object.keys(PACKS).map(function (k) { return '<button class="pack" role="radio" data-k="' + k + '" aria-checked="' + (k === sel) + '"><canvas width="140" height="66"></canvas><b>' + PACKS[k].nombre + '</b><span>' + PACKS[k].texto + '</span></button>'; }).join('') + '</div><p class="nota">Puedes cambiarla cuando quieras. Tus controles y mundos no se tocan.</p>',
    '<button class="ui-btn ui-btn--primary ui-btn--lg" id="ok"></button>', true, primera);
  function rot() { $('ok').textContent = primera ? 'Instalar ' + PACKS[sel].nombre : sel === S.version ? 'Seguir con ' + PACKS[sel].nombre : 'Cambiar a ' + PACKS[sel].nombre; } rot();
  w.querySelectorAll('.pack').forEach(function (b) {
    // Muestra: la misma isla de día, y al atardecer con sus luces
    Isla.muestra(b.querySelector('canvas').getContext('2d'), b.dataset.k === 'esencial' ? 'dia' : 'atardecer');
    b.onclick = function () { sel = b.dataset.k; w.querySelectorAll('.pack').forEach(function (o) { o.setAttribute('aria-checked', o === b); }); rot(); };
  });
  $('ok').onclick = function () { var cambio = primera || sel !== S.version; cerrar(); if (cambio) enviar({ cmd: 'version', valor: sel }); };
}
function ajustes() {
  var a = S.ajustes;
  var w = abrir('Ajustes',
    '<label class="ui-slider"><span class="ui-slider__head"><span>Memoria para Minecraft</span><span class="ui-slider__value"></span></span><input class="ui-slider__input" id="memoria" type="range" min="2" max="' + a.memoriaMax + '" value="' + a.memoria + '" data-unidad=" GB"></label>' +
    '<div class="fila"><span id="l-cerrar">Cerrar al abrir el juego</span><button class="ui-toggle" id="cerrarAl" role="switch" aria-labelledby="l-cerrar" aria-checked="' + !!a.cerrar + '"><span class="ui-toggle__state">' + (a.cerrar ? 'Sí' : 'No') + '</span><span class="ui-toggle__track"><span class="ui-toggle__knob"></span></span></button></div>',
    '<button class="ui-btn ui-btn--block" data-a="cuenta">Cambiar de cuenta</button><button class="ui-btn ui-btn--block" data-a="carpeta">Abrir la carpeta del juego</button><button class="ui-btn ui-btn--block" data-a="registro">Ver el registro de errores</button><button class="ui-btn ui-btn--danger ui-btn--block" data-a="reponer">Reponer la configuración del pack</button>');
  $('memoria').onchange = function () { a.memoria = +this.value; enviar({ cmd: 'ajuste', clave: 'memoria', valor: a.memoria }); };
  $('cerrarAl').addEventListener('ui-cambio', function (e) { a.cerrar = e.detail; enviar({ cmd: 'ajuste', clave: 'cerrar', valor: a.cerrar }); });
  w.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { b.dataset.a === 'reponer' ? reponer() : enviar({ cmd: 'accion', valor: b.dataset.a }); }; });
}
function reponer() {
  abrir('Reponer configuración', '<p>Los ajustes de los mods vuelven a como vienen en el pack. Tus mundos, controles y video se quedan igual.</p>', '<button class="ui-btn ui-btn--danger" id="si">Reponer</button><button class="ui-btn" id="no">Mejor no</button>');
  $('si').onclick = function () { cerrar(); enviar({ cmd: 'accion', valor: 'reponer' }); }; $('no').onclick = cerrar;
}

// ---------- Botones ----------
$('b-ajustes').innerHTML = '<svg class="ui-icon" viewBox="0 0 8 8" width="16" height="16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M0 1h8v1h-8zM0 6h8v1h-8zM2 0h1v3h-1zM5 5h1v3h-1zM1 0h1v3h-1zM4 5h1v3h-1z"/></svg>';
$('b-min').innerHTML = svg('minus'); $('b-cerrar').innerHTML = svg('close');
$('b-ajustes').onclick = ajustes; $('b-version').onclick = function () { elegirVersion(false); };
$('b-jugar').onclick = function () { enviar({ cmd: S.estado === 'error' ? 'reintentar' : 'jugar' }); };
$('b-min').onclick = function () { enviar({ cmd: 'ventana', valor: 'minimizar' }); }; $('b-cerrar').onclick = function () { enviar({ cmd: 'ventana', valor: 'cerrar' }); };

// ---------- Demostración (solo en navegador) ----------
var Demo = {
  reloj: 0,
  ir: function (k) {
    clearInterval(Demo.reloj); if (!$('velo').hidden) cerrar();
    if (k === 'primera') { recibir({ estado: 'comprobando' }); Isla.progreso(0, true); return elegirVersion(true); }
    if (k !== 'actualizando') { recibir({ estado: k, progreso: k === 'error' ? .62 : 1, error: 'Se cortó la descarga de Sodium. Lo que ya bajó se conserva.' }); return; }
    var n = 0, T = 166; Isla.progreso(0, true); recibir({ estado: k, progreso: 0, hechos: 0, total: T, mb: 118 });
    Demo.reloj = setInterval(function () { n = Math.min(T, n + 1 + Math.floor(Math.random() * 4)); if (n >= T) { clearInterval(Demo.reloj); return recibir({ estado: 'listo', progreso: 1 }); } recibir({ progreso: n / T, hechos: n, mb: Math.ceil(118 * (1 - n / T)) }); }, 130);
  },
  recibir: function (m) {
    if (m.cmd === 'jugar') { Demo.ir('abriendo'); Demo.reloj = setTimeout(function () { Demo.ir('jugando'); }, 2200); }
    else if (m.cmd === 'reintentar') Demo.ir('actualizando');
    else if (m.cmd === 'version') { recibir({ version: m.valor }); Demo.ir('actualizando'); }
    else if (m.cmd === 'accion') ERDMUI.avisar({ titulo: 'Solo en la app', texto: 'Aquí es una demostración.', icono: 'info', tono: 'info' });
  },
  iniciar: function () {
    var d = $('demo'); d.hidden = false; var t = document.createElement('span'); t.textContent = 'Ver estado'; d.appendChild(t);
    [['actualizando', 'Actualizando'], ['listo', 'Listo'], ['primera', 'Primera vez'], ['sinred', 'Sin internet'], ['error', 'Error'], ['jugando', 'Jugando']].forEach(function (p) { var b = document.createElement('button'); b.className = 'ui-btn ui-btn--sm'; b.textContent = p[1]; b.onclick = function () { Demo.ir(p[0]); }; d.appendChild(b); });
    t = document.createElement('span'); t.textContent = 'Hora'; d.appendChild(t);
    [['amanecer', 'Amanecer'], ['dia', 'Día'], ['atardecer', 'Atardecer'], ['noche', 'Noche']].forEach(function (p) { var b = document.createElement('button'); b.className = 'ui-btn ui-btn--sm'; b.textContent = p[1]; b.onclick = function () { Isla.hora(p[0]); }; d.appendChild(b); });
    recibir({ minecraft: '26.3', fecha: '21 de diciembre', server: { encendido: true, jugando: 5, nombres: ['Samukis', 'Magik', 'Jugador 3', 'Jugador 4', 'Jugador 5'] },
      novedades: [{ titulo: 'Minecraft 26.3', texto: 'Tu juego se actualiza solo. No tienes que instalar nada.', fecha: 'Texto de ejemplo' }, { titulo: 'Un launcher nuevo', texto: 'La isla se construye mientras baja la actualización.', fecha: 'Texto de ejemplo' }] });
    Demo.ir(location.hash.slice(1) || 'actualizando');
  }
};
Isla.iniciar($('isla'), $('nombres')); pintar(); novedades();
if (host) { host.addEventListener('message', function (e) { recibir(e.data); }); enviar({ cmd: 'listo' }); } else Demo.iniciar();
document.fonts && document.fonts.ready.then(Isla._medir);
window.Launcher = { recibir: recibir, estado: S };
})();
