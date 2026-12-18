/*
 * flash.js – Kart flaşı oturumu (saf mantık; zamanlama UI'da).
 *
 * Ayakkabıdan kartlar çekilir, running count tutulur. Her minGap–maxGap kartta bir
 * "running count kaç?" sorulur. Kesme kartına ulaşılınca ayakkabı bitti sorusu sorulur,
 * sonraki çekişte yeni ayakkabı karıştırılır ve sayım sıfırlanır.
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var cardsLib = isNode ? require('./cards.js') : root.BJ.cards;
  var countLib = isNode ? require('./count.js') : root.BJ.count;

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  /** opts: { decks, penetration, rng, minGap = 5, maxGap = 20 } */
  function FlashSession(opts) {
    opts = opts || {};
    this.rng = opts.rng || Math.random;
    this.minGap = opts.minGap || 5;
    this.maxGap = opts.maxGap || 20;
    this.shoe = new cardsLib.Shoe({ decks: opts.decks || 6, penetration: opts.penetration || 0.75, rng: this.rng });
    this.counter = new countLib.Counter();
    this.shoeNumber = 1;
    this.resetGap();
  }

  FlashSession.prototype.resetGap = function () {
    this.untilAsk = randInt(this.rng, this.minGap, this.maxGap);
  };

  /**
   * Bir kart çeker.
   * Dönüş: { card, ask, endOfShoe, newShoe }
   *   ask: bu karttan sonra soru sorulmalı
   *   endOfShoe: kesme kartına ulaşıldı (ask da true olur)
   *   newShoe: bu kart yeni karıştırılmış bir ayakkabının ilk kartı (sayım sıfırlandı)
   */
  FlashSession.prototype.deal = function () {
    var newShoe = false;
    if (this.shoe.needsShuffle()) {
      this.shoe.shuffle();
      this.counter.reset();
      this.shoeNumber++;
      this.resetGap();
      newShoe = true;
    }
    var card = this.shoe.draw();
    this.counter.add(card);
    this.untilAsk--;
    var endOfShoe = this.shoe.needsShuffle();
    var ask = endOfShoe || this.untilAsk <= 0;
    if (ask) this.resetGap();
    return { card: card, ask: ask, endOfShoe: endOfShoe, newShoe: newShoe };
  };

  FlashSession.prototype.runningCount = function () {
    return this.counter.running;
  };

  FlashSession.prototype.check = function (answer) {
    var expected = this.counter.running;
    return { ok: answer === expected, expected: expected };
  };

  var api = { FlashSession: FlashSession, randInt: randInt };

  if (isNode) module.exports = api;
  else (root.BJ = root.BJ || {}).flash = api;
})(typeof window !== 'undefined' ? window : this);
