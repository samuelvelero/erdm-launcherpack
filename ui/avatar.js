/* Avatar 3D del launcher: el mismo muñeco de la webapp (piezas, UV y pose de reposo), en WebGL sin librerías
   para que funcione sin internet.
     var a = Avatar(canvas); a.skin(imagen, fino?) -> bool; a.fino(bool); a.gesto(); a.apagar(); a.png(); a.esFino */
(function () {
'use strict';
var VS = 'attribute vec3 p,n;attribute vec2 u;uniform mat4 m,v;varying vec2 t;varying float l;void main(){vec3 w=normalize(mat3(m)*n);l=.62+.2*w.y+.3*max(0.,dot(w,normalize(vec3(-.45,.5,.75))));t=u;gl_Position=v*m*vec4(p,1.);}';
var FS = 'precision mediump float;uniform sampler2D s;uniform float capa;varying vec2 t;varying float l;void main(){vec4 c=texture2D(s,t);if(capa>.5&&c.a<.1)discard;gl_FragColor=vec4(min(c.rgb*l,1.),1.);}';

// ---------- Matrices 4×4 por columnas ----------
function por(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var f = 0; f < 4; f++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + f] * b[c * 4 + k]; o[c * 4 + f] = s; } return o; }
function mover(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
function girar(e, a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array(e === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : e === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
function lente(fov, asp, n, f) { var t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }

// Caja con las seis caras donde las pone Minecraft en la skin; g la infla (segunda capa)
function caja(w, h, d, u, v, g, tam) {
  var x = w / 2 + g, y = h / 2 + g, z = d / 2 + g, o = [];
  function cara(n, a, b, c, e, x1, y1, x2, y2) { // a, b arriba; c, e abajo
    // Un pelo hacia dentro: en el borde, el suavizado tomaría el píxel vecino de la skin
    var e1 = x2 > x1 ? .02 : -.02, e2 = y2 > y1 ? .02 : -.02; x1 += e1; x2 -= e1; y1 += e2; y2 -= e2;
    [[a, x1, y1], [c, x1, y2], [b, x2, y1], [b, x2, y1], [c, x1, y2], [e, x2, y2]].forEach(function (q) { o.push(q[0][0], q[0][1], q[0][2], n[0], n[1], n[2], q[1] / tam, q[2] / tam); });
  }
  cara([1, 0, 0], [x, y, z], [x, y, -z], [x, -y, z], [x, -y, -z], u + d + w, v + d, u + d + w + d, v + d + h);
  cara([-1, 0, 0], [-x, y, -z], [-x, y, z], [-x, -y, -z], [-x, -y, z], u, v + d, u + d, v + d + h);
  cara([0, 1, 0], [-x, y, -z], [x, y, -z], [-x, y, z], [x, y, z], u + d, v, u + d + w, v + d);
  cara([0, -1, 0], [-x, -y, z], [x, -y, z], [-x, -y, -z], [x, -y, -z], u + d + w, v + d, u + d + w + w, v);
  cara([0, 0, 1], [-x, y, z], [x, y, z], [-x, -y, z], [x, -y, z], u + d, v + d, u + d + w, v + d + h);
  cara([0, 0, -1], [x, y, -z], [-x, y, -z], [x, -y, -z], [-x, -y, -z], u + d + w + d, v + d, u + d + w + d + w, v + d + h);
  return o;
}
// Las de 64×32 pasan a 64×64 copiando brazo y pierna en espejo, como hace el juego
function normalizar(lienzo, img) {
  var x = lienzo.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 64, 64); x.drawImage(img, 0, 0);
  if (img.height !== 32) return;
  function cp(sx, sy, w, h, dx, dy) { x.save(); x.translate(dx + w, dy); x.scale(-1, 1); x.drawImage(lienzo, sx, sy, w, h, 0, 0, w, h); x.restore(); }
  [[0, 16], [40, 32]].forEach(function (p) { var o = p[0], d = p[1]; cp(o + 4, 16, 4, 4, d + 4, 48); cp(o + 8, 16, 4, 4, d + 8, 48); cp(o, 20, 4, 12, d + 8, 52); cp(o + 4, 20, 4, 12, d + 4, 52); cp(o + 8, 20, 4, 12, d, 52); cp(o + 12, 20, 4, 12, d + 12, 52); });
  var d = x.getImageData(32, 0, 32, 16).data, hueco = false; for (var i = 3; i < d.length; i += 4) if (d[i] < 255) { hueco = true; break; }
  if (!hueco) x.clearRect(32, 0, 32, 16);
}
function esFina(lienzo) { var d = lienzo.getContext('2d').getImageData(54, 20, 2, 12).data; for (var i = 3; i < d.length; i += 4) if (d[i]) return false; return true; }
// Bloque de pasto dibujado a mano, píxel a píxel
function pasto() {
  var c = document.createElement('canvas'), x = c.getContext('2d'), s = 7; c.width = c.height = 64;
  function azar() { s = (s * 16807) % 2147483647; return s / 2147483647; }
  function px(i, j, l) { x.fillStyle = l[Math.floor(azar() * l.length)]; x.fillRect(i, j, 1, 1); }
  var V = ['#6fae45', '#79b94c', '#66a23f', '#82c354'], T = ['#866043', '#79553a', '#966c4a', '#6b4a32'];
  for (var i = 0; i < 64; i++) for (var j = 0; j < 32; j++) px(i, j, j < 16 && i >= 16 && i < 32 ? V : j < 16 ? T : j < 19 || (j === 19 && azar() < .5) ? V : T);
  return c;
}

window.Avatar = function (canvas) {
  var gl = canvas.getContext('webgl', { antialias: true, alpha: true }); if (!gl) return null;
  var pr = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(pr, s); });
  gl.linkProgram(pr); gl.useProgram(pr); gl.enable(gl.DEPTH_TEST);
  var U = {}; ['m', 'v', 's', 'capa'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
  var lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 64;
  function textura(c) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); return t; }
  var tSkin = textura(lienzo), tPasto = textura(pasto()), buf = gl.createBuffer(), trozos = {}, fino = false;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); [['p', 3, 0], ['n', 3, 12], ['u', 2, 24]].forEach(function (a) { var l = gl.getAttribLocation(pr, a[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, 32, a[2]); });
  function armar() {
    var todo = [], w = fino ? 3 : 4; trozos = {};
    function pieza(k, a, h, d, b, c, g) { [[b, 0], [c, g]].forEach(function (q, i) { trozos[k + i] = todo.length / 8; todo = todo.concat(caja(a, h, d, q[0][0], q[0][1], q[1], 64)); }); }
    pieza('to', 8, 12, 4, [16, 16], [16, 32], .25); pieza('ca', 8, 8, 8, [0, 0], [32, 0], .5);
    pieza('bD', w, 12, 4, [40, 16], [40, 32], .25); pieza('bI', w, 12, 4, [32, 48], [48, 48], .25);
    pieza('pD', 4, 12, 4, [0, 16], [0, 32], .25); pieza('pI', 4, 12, 4, [16, 48], [0, 48], .25);
    trozos.suelo = todo.length / 8; todo = todo.concat(caja(16, 16, 16, 0, 0, 0, 64));
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(todo), gl.STATIC_DRAW);
  }
  armar();
  var rumbo = .45, inercia = 0, tomado = null, t0 = performance.now(), antes = t0, saluda = 9, vivo = true, quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function cuadro(ahora) {
    if (!vivo) return; if (!canvas.isConnected) { vivo = false; var e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); return; }
    requestAnimationFrame(cuadro);
    var dt = Math.min(.05, (ahora - antes) / 1000), t = quieto ? 0 : (ahora - t0) / 1000; antes = ahora; saluda += dt;
    if (!tomado) { rumbo += inercia * dt; inercia *= Math.exp(-dt * 4); }
    var an = canvas.clientWidth * devicePixelRatio | 0, al = canvas.clientHeight * devicePixelRatio | 0; if (canvas.width !== an || canvas.height !== al) { canvas.width = an; canvas.height = al; }
    gl.viewport(0, 0, an, al); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.v, false, por(por(lente(.5, an / al, 10, 300), mover(0, -13.5, -86)), girar('x', .2)));
    // Reposo de la webapp: respira y mueve apenas los brazos. Al cambiar de skin, saluda
    var resp = Math.cos(t * 1.8) * .05 + .05, va = Math.sin(t * 1.34) * .05, s = quieto ? 0 : Math.max(0, Math.min(1, Math.min(saluda * 5, (1.9 - saluda) * 5)));
    var base = girar('y', rumbo), torso = por(base, mover(0, 12, 0));
    function pinta(k, m) { gl.uniformMatrix4fv(U.m, false, m); for (var i = 0; i < 2; i++) { gl.uniform1f(U.capa, i); gl.drawArrays(gl.TRIANGLES, trozos[k + i], 36); } }
    gl.bindTexture(gl.TEXTURE_2D, tPasto); gl.uniform1f(U.capa, 0); gl.uniformMatrix4fv(U.m, false, por(base, mover(0, -8, 0))); gl.drawArrays(gl.TRIANGLES, trozos.suelo, 36);
    gl.bindTexture(gl.TEXTURE_2D, tSkin);
    pinta('to', por(torso, mover(0, 6, 0)));
    pinta('ca', por(por(por(por(torso, mover(0, 12, 0)), girar('y', Math.sin(t * .53) * .25)), girar('x', Math.sin(t * .37) * .08)), mover(0, 4, 0)));
    var ex = fino ? .5 : 1;
    pinta('bD', por(por(por(por(torso, mover(-5, 10, 0)), girar('x', va * (1 - s))), girar('z', -resp * (1 - s) + s * (-2.6 + Math.sin(saluda * 9) * .35))), mover(-ex, -4, 0)));
    pinta('bI', por(por(por(por(torso, mover(5, 10, 0)), girar('x', -va)), girar('z', resp)), mover(ex, -4, 0)));
    pinta('pD', por(base, mover(-1.9, 6, 0))); pinta('pI', por(base, mover(1.9, 6, 0)));
  }
  requestAnimationFrame(cuadro);
  canvas.addEventListener('pointerdown', function (e) { tomado = e.clientX; inercia = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function (e) { if (tomado === null) return; var d = (e.clientX - tomado) * .012; tomado = e.clientX; rumbo += d; inercia = d * 40; });
  ['pointerup', 'pointercancel'].forEach(function (k) { canvas.addEventListener(k, function () { tomado = null; }); });
  canvas.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') rumbo -= .3; if (e.key === 'ArrowRight') rumbo += .3; });
  var a = {
    esFino: false,
    skin: function (img, f) { if (img.width !== 64 || (img.height !== 64 && img.height !== 32)) return false; normalizar(lienzo, img); a.fino(f == null ? esFina(lienzo) : !!f); gl.bindTexture(gl.TEXTURE_2D, tSkin); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lienzo); return true; },
    fino: function (f) { a.esFino = fino = f; armar(); },
    gesto: function () { saluda = 0; },
    png: function () { return lienzo.toDataURL('image/png').split(',')[1]; }
  };
  return a;
};
})();
