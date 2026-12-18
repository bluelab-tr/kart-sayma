/*
 * count.js – Hi-Lo sayım motoru: kart değeri, running count, true count, bahis.
 * Saf mantık: DOM'a dokunmaz. Tarayıcıda window.BJ.count, Node'da module.exports.
 *
 * Kurallar (PLAN.md §2):
 *   2–6 → +1, 7–9 → 0, 10/J/Q/K/A → −1
 *   true count = floor(running / kalan deste)   (her zaman aşağı yuvarlama)
 *   bahis      = max(1, true count − 1) birim
 */
(function (root) {
  'use strict';

  var CARDS_PER_DECK = 52;

  var HILO = {
    '2': 1, '3': 1, '4': 1, '5': 1, '6': 1,
    '7': 0, '8': 0, '9': 0,
    '10': -1, 'J': -1, 'Q': -1, 'K': -1, 'A': -1
  };

  /** Bir kartın (ya da rank metninin) Hi-Lo değeri. */
  function hiLoValue(card) {
    var r = typeof card === 'string' ? card : card && card.rank;
    if (!Object.prototype.hasOwnProperty.call(HILO, r)) throw new Error('Geçersiz kart değeri: ' + r);
    return HILO[r];
  }

  /** Kart listesinin running count'u. */
  function runningCount(cards) {
    var rc = 0;
    for (var i = 0; i < cards.length; i++) rc += hiLoValue(cards[i]);
    return rc;
  }

  /** -0'ı 0'a çevirir. */
  function noNegZero(n) {
    return n === 0 ? 0 : n;
  }

  /**
   * True count, kalan KART sayısından. Tam sayı aritmetiği: floor(rc × 52 / kalanKart).
   * Kayan nokta hatası olmaz (rc ve kart sayıları tam sayı).
   */
  function trueCountFromCards(rc, cardsRemaining) {
    if (!(cardsRemaining > 0)) throw new Error('Kalan kart sayısı pozitif olmalı');
    var num = rc * CARDS_PER_DECK;
    // Pay ve payda küçük tam sayılar: tam olmayan bir bölüm, en yakın tam sayıya en az
    // 1/payda kadar uzaktır; kayan nokta hatası bunu asla bir tam sayıya yuvarlayamaz.
    return noNegZero(Math.floor(num / cardsRemaining));
  }

  /**
   * True count, kalan DESTE sayısından (ör. 2.5). Deste sayısı yarım desteye yuvarlanmış
   * değerler gibi ikili sistemde tam ifade edilebilen değerler için kesindir.
   */
  function trueCount(rc, decksRemaining) {
    if (!(decksRemaining > 0)) throw new Error('Kalan deste sayısı pozitif olmalı');
    return trueCountFromCards(rc, decksRemaining * CARDS_PER_DECK);
  }

  /** Kalan kart sayısını en yakın yarım desteye yuvarlar (en az 0.5). */
  function roundToHalfDeck(cardsRemaining) {
    var halves = Math.round(cardsRemaining / (CARDS_PER_DECK / 2));
    return Math.max(1, halves) / 2;
  }

  /** Bahis birimi: max(1, TC − 1). TC zaten floor'lanmış tam sayı olmalı. */
  function betUnits(tc) {
    if (typeof tc !== 'number' || Math.floor(tc) !== tc) throw new Error('True count tam sayı olmalı');
    return Math.max(1, tc - 1);
  }

  /**
   * Kullanıcının yazdığı sayıyı çözer: "3", "+3", "-3", "−3" (Unicode eksi), boşluklu.
   * Tam sayı değilse null.
   */
  function parseCount(text) {
    if (typeof text !== 'string') return null;
    var s = text.replace(/\s+/g, '').replace(/[\u2212\u2013\u2014]/g, '-');
    if (!/^[+-]?\d{1,4}$/.test(s)) return null;
    return noNegZero(parseInt(s, 10));
  }

  /**
   * Akan kartları sayan küçük yardımcı. Pratik modlarında kullanılır.
   */
  function Counter() {
    this.reset();
  }
  Counter.prototype.reset = function () {
    this.running = 0;
    this.seen = 0;
  };
  Counter.prototype.add = function (card) {
    this.running += hiLoValue(card);
    this.seen++;
    return this.running;
  };

  var api = {
    HILO: HILO,
    hiLoValue: hiLoValue,
    runningCount: runningCount,
    trueCount: trueCount,
    trueCountFromCards: trueCountFromCards,
    roundToHalfDeck: roundToHalfDeck,
    betUnits: betUnits,
    parseCount: parseCount,
    Counter: Counter
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.BJ = root.BJ || {}).count = api;
})(typeof window !== 'undefined' ? window : this);
