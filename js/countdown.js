/*
 * countdown.js – Deste geri sayımı oturumu (saf mantık, zamanlama yok; süre UI'da ölçülür).
 *
 * Normal mod: tüm kartlar gösterilir, doğru son sayım 0.
 * Zor mod: 1 kart gizlice ayrılır. Gösterilen kartların sayımı = −(gizli kartın değeri):
 *   gizli kart düşük (+1)  → son sayım −1
 *   gizli kart nötr  (0)   → son sayım  0
 *   gizli kart yüksek (−1) → son sayım +1
 */
(function (root) {
  'use strict';

  var cardsLib = typeof module !== 'undefined' && module.exports ? require('./cards.js') : root.BJ.cards;
  var countLib = typeof module !== 'undefined' && module.exports ? require('./count.js') : root.BJ.count;

  var GROUPS = { '1': 'low', '0': 'neutral', '-1': 'high' };
  var GROUP_LABELS = { low: 'Düşük (2–6)', neutral: 'Nötr (7–9)', high: 'Yüksek (10–A)' };

  /** opts: { decks, hideOne, rng } */
  function Countdown(opts) {
    opts = opts || {};
    this.decks = opts.decks || 1;
    this.hideOne = !!opts.hideOne;
    var cards = [];
    for (var d = 0; d < this.decks; d++) cards = cards.concat(cardsLib.createDeck());
    cardsLib.shuffle(cards, opts.rng || Math.random);
    this.hidden = this.hideOne ? cards.pop() : null;
    this.cards = cards;
    this.index = 0;
  }

  Countdown.prototype.total = function () { return this.cards.length; };
  Countdown.prototype.shown = function () { return this.index; };
  Countdown.prototype.isDone = function () { return this.index >= this.cards.length; };

  /** Sıradaki kartı döndürür; bittiyse null. */
  Countdown.prototype.next = function () {
    return this.isDone() ? null : this.cards[this.index++];
  };

  /** Gösterilen (gösterilecek) tüm kartlar sayıldığında doğru son sayım. */
  Countdown.prototype.expectedCount = function () {
    return countLib.runningCount(this.cards);
  };

  Countdown.prototype.expectedGroup = function () {
    return this.hidden ? GROUPS[String(countLib.hiLoValue(this.hidden))] : null;
  };

  /**
   * Cevabı değerlendirir. answerGroup yalnızca zor modda gereklidir.
   * Dönüş: { ok, countOk, groupOk, expectedCount, expectedGroup }
   */
  Countdown.prototype.evaluate = function (answerCount, answerGroup) {
    var expectedCount = this.expectedCount();
    var expectedGroup = this.expectedGroup();
    var countOk = answerCount === expectedCount;
    var groupOk = this.hideOne ? answerGroup === expectedGroup : true;
    return { ok: countOk && groupOk, countOk: countOk, groupOk: groupOk, expectedCount: expectedCount, expectedGroup: expectedGroup };
  };

  var api = { Countdown: Countdown, GROUPS: GROUPS, GROUP_LABELS: GROUP_LABELS };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.BJ = root.BJ || {}).countdown = api;
})(typeof window !== 'undefined' ? window : this);
