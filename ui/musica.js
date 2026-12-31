/* La música del launcher. Dos mezclas de la misma canción, del mismo largo, suenan a la vez: una modesta (portada) y otra
   animada (Personalizar); cambiar de pantalla solo cruza el volumen. Cuando arranca Minecraft no se desvanece: en el
   siguiente pulso termina con un cierre corto. */
window.Musica = (function () {
'use strict';
var PULSO = 60 / 71 / 2, NIVELES = [1, .45, 0], NOMBRES = ['alta', 'baja', 'apagada'];
var nivel = 0, ctx, salida, buf = {}, suenan = null, t0 = 0, tienda = false, jugando = false, boton = null;
try { nivel = Math.max(0, Math.min(2, +localStorage.getItem('erdm-musica') || 0)); } catch (e) { }

function icono() {
  var ondas = nivel === 0 ? 'M4 2h1v1h-1zM5 3h1v2h-1zM4 5h1v1h-1zM6 1h1v1h-1zM7 2h1v4h-1zM6 6h1v1h-1z'
    : nivel === 1 ? 'M4 2h1v1h-1zM5 3h1v2h-1zM4 5h1v1h-1z' : 'M5 2h1v1h-1zM7 2h1v1h-1zM6 3h1v2h-1zM5 5h1v1h-1zM7 5h1v1h-1z';
  return '<svg class="ui-icon" viewBox="0 0 8 8" width="24" height="24" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M0 3h1v2h-1zM1 3h1v2h-1zM2 2h1v4h-1zM3 1h1v6h-1z' + ondas + '"/></svg>';
}
function pintar() {
  if (!boton) return;
  boton.innerHTML = icono(); boton.title = 'Música ' + NOMBRES[nivel]; boton.setAttribute('aria-label', boton.title + '. Cambiar el volumen');
}
function ir(param, v, seg) {
  var t = ctx.currentTime, desde = param.value; param.cancelScheduledValues(0); param.setValueAtTime(desde, t); param.linearRampToValueAtTime(v, t + seg);
}
function fuente(b, destino, bucle, cuando) {
  var f = ctx.createBufferSource(); f.buffer = b; f.loop = bucle; f.connect(destino); f.start(cuando); return f;
}
function empezar() {
  if (suenan || jugando || !buf.modesta || !buf.tienda) return;
  t0 = ctx.currentTime + .05; suenan = {};
  ['modesta', 'tienda'].forEach(function (n) {
    var g = ctx.createGain(); g.gain.value = (n === 'tienda') === tienda ? 1 : 0; g.connect(salida);
    suenan[n] = { g: g, f: fuente(buf[n], g, true, t0) };
  });
}
function terminar() {
  if (!suenan) return;
  var corte = t0 + Math.ceil(Math.max(0, ctx.currentTime + .03 - t0) / PULSO) * PULSO, s = suenan; suenan = null;
  Object.keys(s).forEach(function (n) {
    var p = s[n].g.gain, v = p.value; p.cancelScheduledValues(0); p.setValueAtTime(v, ctx.currentTime); p.setValueAtTime(v, corte - .025); p.linearRampToValueAtTime(0, corte); s[n].f.stop(corte + .01);
  });
  if (buf.cierre) { var g = ctx.createGain(); g.gain.value = tienda ? 1 : .65; g.connect(salida); fuente(buf.cierre, g, false, corte); }
}
function cruzar(v) {
  if (v === tienda) return; tienda = v;
  if (!suenan) return;
  var t = ctx.currentTime, curva = function (desde, hasta) { var c = new Float32Array(32), i; for (i = 0; i < 32; i++) { var x = i / 31; c[i] = hasta > desde ? desde + (hasta - desde) * Math.sin(x * Math.PI / 2) : hasta + (desde - hasta) * Math.cos(x * Math.PI / 2); } return c; };
  ['modesta', 'tienda'].forEach(function (n) {
    var p = suenan[n].g.gain, desde = p.value, hasta = (n === 'tienda') === tienda ? 1 : 0;
    p.cancelScheduledValues(0); p.setValueCurveAtTime(curva(desde, hasta), t, 1.2);
  });
}
function despertar() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

function iniciar() {
  var app = document.getElementById('app'), Audio = window.AudioContext;
  boton = document.getElementById('b-musica');
  if (!Audio || !boton) return;
  ctx = new Audio(); salida = ctx.createGain(); salida.gain.value = NIVELES[nivel]; salida.connect(ctx.destination);
  boton.hidden = false; pintar();
  boton.onclick = function () {
    nivel = (nivel + 1) % NIVELES.length; try { localStorage.setItem('erdm-musica', nivel); } catch (e) { }
    despertar(); ir(salida.gain, NIVELES[nivel], .15); pintar();
  };
  // Si el navegador no deja sonar solo, arranca con el primer gesto
  document.addEventListener('pointerdown', despertar, true); document.addEventListener('keydown', despertar, true);
  new MutationObserver(function () { cruzar(app.classList.contains('vistiendo')); }).observe(app, { attributes: true, attributeFilter: ['class'] });
  Promise.all(['modesta', 'tienda', 'cierre'].map(function (n) {
    return fetch('menu-' + n + '.ogg').then(function (r) { return r.arrayBuffer(); }).then(function (a) { return ctx.decodeAudioData(a); }).then(function (b) { buf[n] = b; });
  })).then(empezar).catch(function () { boton.hidden = true; }); // sin audio no hay botón
}
iniciar();
return {
  despertar: despertar,
  estado: function (e) {
    var antes = jugando; jugando = e === 'jugando';
    if (!ctx) return;
    if (jugando && !antes) terminar(); else if (!jugando && antes) empezar();
  }
};
})();
