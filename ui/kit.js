/* @ds-bundle: {"format":4,"namespace":"ERDMUI","components":[{"name":"Button"},{"name":"Icon"},{"name":"Window"},{"name":"Panel"},{"name":"Slot"},{"name":"Toggle"},{"name":"Checkbox"},{"name":"Slider"},{"name":"Bar"},{"name":"Field"},{"name":"Tabs"},{"name":"Cycle"},{"name":"Toast"},{"name":"Tooltip"},{"name":"Badge"},{"name":"Key"},{"name":"Stat"}]} */
(function () {
  'use strict';
  var W = window;
  var NS = W.ERDMUI = W.ERDMUI || {};

  // ---------- Íconos de 8×8 píxeles (1 = relleno, color = currentColor) ----------
  var ICONOS = {
    close: ['11000011', '11100111', '01111110', '00111100', '00111100', '01111110', '11100111', '11000011'],
    check: ['00000000', '00000011', '00000111', '00001110', '11011100', '11111000', '01110000', '00100000'],
    play: ['01000000', '01100000', '01110000', '01111000', '01111000', '01110000', '01100000', '01000000'],
    back: ['00000010', '00000110', '00001110', '00011110', '00011110', '00001110', '00000110', '00000010'],
    plus: ['00011000', '00011000', '00011000', '11111111', '11111111', '00011000', '00011000', '00011000'],
    minus: ['00000000', '00000000', '00000000', '11111111', '11111111', '00000000', '00000000', '00000000'],
    pause: ['00000000', '01100110', '01100110', '01100110', '01100110', '01100110', '01100110', '00000000'],
    star: ['00011000', '00011000', '11111111', '01111110', '00111100', '01111110', '01100110', '11000011'],
    heart: ['01100110', '11111111', '11111111', '11111111', '01111110', '00111100', '00011000', '00000000'],
    coin: ['00111100', '01111110', '11100111', '11011111', '11011111', '11100111', '01111110', '00111100'],
    clock: ['00111100', '01000010', '10010001', '10010001', '10011101', '10000001', '01000010', '00111100'],
    lock: ['00111100', '01000010', '01000010', '11111111', '11100111', '11100111', '11111111', '11111111'],
    info: ['00011000', '00011000', '00000000', '00111000', '00011000', '00011000', '00011000', '00111100'],
    sound: ['00000100', '00001100', '11111100', '11111101', '11111101', '11111100', '00001100', '00000100'],
    trophy: ['11111111', '10111101', '10111101', '01111110', '00111100', '00011000', '00111100', '01111110']
  };
  var caminos = {};
  function camino(nombre) {
    if (caminos[nombre]) return caminos[nombre];
    var b = ICONOS[nombre] || ICONOS.info, d = '';
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) if (b[y].charAt(x) === '1') d += 'M' + x + ' ' + y + 'h1v1h-1z';
    return (caminos[nombre] = d);
  }
  NS.iconos = Object.keys(ICONOS);
  // Para páginas sin React: el SVG del ícono como texto.
  NS.svg = function (nombre, tam) {
    tam = tam || 16;
    return '<svg class="ui-icon" viewBox="0 0 8 8" width="' + tam + '" height="' + tam + '" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="' + camino(nombre) + '"/></svg>';
  };

  // ---------- Ayudas sin React, para los minijuegos ----------
  // NS.mejorar(raíz): da vida a lo que se escribió con las clases a mano.
  NS.mejorar = function (raiz) {
    raiz = raiz || document;
    Array.prototype.forEach.call(raiz.querySelectorAll('.ui-toggle[role="switch"]'), function (b) {
      if (b._ui) return; b._ui = 1;
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-checked') !== 'true';
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        var s = b.querySelector('.ui-toggle__state'); if (s) s.textContent = on ? 'Sí' : 'No';
        b.dispatchEvent(new CustomEvent('ui-cambio', { bubbles: true, detail: on }));
      });
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('.ui-slider__input'), function (r) {
      if (r._ui) return; r._ui = 1;
      var pintar = function () {
        var min = +r.min || 0, max = r.max === '' ? 100 : +r.max;
        r.style.setProperty('--fill', ((r.value - min) / (max - min || 1)) * 100 + '%');
        var out = r.closest('.ui-slider') && r.closest('.ui-slider').querySelector('.ui-slider__value');
        if (out) out.textContent = r.value + (r.dataset.unidad || '');
      };
      r.addEventListener('input', pintar); pintar();
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-ui-cycle]'), function (b) {
      if (b._ui) return; b._ui = 1;
      var ops = b.getAttribute('data-ui-cycle').split('|');
      b.addEventListener('click', function () {
        var v = b.querySelector('.ui-cycle__value'), i = (ops.indexOf(v.textContent) + 1) % ops.length;
        v.textContent = ops[i];
        b.dispatchEvent(new CustomEvent('ui-cambio', { bubbles: true, detail: ops[i] }));
      });
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('.ui-tabs[role="tablist"]'), function (t) {
      if (t._ui) return; t._ui = 1;
      t.addEventListener('click', function (e) {
        var b = e.target.closest('.ui-tab'); if (!b) return;
        Array.prototype.forEach.call(t.querySelectorAll('.ui-tab'), function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        t.dispatchEvent(new CustomEvent('ui-cambio', { bubbles: true, detail: b.dataset.id || b.textContent }));
      });
    });
  };
  // NS.avisar({titulo, texto, icono, tono, ms}): aviso arriba a la derecha que se va solo.
  NS.avisar = function (o) {
    o = o || {};
    var pila = document.querySelector('.ui-toasts');
    if (!pila) { pila = document.createElement('div'); pila.className = 'ui-toasts'; pila.setAttribute('role', 'status'); document.body.appendChild(pila); }
    var el = document.createElement('div');
    el.className = 'ui-toast' + (o.tono ? ' ui-toast--' + o.tono : '');
    var casilla = document.createElement('span'); casilla.className = 'ui-slot'; casilla.innerHTML = NS.svg(o.icono || 'star', 24);
    var txt = document.createElement('span');
    var t1 = document.createElement('span'); t1.className = 'ui-toast__title'; t1.textContent = o.titulo || '';
    var t2 = document.createElement('span'); t2.className = 'ui-toast__text'; t2.textContent = o.texto || '';
    txt.appendChild(t1); txt.appendChild(t2); el.appendChild(casilla); el.appendChild(txt); pila.appendChild(el);
    setTimeout(function () { el.remove(); }, o.ms || 4000);
    return el;
  };

  // ---------- Componentes React (la pizarra y los prototipos) ----------
  var R = W.React;
  if (!R) return;
  var h = R.createElement;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }
  function sin(p, claves) { var o = {}; for (var k in p) if (claves.indexOf(k) < 0) o[k] = p[k]; return o; }
  function usarValor(controlado, inicial, alCambiar) {
    var st = R.useState(inicial), local = st[0], fijar = st[1];
    var valor = controlado !== undefined ? controlado : local;
    return [valor, function (v) { if (controlado === undefined) fijar(v); if (alCambiar) alCambiar(v); }];
  }

  function Icon(p) {
    var tam = p.size || 16, etiqueta = p['aria-label'];
    return h('svg', {
      className: cx('ui-icon', p.className), viewBox: '0 0 8 8', width: tam, height: tam, shapeRendering: 'crispEdges',
      'aria-hidden': etiqueta ? undefined : true, role: etiqueta ? 'img' : undefined, 'aria-label': etiqueta,
      style: p.color ? Object.assign({ color: p.color }, p.style) : p.style
    }, h('path', { fill: 'currentColor', d: camino(p.name) }));
  }

  function Button(p) {
    var variante = p.variant || 'secondary', tam = p.size || 'md', soloIcono = p.icon && (p.iconOnly || p.children == null);
    var resto = sin(p, ['variant', 'size', 'block', 'icon', 'iconOnly', 'iconRight', 'pressed', 'className', 'children']);
    return h('button', Object.assign({ type: 'button' }, resto, {
      className: cx('ui-btn', variante !== 'secondary' && 'ui-btn--' + variante, tam !== 'md' && 'ui-btn--' + tam, p.block && 'ui-btn--block', soloIcono && 'ui-btn--icon', p.pressed && 'is-pressed', p.className)
    }), p.icon && !p.iconRight ? h(Icon, { name: p.icon, size: tam === 'lg' ? 24 : 16 }) : null,
      soloIcono ? null : p.children,
      p.icon && p.iconRight ? h(Icon, { name: p.icon, size: tam === 'lg' ? 24 : 16 }) : null);
  }

  function WindowActions(p) {
    return h('div', { className: cx('ui-window__actions', p.layout === 'row' && 'ui-window__actions--row', p.className) }, p.children);
  }
  function Window(p) {
    var cerrable = p.closable || !!p.onClose;
    var resto = sin(p, ['title', 'closable', 'onClose', 'className', 'children', 'width']);
    return h('section', Object.assign({ role: 'dialog', 'aria-label': typeof p.title === 'string' ? p.title : undefined }, resto, {
      className: cx('ui-window', p.className), style: Object.assign(p.width ? { width: p.width } : {}, p.style)
    }),
      h('header', { className: 'ui-window__bar' },
        h('h2', { className: 'ui-window__title' }, p.title),
        cerrable ? h('button', { type: 'button', className: 'ui-window__close', 'aria-label': 'Cerrar', onClick: p.onClose }, h(Icon, { name: 'close' })) : null),
      p.children);
  }
  function WindowBody(p) { return h('div', { className: cx('ui-window__body', p.className) }, p.children); }
  Window.Body = WindowBody;
  Window.Actions = WindowActions;

  function Panel(p) {
    var resto = sin(p, ['tone', 'flush', 'className', 'children']);
    return h('div', Object.assign({}, resto, { className: cx('ui-panel', p.tone === 'light' && 'ui-panel--light', p.flush && 'ui-panel--flush', p.className) }), p.children);
  }

  function Slot(p) {
    var resto = sin(p, ['image', 'icon', 'iconColor', 'count', 'selected', 'className', 'children', 'alt']);
    return h('span', Object.assign({}, resto, { className: cx('ui-slot', p.selected && 'ui-slot--selected', p.className) }),
      p.image ? h('img', { src: p.image, alt: p.alt || '' }) : null,
      p.icon ? h(Icon, { name: p.icon, size: 24, color: p.iconColor }) : null,
      p.children,
      p.count != null && p.count !== 1 ? h('span', { className: 'ui-slot__count' }, p.count) : null);
  }
  function SlotGrid(p) {
    return h('div', { className: cx('ui-slots', p.className), style: Object.assign({ '--cols': p.columns || 9 }, p.style) }, p.children);
  }
  Slot.Grid = SlotGrid;

  function Toggle(p) {
    var v = usarValor(p.checked, !!p.defaultChecked, p.onChange), on = v[0], fijar = v[1];
    return h('button', {
      type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', className: cx('ui-toggle', p.className), disabled: p.disabled,
      onClick: function () { fijar(!on); }
    }, h('span', { className: 'ui-toggle__track' }, h('span', { className: 'ui-toggle__knob' })),
      p.label ? h('span', null, p.label) : null,
      p.showState === false ? null : h('span', { className: 'ui-toggle__state' }, on ? (p.onText || 'Sí') : (p.offText || 'No')));
  }

  function Checkbox(p) {
    var radio = p.kind === 'radio';
    var resto = sin(p, ['kind', 'label', 'className', 'children']);
    return h('label', { className: cx('ui-check', radio && 'ui-check--radio', p.className) },
      h('input', Object.assign({ type: radio ? 'radio' : 'checkbox' }, resto)),
      h('span', { className: 'ui-check__box', 'aria-hidden': true }, h(Icon, { name: 'check' })),
      h('span', null, p.label != null ? p.label : p.children));
  }

  function Slider(p) {
    var min = p.min != null ? p.min : 0, max = p.max != null ? p.max : 100;
    var v = usarValor(p.value, p.defaultValue != null ? p.defaultValue : min, p.onChange), valor = v[0], fijar = v[1];
    return h('label', { className: cx('ui-slider', p.className), style: p.style },
      h('span', { className: 'ui-slider__head' }, h('span', null, p.label), h('span', { className: 'ui-slider__value' }, valor + (p.unit || ''))),
      h('input', {
        type: 'range', className: 'ui-slider__input', min: min, max: max, step: p.step || 1, value: valor, disabled: p.disabled,
        style: { '--fill': ((valor - min) / (max - min || 1)) * 100 + '%' },
        onChange: function (e) { fijar(+e.target.value); }
      }));
  }

  function Bar(p) {
    var max = p.max || 1, v = Math.max(0, Math.min(1, (p.value || 0) / max));
    var barra = h('div', {
      className: cx('ui-bar', p.tone && p.tone !== 'success' && 'ui-bar--' + p.tone, p.segments && 'ui-bar--segments'),
      role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': p.value || 0, 'aria-label': p.label,
      style: Object.assign({ '--v': v }, p.segments ? { '--seg': 'calc(100% / ' + p.segments + ')' } : {}, p.label ? {} : p.style)
    }, h('div', { className: 'ui-bar__fill' }), p.inside ? h('span', { className: 'ui-bar__label' }, p.inside) : null);
    if (!p.label) return barra;
    return h('div', { className: cx('ui-bar-row', p.className), style: p.style },
      h('div', { className: 'ui-bar-row__head' }, h('span', null, p.label), p.valueText != null ? h('span', { style: { color: 'var(--text-strong)' } }, p.valueText) : null),
      barra);
  }

  function Field(p) {
    var id = R.useId ? R.useId() : undefined;
    var resto = sin(p, ['label', 'hint', 'error', 'className', 'style']);
    return h('div', { className: cx('ui-field', p.error && 'ui-field--error', p.className), style: p.style },
      p.label ? h('label', { htmlFor: id }, p.label) : null,
      h('input', Object.assign({ id: id, type: 'text', className: 'ui-field__input', 'aria-invalid': p.error ? 'true' : undefined }, resto)),
      p.error || p.hint ? h('span', { className: 'ui-field__hint' }, p.error || p.hint) : null);
  }

  function Tabs(p) {
    var items = (p.items || []).map(function (it) { return typeof it === 'string' ? { id: it, label: it } : it; });
    var v = usarValor(p.value, p.defaultValue != null ? p.defaultValue : (items[0] && items[0].id), p.onChange), act = v[0], fijar = v[1];
    return h('div', { className: p.className, style: p.style },
      h('div', { className: 'ui-tabs', role: 'tablist' }, items.map(function (it) {
        return h('button', { key: it.id, type: 'button', role: 'tab', className: 'ui-tab', 'aria-selected': it.id === act ? 'true' : 'false', onClick: function () { fijar(it.id); } }, it.label);
      })),
      p.children != null ? h('div', { className: 'ui-panel', role: 'tabpanel' }, p.children) : null);
  }

  function Cycle(p) {
    var ops = p.options || [];
    var v = usarValor(p.value, p.defaultValue != null ? p.defaultValue : ops[0], p.onChange), valor = v[0], fijar = v[1];
    return h('button', {
      type: 'button', className: cx('ui-btn', 'ui-cycle', p.block && 'ui-btn--block', p.className), style: p.style, disabled: p.disabled,
      onClick: function () { fijar(ops[(ops.indexOf(valor) + 1) % ops.length]); }
    }, h('span', null, p.label + ':'), h('span', { className: 'ui-cycle__value' }, valor), h(Icon, { name: 'play' }));
  }

  function Toast(p) {
    return h('div', { className: cx('ui-toast', p.tone && 'ui-toast--' + p.tone, p.className), role: 'status', style: p.style },
      h(Slot, { icon: p.icon || 'star', iconColor: p.iconColor }),
      h('span', null, h('span', { className: 'ui-toast__title' }, p.title), p.text ? h('span', { className: 'ui-toast__text' }, p.text) : null, p.children));
  }

  function Tooltip(p) {
    return h('div', { className: cx('ui-tip', p.className), role: 'tooltip', style: p.style },
      p.title ? h('span', { className: 'ui-tip__title' }, p.title) : null, p.children);
  }

  function Badge(p) {
    return h('span', { className: cx('ui-badge', p.tone && p.tone !== 'accent' && 'ui-badge--' + p.tone, p.className), style: p.style },
      p.icon ? h(Icon, { name: p.icon }) : null, p.children);
  }

  function Key(p) {
    return h('span', { className: cx('ui-keyhint', p.className), style: p.style },
      h('kbd', { className: 'ui-key' }, p.keyName || p.k), p.children != null ? h('span', null, p.children) : null);
  }

  function Stat(p) {
    return h('div', { className: cx('ui-stat', 'ui-stat--' + (p.tone || 'accent'), p.className), style: p.style, 'aria-label': p.label ? p.label + ': ' + p.value : undefined },
      p.icon ? h(Icon, { name: p.icon, size: 24 }) : null, h('span', null, p.value), p.label ? h('span', { className: 'ui-stat__label' }, p.label) : null);
  }

  Object.assign(NS, {
    Button: Button, Icon: Icon, Window: Window, Panel: Panel, Slot: Slot, Toggle: Toggle, Checkbox: Checkbox, Slider: Slider,
    Bar: Bar, Field: Field, Tabs: Tabs, Cycle: Cycle, Toast: Toast, Tooltip: Tooltip, Badge: Badge, Key: Key, Stat: Stat
  });
})();
