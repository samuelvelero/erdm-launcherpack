/* Interfaz del launcher. Habla con la app de Windows por mensajes:
     UI  -> app : {cmd:'listo'|'jugar'|'reintentar'|'version'|'ajuste'|'accion'|'ventana'|'cuenta'|'ajustes'|'juego'|'skin', ...}
     app -> UI  : {estado?, progreso?, archivo?, hechos?, total?, mb?, error?, minecraft?, fecha?, version?, ajustes?, server?, novedades?, cuentas?, juego?, recursos?, shaders?, mods?, entrar?, skinBuscada?}
   Sin app (en un navegador) corre una demostración con datos de ejemplo. */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); }, svg = ERDMUI.svg;
var host = window.chrome && window.chrome.webview;
function enviar(m) { if (host) host.postMessage(m); else Demo.recibir(m); }
var S = { estado: 'comprobando', progreso: 0, version: 'esencial', ajustes: { memoria: 4, memoriaMax: 16, cerrar: false }, server: null, novedades: [], cuentas: [], juego: null, mods: null };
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
// Fuego de alma, 8×8 en tres tonos: marca a quien está en el server
var ALMA = '<svg class="ui-icon" viewBox="0 0 8 8" width="24" height="24" aria-hidden="true" shape-rendering="crispEdges">' + ['...a....', '..aa..a.', '..aba.a.', '.abbbaa.', '.abccba.', 'abcccba.', 'abcccba.', '.abbba..'].map(function (f, y) {
  return f.split('').map(function (c, x) { return c === '.' ? '' : '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="var(--' + { a: 'hilo-2', b: 'alma', c: 'alma-luz' }[c] + ')"/>'; }).join('');
}).join('') + '</svg>';
function pintar() {
  var e = ESTADOS[S.estado] || ESTADOS.comprobando, b = $('b-jugar'), d = e.d || '';
  $('titulo').textContent = e.t;
  if (S.estado === 'listo') d = 'Minecraft ' + (S.minecraft || '') + (!S.fecha ? '' : /^[\d.]+$/.test(S.fecha) ? ', pack ' + S.fecha : ', pack del ' + S.fecha);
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
  if (sv) { o.className = 'ui-stat' + (sv.encendido ? '' : ' ui-stat--danger'); o.innerHTML = sv.encendido ? ALMA : ''; o.appendChild(document.createTextNode(!sv.encendido ? 'Server apagado' : sv.jugando === 1 ? '1 alma en la isla' : sv.jugando + ' almas en la isla')); }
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
  var antesE = S.estado, antesS = JSON.stringify(S.server), antesN = S.novedades;
  Object.assign(S, m);
  if (m.pedirVersion) elegirVersion(true);
  if (m.cuentas) { perfil(); if (abierta === 'perfiles') perfiles(!!$('velo').firstElementChild.dataset.jugar); }
  if (abierta === 'ajustes' && ('juego' in m || m.mods || (m.estado && m.estado !== antesE))) hoja();
  if (m.pedirCuenta) perfiles(true);
  if (m.skinBuscada && abierta === 'skin') $('velo').firstElementChild.poner(m.skinBuscada);
  if (S.novedades !== antesN) novedades();
  if (m.server && JSON.stringify(S.server) !== antesS) Isla.jugadores(S.server.nombres || []);
  if (m.aviso) ERDMUI.avisar(m.aviso);
  pintar();
}

// ---------- Ventanas ----------
var foco;
function abrir(titulo, cuerpo, acciones, ancha, fija) {
  if ($('velo').hidden) foco = document.activeElement; abierta = null;
  var w = document.createElement('section'); w.className = 'ui-window' + (ancha ? ' ancha' : ''); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', titulo);
  w.innerHTML = '<div class="ui-window__bar"><h2 class="ui-window__title"></h2>' + (fija ? '' : '<button class="ui-window__close" aria-label="Cerrar">' + svg('close') + '</button>') + '</div><div class="ui-window__body">' + cuerpo + '</div>' + (acciones ? '<div class="ui-window__actions">' + acciones + '</div>' : '');
  w.querySelector('h2').textContent = titulo;
  $('velo').textContent = ''; $('velo').appendChild(w); $('velo').hidden = false; $('velo').dataset.fija = fija ? '1' : '';
  var c = w.querySelector('.ui-window__close'); if (c) c.onclick = cerrar;
  ERDMUI.mejorar(w); (w.querySelector('.ui-window__body button, .ui-window__body input') || w.querySelector('button')).focus({ preventScroll: true });
  return w;
}
function cerrar() { abierta = null; $('velo').hidden = true; $('velo').textContent = ''; if (foco) foco.focus({ preventScroll: true }); }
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
  var w = abrir(S.cuentas.length ? 'Tus perfiles' : 'Agrega tu cuenta', '<div id="perfiles"></div>', '<button class="ui-btn ui-btn--block' + (S.cuentas.length ? '' : ' ui-btn--primary') + '" id="agregar">' + svg('plus') + 'Agregar cuenta de Microsoft</button>');
  abierta = 'perfiles'; w.dataset.jugar = jugar ? '1' : '';
  $('agregar').onclick = agregar; listaPerfiles();
}
// ---------- Skin ----------
var muneco = null;
function skin(c) {
  var w = abrir('Tu skin', '<div class="skin"><canvas id="muneco" tabindex="0" aria-label="Tu skin en 3D. Gírala con las flechas o arrastrando"></canvas><div class="skin__lado">' +
    '<label class="ui-btn ui-btn--block" id="elegir-img" tabindex="0" role="button">Elegir una imagen<input type="file" accept="image/png" hidden></label>' +
    '<form class="ui-field" id="buscar"><label for="quien">Copiar la skin de un jugador</label><div class="fila"><input class="ui-field__input" id="quien" maxlength="16" placeholder="Nombre" autocomplete="off" spellcheck="false"><button class="ui-btn">Buscar</button></div></form>' +
    '<div id="s-finos"></div><p class="nota" id="s-nota" role="status"></p></div></div>',
    '<button class="ui-btn ui-btn--primary ui-btn--lg" id="guardar" disabled>Guardar skin</button><button class="ui-btn" id="no">Volver</button>', true);
  abierta = 'skin'; w.dataset.id = c.id;
  muneco = window.Avatar && Avatar($('muneco')); var finos, nota = $('s-nota');
  if (!muneco) { nota.textContent = 'Tu equipo no puede mostrar 3D aquí.'; return; }
  function decir(t) { nota.textContent = t; }
  function poner(src, fino, nueva) {
    var i = new Image(); i.onload = function () {
      if (!muneco.skin(i, fino)) return decir('Esa imagen no es una skin: tiene que medir 64×64 o 64×32.');
      $('s-finos').textContent = ''; finos = interruptor($('s-finos'), 'Brazos finos', muneco.esFino, function (v) { muneco.fino(v); $('guardar').disabled = !c.microsoft; });
      if (nueva) { muneco.gesto(); $('guardar').disabled = !c.microsoft; if (c.microsoft) decir('Así te verán en el Rincón.'); }
    }; i.onerror = function () { decir('No se pudo leer esa imagen.'); }; i.src = src;
  }
  w.poner = function (m) { if (m.error) decir(m.error); else poner('data:image/png;base64,' + m.png, m.fino, true); };
  function archivo(f) { if (f) { var l = new FileReader(); l.onload = function () { poner(l.result, null, true); }; l.readAsDataURL(f); } }
  decir(!c.microsoft ? 'Para usar una imagen propia necesitas una cuenta de Microsoft. En el server puedes escribir /skin set y un nombre.' : c.skinPendiente ? 'Tu skin nueva se aplica cuando pulses Jugar.' : 'Arrastra para girar. También puedes soltar una imagen aquí.');
  if (c.piel) poner('data:image/png;base64,' + c.piel, c.fino);
  var el = $('elegir-img'); el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.querySelector('input').click(); } };
  el.querySelector('input').onchange = function () { archivo(this.files[0]); this.value = ''; };
  w.addEventListener('dragover', function (e) { e.preventDefault(); }); w.addEventListener('drop', function (e) { e.preventDefault(); archivo(e.dataTransfer.files[0]); });
  $('buscar').onsubmit = function (e) { e.preventDefault(); var q = $('quien').value.trim(); if (!/^\w{2,16}$/.test(q)) return decir('Escribe el nombre exacto del jugador.'); decir('Buscando a ' + q); enviar({ cmd: 'skin', clave: 'buscar', valor: q }); };
  $('guardar').onclick = function () { enviar({ cmd: 'skin', clave: 'guardar', id: c.id, valor: muneco.png(), fino: muneco.esFino }); perfiles(); };
  $('no').onclick = function () { perfiles(); };
}
function listaPerfiles() {
  var l = $('perfiles'), act = activa(); if (!l) return; l.textContent = '';
  if (!S.cuentas.length) { l.appendChild(nuevo('p', '', 'Para jugar necesitas entrar una vez con tu cuenta de Microsoft. Después eliges tu perfil aquí.')); return; }
  var jugar = l.closest('.ui-window').dataset.jugar;
  if (jugar && !act) l.appendChild(nuevo('p', '', '¿Con cuál juegas?'));
  S.cuentas.forEach(function (c) {
    var f = nuevo('div', 'perfil'), b = nuevo('button', 'perfil__elegir'), q = nuevo('button', 'ui-btn ui-btn--icon ui-btn--sm');
    b.setAttribute('aria-pressed', c === act); b.appendChild(cara(c)); b.appendChild(nuevo('span', '', c.nombre)); if (c === act) b.insertAdjacentHTML('beforeend', svg('check'));
    b.onclick = function () { if (c !== act) enviar({ cmd: 'cuenta', clave: 'elegir', valor: c.id }); if (jugar) { cerrar(); enviar({ cmd: 'jugar' }); } };
    q.innerHTML = svg('close'); q.setAttribute('aria-label', 'Quitar ' + c.nombre); q.title = 'Quitar'; q.onclick = function () { quitar(c); };
    f.appendChild(b); f.appendChild(q); l.appendChild(f);
  });
  if (act && !jugar) { if (act.skinPendiente) l.appendChild(nuevo('p', 'nota', 'Tu skin nueva se aplica cuando pulses Jugar.')); boton(l, 'Cambiar skin', function () { skin(act); }); }
}
function agregar() {
  abrir('Agregar cuenta', '<ol class="pasos"><li>Se abre Prism, el programa que guarda tu cuenta.</li><li>Arriba a la derecha entra a Cuentas y luego a Administrar cuentas.</li><li>Pulsa Agregar Microsoft y sigue los pasos.</li><li>Cierra Prism. Tu perfil aparece aquí solo.</li></ol>', '<button class="ui-btn ui-btn--primary" id="si">Abrir Prism</button><button class="ui-btn" id="no">Volver</button>');
  $('si').onclick = function () { enviar({ cmd: 'cuenta', clave: 'agregar' }); perfiles(); }; $('no').onclick = function () { perfiles(); };
}
function quitar(c) {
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
function hoja() {
  var p = $('hoja'); if (!p) return; var y = p.scrollTop, a = S.ajustes, j = S.juego, dentro, libre = S.estado !== 'jugando' && S.estado !== 'abriendo' && S.estado !== 'actualizando'; p.textContent = '';
  function opcion(id) { return function (v) { j[id] = v; juego('opcion', id, v); }; }
  function nota(t) { p.appendChild(nuevo('p', 'nota', t)); }
  if (tab !== 'launcher' && !libre) nota(S.estado === 'actualizando' ? 'Podrás cambiar esto cuando termine la actualización.' : 'Cierra Minecraft para cambiar esto.');
  else if (/juego|video|sonido/.test(tab) && !j) nota('El resto aparece aquí después de abrir Minecraft por primera vez.');
  dentro = nuevo('div', 'hoja'); dentro.inert = tab !== 'launcher' && !libre; p.appendChild(dentro);
  if (tab === 'juego') {
    slider(dentro, 'Memoria para Minecraft', 'memoria', 2, a.memoriaMax, 1, ' GB', a.memoria, function (v) { a.memoria = v; enviar({ cmd: 'ajuste', clave: 'memoria', valor: v }); });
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
    if (!S.mods) dentro.appendChild(nuevo('p', 'nota', 'Leyendo tus mods')); else [[true, 'Tuyos'], [false, 'Del pack']].forEach(function (g) {
      var l = S.mods.filter(function (m) { return m.tuyo === g[0]; }); if (!l.length) return; dentro.appendChild(nuevo('h3', '', g[1]));
      l.forEach(function (m) { var b = interruptor(dentro, m.nombre, m.activo, function (v) { m.activo = v; juego('mod', m.id, v); }, m.pausa ? 'En pausa: no sirve en esta versión o ya viene en el pack' : ''); b.disabled = !!m.pausa; });
    });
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
    interruptor(dentro, 'Cerrar al abrir el juego', a.cerrar, function (v) { a.cerrar = v; enviar({ cmd: 'ajuste', clave: 'cerrar', valor: v }); });
    [['capturas', 'Ver mis capturas'], ['respaldo', 'Respaldar mis mundos'], ['carpeta', 'Abrir la carpeta del juego'], ['registro', 'Ver el registro de errores']].forEach(function (x) { boton(dentro, x[1], function () { enviar({ cmd: 'accion', valor: x[0] }); }); });
    boton(dentro, 'Reponer la configuración del pack', reponer, true);
  }
  p.scrollTop = y;
}
function reponer() {
  abrir('Reponer configuración', '<p>Los ajustes de los mods vuelven a como vienen en el pack. Tus mundos, controles y video se quedan igual.</p>', '<button class="ui-btn ui-btn--danger" id="si">Reponer</button><button class="ui-btn" id="no">Mejor no</button>');
  $('si').onclick = function () { cerrar(); enviar({ cmd: 'accion', valor: 'reponer' }); }; $('no').onclick = cerrar;
}

// ---------- Botones ----------
$('b-ajustes').innerHTML = '<svg class="ui-icon" viewBox="0 0 8 8" width="16" height="16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M0 1h8v1h-8zM0 6h8v1h-8zM2 0h1v3h-1zM5 5h1v3h-1zM1 0h1v3h-1zM4 5h1v3h-1z"/></svg>';
$('b-min').innerHTML = svg('minus'); $('b-cerrar').innerHTML = svg('close');
$('b-ajustes').onclick = ajustes; $('b-perfil').onclick = function () { perfiles(); }; $('b-version').onclick = function () { elegirVersion(false); };
$('b-jugar').onclick = function () { enviar({ cmd: S.estado === 'error' ? 'reintentar' : 'jugar' }); };
$('b-min').onclick = function () { enviar({ cmd: 'ventana', valor: 'minimizar' }); }; $('b-cerrar').onclick = function () { enviar({ cmd: 'ventana', valor: 'cerrar' }); };

// ---------- Demostración (solo en navegador) ----------
var Demo = {
  piel: function () { // una skin inventada, sin arte de nadie
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
    function r(k, a, b, w, h) { x.fillStyle = k; x.fillRect(a, b, w, h); }
    r('#c98f68', 0, 0, 32, 16); r('#3a2418', 8, 0, 8, 8); r('#3a2418', 0, 8, 32, 3); r('#3a2418', 24, 8, 8, 6); r('#fff', 9, 12, 1, 1); r('#fff', 14, 12, 1, 1); r('#2f6f4f', 10, 12, 1, 1); r('#2f6f4f', 13, 12, 1, 1); r('#8f5a3d', 11, 14, 2, 1);
    r('#2b8f86', 16, 16, 24, 16); r('#1f6d66', 16, 29, 24, 3); r('#f2b01e', 23, 20, 2, 9);
    [[40, 16], [32, 48]].forEach(function (p) { r('#2b8f86', p[0], p[1], 16, 10); r('#c98f68', p[0], p[1] + 10, 16, 6); r('#c98f68', p[0] + 8, p[1], 4, 4); });
    [[0, 16], [16, 48]].forEach(function (p) { r('#35415f', p[0], p[1], 16, 13); r('#23242b', p[0], p[1] + 13, 16, 3); r('#23242b', p[0] + 8, p[1], 4, 4); });
    r('#e2574c', 32, 8, 32, 2); r('#e2574c', 40, 0, 8, 8); r('#b8433a', 40, 9, 8, 1);
    return c.toDataURL().split(',')[1];
  },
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
    else if (m.cmd === 'skin' && m.clave === 'buscar') recibir({ skinBuscada: { error: 'Buscar jugadores solo funciona en la app.' } });
    else if (m.cmd === 'skin') recibir({ cuentas: S.cuentas.map(function (c) { return c.id === m.id ? Object.assign({}, c, { piel: m.valor, fino: m.fino }) : c; }), aviso: { titulo: 'Skin guardada', texto: 'Se verá la próxima vez que entres.', icono: 'check', tono: 'success' } });
    else if (m.cmd === 'cuenta' && m.clave !== 'agregar') recibir({ cuentas: S.cuentas.filter(function (c) { return m.clave !== 'quitar' || c.id !== m.valor; }).map(function (c) { return { id: c.id, nombre: c.nombre, piel: c.piel, fino: c.fino, microsoft: c.microsoft, activa: m.clave === 'elegir' ? c.id === m.valor : c.activa }; }) });
    else if (m.cmd === 'accion' || m.cmd === 'cuenta') ERDMUI.avisar({ titulo: 'Solo en la app', texto: 'Aquí es una demostración.', icono: 'info', tono: 'info' });
  },
  iniciar: function () {
    var d = $('demo'); d.hidden = false; var t = document.createElement('span'); t.textContent = 'Ver estado'; d.appendChild(t);
    [['actualizando', 'Actualizando'], ['listo', 'Listo'], ['primera', 'Primera vez'], ['sinred', 'Sin internet'], ['error', 'Error'], ['jugando', 'Jugando']].forEach(function (p) { var b = document.createElement('button'); b.className = 'ui-btn ui-btn--sm'; b.textContent = p[1]; b.onclick = function () { Demo.ir(p[0]); }; d.appendChild(b); });
    t = document.createElement('span'); t.textContent = 'Hora'; d.appendChild(t);
    [['amanecer', 'Amanecer'], ['dia', 'Día'], ['atardecer', 'Atardecer'], ['noche', 'Noche']].forEach(function (p) { var b = document.createElement('button'); b.className = 'ui-btn ui-btn--sm'; b.textContent = p[1]; b.onclick = function () { Isla.hora(p[0]); }; d.appendChild(b); });
    var mod = function (n, tuyo, off, pausa) { return { id: n, nombre: n, activo: !off, tuyo: !!tuyo, pausa: !!pausa }; };
    recibir({ cuentas: [{ id: '1', nombre: 'Samukis', activa: true, microsoft: true, piel: Demo.piel() }, { id: '2', nombre: 'Invitado', activa: false, microsoft: false }], entrar: true,
      juego: { pantalla: false, distancia: 12, fov: 70, interfaz: 0, fps: 260, vsync: true, volumen: 80, musica: 40, sensibilidad: 100, idioma: 'es_mx' },
      mods: [mod('Mi minimapa', 1), mod('Mod antiguo', 1, 1, 1), mod('Iris'), mod('ItemSwapper'), mod('Mouse Tweaks'), mod('PingWheel'), mod('Sodium'), mod('Zoomify', 0, 1)],
      shaders: { actual: '', lista: [{ id: 'a', nombre: 'Shader de ejemplo' }] }, recursos: [{ id: 'r', nombre: 'Texturas de ejemplo', activo: true }] });
    recibir({ minecraft: '26.3', fecha: '21 de diciembre', server: { encendido: true, jugando: 5, nombres: ['Samukis', 'Magik', 'Jugador 3', 'Jugador 4', 'Jugador 5'] },
      novedades: [{ titulo: 'Minecraft 26.3', texto: 'Tu juego se actualiza solo. No tienes que instalar nada.', fecha: 'Texto de ejemplo' }, { titulo: 'Un launcher nuevo', texto: 'La isla se construye mientras baja la actualización.', fecha: 'Texto de ejemplo' }] });
    Demo.ir(location.hash.slice(1) || 'actualizando');
  }
};
Isla.iniciar($('isla'), $('nombres')); pintar(); novedades(); perfil();
if (host) { host.addEventListener('message', function (e) { recibir(e.data); }); enviar({ cmd: 'listo' }); } else Demo.iniciar();
document.fonts && document.fonts.ready.then(Isla._medir);
window.Launcher = { recibir: recibir, estado: S };
})();
