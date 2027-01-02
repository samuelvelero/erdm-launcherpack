/* SOLO PARA EL CANAL DE PRUEBAS. Hace de server para la pestaña Hoy mientras la web no tiene esas rutas: todo queda en esta PC.
   launcher.py no lo incluye en la rama `launcher`. Cuando la web mande `hoy`, este archivo se borra.
   Nunca toca lo que es tuyo ni pagos: esas acciones siguen al server de verdad. */
(function () {
'use strict';
if (!window.Tienda || !window.Accesorios || !window.Hoy) return;
var K = window.Vestidor, DIA = 86400000, ultimo = null, E;
function look(x) { var l = {}; x.forEach(function (id) { var q = K.POR[id]; if (q) l[q.s] = [id, q.ini || 0]; }); return l; }
// Personajes inventados, con su skin dibujada por el launcher
var GENTE = [['Kiwi', ['cgato', 'patas', 'paloma']], ['Lulo', ['oro', 'propulsor']], ['Mora', ['lazo', 'conejitos']], ['Tuna', ['petalos', 'aretes']], ['Coco', ['plava', 'hllamas']], ['Guaba', ['pollo', 'boa']], ['Papaya', ['galaxia', 'sol']]];
var LOOKS = [['Guaba', ['tvelero', 'paja', 'lluvia']], ['Tuna', ['escafandra', 'tbuzo', 'burbujas']], ['Kiwi', ['pecera', 'cangrejo', 'tabla']], ['Mora', ['acuario', 'redondos']], ['Lulo', ['patitos', 'pamela', 'lluvia']], ['Coco', ['pipa', 'overol', 'paja']]];
function persona(x) { return { nombre: x[0], look: look(x[1]), png: Escena.pielDe(x[0]).toDataURL().split(',')[1], fino: false }; }
function leer() { try { E = JSON.parse(localStorage.getItem('hoy-pruebas')); } catch (e) {} E = E || { sellos: 0, salto: 0 }; }
function guardar() { try { localStorage.setItem('hoy-pruebas', JSON.stringify(E)); } catch (e) {} }
function ahora() { return new Date(Date.now() + E.salto * DIA); }
function dia() { var d = ahora(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DIA); }
function semana() { return Math.floor((dia() + 3) / 7); } // de lunes a domingo
// Piezas que lucen: la primera que se vea tiene que dar ganas de volver
var PRESTA = 'pulpo propulsor tele galaxia capibara czorro pecera tentaculos gatito holograma pollo dragoncito escafandra lazo kigurumi acuario calabaza cangrejo tcapi mconejo hongos hllamas pamela boa rana parlante patas tabla'.split(' ');
function prestan() { return PRESTA.map(function (i) { return K.POR[i]; }).filter(function (q) { return q && q.precio > 0; }); }
function deDia(n) { var l = prestan(); return l.length ? l[n % l.length] : null; }
var gente, looks;
function hoy() {
  var n = dia(), s = semana(), q = deDia(n), d = (n + 3) % 7, c = (Launcher.estado.cuentas || []).filter(function (x) { return x.activa; })[0] || {}, yo = c.nombre || '', v; if (!q) return null;
  if (E.semana !== s) { E.semana = s; E.mio = E.voto = E.proxima = null; } if (E.quedada && E.quedada.hasta <= n) E.quedada = null; guardar();
  gente = gente || GENTE.map(persona); looks = looks || LOOKS.map(persona);
  v = [['nutria', 'Nutria', 6], ['charro', 'Charro', 4], ['mate', 'Mate', 5]].map(function (o) { return { id: o[0], n: o[1], votos: o[2] + (E.proxima === o[0] ? 1 : 0) }; });
  return {
    prestada: { id: q.id, color: q.ini || 0, quedan: 24 - ahora().getHours() }, quedada: E.quedada, sellos: E.sellos, sellado: E.sellado === n,
    reto: { tema: 'Noche de pesca', fase: d < 5 ? 'armar' : 'votar', plazo: d < 5 ? 'el viernes' : 'el domingo', mio: E.mio, voto: E.voto, entradas: (E.mio ? [{ nombre: yo, look: E.mio, png: c.piel || Escena.pielDe(yo).toDataURL().split(',')[1], fino: !!c.fino }] : []).concat(looks) },
    votacion: { mio: E.proxima, opciones: v }, gente: gente, recientes: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return deDia(n - i).id; }),
    nota: 'Hoy está en pruebas: los looks y los votos son de ejemplo, y la prenda prestada todavía no se ve en el server.', extra: mandos
  };
}
function con(s) { s = s || {}; if (Array.isArray(s.mios)) { ultimo = s; if (!s.hoy) s.hoy = Accesorios.venta ? hoy() : null; } return s; }
function otra() { delete ultimo.hoy; return con(ultimo); }
function mandos(g, nuevo, bot) {
  var d = nuevo('section', 'h-mandos'), f = nuevo('div', 'h-fila'); d.appendChild(nuevo('h3', '', 'Para probar')); d.appendChild(nuevo('p', '', 'Hoy es ' + ahora().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }) + '. Esto solo sale en tu canal.'));
  function va(t, h) { f.appendChild(bot(t, function () { h(); guardar(); Accesorios.saldo(otra()); })); }
  va('Pasar al día siguiente', function () { E.salto++; }); va('Completar los sellos', function () { E.sellos = 7; }); va('Empezar de cero', function () { E = { sellos: 0, salto: 0 }; }); d.appendChild(f); g.appendChild(d);
}
var LOCAL = {
  sello: function () { if (E.sellado !== dia()) { E.sellado = dia(); E.sellos = Math.min(7, E.sellos + 1); } },
  quedar: function (d) { E.quedada = { id: d.id, hasta: dia() + 7 }; E.sellos = 0; }, reto: function (d) { E.mio = d.look; }, votar: function (d) { E.voto = d.nombre; }, proxima: function (d) { E.proxima = d.id; }, pedir: function (d) { E.pedidos = (E.pedidos || []).concat(d.texto).slice(-50); }
};
leer();
var saldo = Accesorios.saldo, servidor = Tienda.servidor;
Accesorios.saldo = function (s) { return saldo.call(Accesorios, con(s)); };
Tienda.servidor = function (f) { servidor(function (a, d) { if (!LOCAL[a]) return f(a, d).then(con); return new Promise(function (si, no) { if (!ultimo) return no(new Error('Vincula tu Discord primero.')); LOCAL[a](d || {}); guardar(); si(otra()); }); }); };
})();
