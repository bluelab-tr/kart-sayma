/*
 * tray.js – Atılan kart yığını (discard tray) görseli, SVG.
 * Yığın yüksekliği atılan kart oranıyla orantılıdır. Yanda yalnızca tam deste çizgileri vardır;
 * yarım desteleri göz kararı tahmin etmek kullanıcıya kalır (kasadaki gibi).
 */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var uid = 0;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }

  /**
   * opts: { decks, dealt, height = 240, scale = true }
   * dealt: atılan kart sayısı.
   */
  function render(opts) {
    var decks = opts.decks;
    var total = decks * 52;
    var H = opts.height || 240;
    var W = 130;
    var top = 10;
    var bottom = H - 10;
    var inner = bottom - top;
    var x0 = 46;
    var x1 = W - 12;
    var id = 'tray-lines-' + (++uid);

    var svg = el('svg', {
      viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'tray',
      role: 'img', 'aria-label': decks + ' destelik ayakkabının atılan kart yığını'
    });

    var defs = el('defs', {}, svg);
    var pat = el('pattern', { id: id, width: 8, height: 3, patternUnits: 'userSpaceOnUse' }, defs);
    el('rect', { width: 8, height: 3, fill: '#f6f1e4' }, pat);
    el('line', { x1: 0, y1: 2.5, x2: 8, y2: 2.5, stroke: '#d6ccb4', 'stroke-width': 0.8 }, pat);

    // Tam deste çizgileri ve etiketleri
    if (opts.scale !== false) {
      for (var k = 0; k <= decks; k++) {
        var y = bottom - (k / decks) * inner;
        el('line', { x1: x0 - 8, y1: y, x2: x0 - 2, y2: y, stroke: '#8a8f96', 'stroke-width': 1 }, svg);
        var t = el('text', { x: x0 - 12, y: y + 4, 'text-anchor': 'end', class: 'tray-label' }, svg);
        t.textContent = String(k);
      }
    }

    // Yığın
    var stackH = Math.min(1, opts.dealt / total) * inner;
    el('rect', { x: x0 + 3, y: bottom - stackH, width: x1 - x0 - 6, height: stackH, fill: 'url(#' + id + ')', stroke: '#c7bb9f', 'stroke-width': 0.8 }, svg);

    // Tepsi (üstü açık kutu)
    el('path', {
      d: 'M' + x0 + ' ' + top + ' V' + bottom + ' H' + x1 + ' V' + top,
      fill: 'none', stroke: '#3b3f45', 'stroke-width': 3, 'stroke-linejoin': 'round'
    }, svg);

    return svg;
  }

  root.BJ.trayView = { render: render };
})(window);
