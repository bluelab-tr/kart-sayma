/*
 * dom.js – küçük DOM yardımcıları.
 */
(function (root) {
  'use strict';

  /**
   * h('div', { className: 'x', on: { click: fn }, attrs: { 'aria-label': '…' }, dataset: {…} }, 'metin', çocuk, [diziler])
   * Diğer props doğrudan elemana atanır (ör. type, value, disabled, hidden).
   */
  function h(tag, props) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (k === 'on') Object.keys(v).forEach(function (ev) { el.addEventListener(ev, v[ev]); });
      else if (k === 'attrs') Object.keys(v).forEach(function (a) { el.setAttribute(a, v[a]); });
      else if (k === 'dataset') Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; });
      else el[k] = v;
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function append(el, child) {
    if (child == null || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    el.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)));
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  }

  /** 32412 → "0:32,4" */
  function fmtTime(ms) {
    var tenths = Math.floor(ms / 100);
    var m = Math.floor(tenths / 600);
    var s = Math.floor((tenths % 600) / 10);
    var t = tenths % 10;
    return m + ':' + (s < 10 ? '0' : '') + s + ',' + t;
  }

  /** +3 / 0 / −3 biçiminde gösterim. */
  function fmtSigned(n) {
    if (n > 0) return '+' + n;
    if (n < 0) return '\u2212' + Math.abs(n);
    return '0';
  }

  /** 3.5 → "3,5"; 3 → "3"; 3.4038 → "3,4" (en fazla `digits` ondalık, sondaki sıfırlar atılır). */
  function fmtDec(n, digits) {
    return String(Number(n.toFixed(digits == null ? 2 : digits))).replace('.', ',');
  }

  /**
   * Pratik modlarının ortak yaşam döngüsü: Esc tuşu ve başka sekmeye geçiş.
   * hooks: { onEscape(), onLeave(), tab = 'practice' } → yok etme fonksiyonu döner.
   */
  function viewLifecycle(container, hooks) {
    var tab = hooks.tab || 'practice';
    function visible() { return container.isConnected && !container.closest('[hidden]'); }
    function onKey(e) {
      if (e.key === 'Escape' && visible() && hooks.onEscape) hooks.onEscape();
    }
    function onTab(e) {
      if (e.detail !== tab && hooks.onLeave) hooks.onLeave();
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('bj:tab', onTab);
    return function () {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('bj:tab', onTab);
    };
  }

  /**
   * Tek alanlı cevap formu: etiket + girdi + hata satırı + gönder butonu.
   * opts: { id, label, placeholder, parse(text) → değer|null, invalidMsg, onSubmit(değer), button }
   */
  function answerForm(opts) {
    var input = h('input', {
      type: 'text', id: opts.id, className: 'num-input', autocomplete: 'off',
      placeholder: opts.placeholder || '', attrs: { 'aria-label': opts.label }
    });
    var error = h('p', { className: 'error', attrs: { role: 'alert' } });
    var form = h('form', {
      className: 'answer-form',
      on: {
        submit: function (e) {
          e.preventDefault();
          var v = opts.parse(input.value);
          if (v === null) { error.textContent = opts.invalidMsg; input.focus(); return; }
          opts.onSubmit(v);
        }
      }
    },
      h('label', { htmlFor: opts.id, className: 'q' }, opts.label),
      h('div', { className: 'inline-form' }, input,
        h('button', { type: 'submit', className: 'btn primary' }, opts.button || 'Kontrol et', ' ', h('kbd', null, 'Enter'))),
      error);
    form.focusInput = function () { input.focus(); };
    return form;
  }

  var api = {
    h: h, clear: clear, fmtTime: fmtTime, fmtSigned: fmtSigned, fmtDec: fmtDec,
    viewLifecycle: viewLifecycle, answerForm: answerForm
  };
  root.BJ = root.BJ || {};
  root.BJ.dom = api;
})(window);
