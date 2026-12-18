/*
 * cardview.js – CSS ile çizilen oyun kartları.
 */
(function (root) {
  'use strict';
  var h = root.BJ.dom.h;
  var isRed = root.BJ.cards.isRed;

  /** card: { rank, suit }. opts.size: 'sm' | 'md' | 'lg' (varsayılan md). */
  function render(card, opts) {
    opts = opts || {};
    var cls = 'card card-' + (opts.size || 'md') + (isRed(card) ? ' red' : '') + (opts.deal ? ' deal' : '');
    return h('div', { className: cls, attrs: { role: 'img', 'aria-label': card.rank + ' ' + suitName(card.suit) } },
      h('span', { className: 'corner tl' }, h('b', null, card.rank), h('i', null, card.suit)),
      h('span', { className: 'pip' }, card.suit),
      h('span', { className: 'corner br' }, h('b', null, card.rank), h('i', null, card.suit))
    );
  }

  function renderBack(opts) {
    opts = opts || {};
    return h('div', { className: 'card card-' + (opts.size || 'md') + ' back', attrs: { 'aria-label': 'kapalı kart' } });
  }

  function suitName(s) {
    return { '♠': 'maça', '♥': 'kupa', '♦': 'karo', '♣': 'sinek' }[s] || '';
  }

  root.BJ.cardview = { render: render, renderBack: renderBack };
})(window);
