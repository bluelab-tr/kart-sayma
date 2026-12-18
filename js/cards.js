/*
 * cards.js – kart, deste, ayakkabı (shoe), karıştırma, tohumlu RNG.
 * Saf mantık: DOM'a dokunmaz. Tarayıcıda window.BJ.cards, Node'da module.exports.
 */
(function (root) {
  'use strict';

  var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  var SUITS = ['♠', '♥', '♦', '♣'];
  var CARDS_PER_DECK = 52;

  /** Tohumlu, deterministik RNG (mulberry32). [0, 1) aralığında sayı döndüren fonksiyon verir. */
  function createRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCard(rank, suit) {
    if (RANKS.indexOf(rank) === -1) throw new Error('Geçersiz kart değeri: ' + rank);
    return { rank: rank, suit: suit || '♠' };
  }

  /** Blackjack el değeri için kart puanı: A = 11 (el hesabında 1'e düşebilir), resimli kartlar = 10. */
  function cardPoints(card) {
    var r = typeof card === 'string' ? card : card.rank;
    if (r === 'A') return 11;
    if (r === 'J' || r === 'Q' || r === 'K' || r === '10') return 10;
    var n = parseInt(r, 10);
    if (!(n >= 2 && n <= 9)) throw new Error('Geçersiz kart değeri: ' + r);
    return n;
  }

  function isRed(card) {
    return card.suit === '♥' || card.suit === '♦';
  }

  function cardLabel(card) {
    return card.rank + card.suit;
  }

  function createDeck() {
    var deck = [];
    for (var s = 0; s < SUITS.length; s++) {
      for (var r = 0; r < RANKS.length; r++) deck.push({ rank: RANKS[r], suit: SUITS[s] });
    }
    return deck;
  }

  /** Fisher–Yates; diziyi yerinde karıştırır ve döndürür. */
  function shuffle(arr, rng) {
    rng = rng || Math.random;
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Ayakkabı.
   * opts: { decks: 1|2|6|8, penetration: 0..1 (ör. 0.75), rng }
   */
  function Shoe(opts) {
    opts = opts || {};
    this.decks = opts.decks || 6;
    this.penetration = opts.penetration == null ? 0.75 : opts.penetration;
    if (!(this.penetration > 0 && this.penetration <= 1)) throw new Error('Penetrasyon 0 ile 1 arasında olmalı');
    this.rng = opts.rng || Math.random;
    this.shuffle();
  }

  Shoe.prototype.shuffle = function () {
    var cards = [];
    for (var d = 0; d < this.decks; d++) cards = cards.concat(createDeck());
    this.cards = shuffle(cards, this.rng);
    this.dealt = 0;
    this.totalCards = cards.length;
    // Kesme kartı: bu kadar kart dağıtıldıktan sonra ayakkabı bitmiş sayılır.
    this.cutIndex = Math.round(this.totalCards * this.penetration);
  };

  Shoe.prototype.draw = function () {
    if (this.dealt >= this.totalCards) throw new Error('Ayakkabıda kart kalmadı');
    return this.cards[this.dealt++];
  };

  Shoe.prototype.cardsRemaining = function () {
    return this.totalCards - this.dealt;
  };

  Shoe.prototype.decksRemaining = function () {
    return this.cardsRemaining() / CARDS_PER_DECK;
  };

  /** Kesme kartına ulaşıldı mı? */
  Shoe.prototype.needsShuffle = function () {
    return this.dealt >= this.cutIndex;
  };

  var api = {
    RANKS: RANKS,
    SUITS: SUITS,
    CARDS_PER_DECK: CARDS_PER_DECK,
    createRng: createRng,
    makeCard: makeCard,
    cardPoints: cardPoints,
    isRed: isRed,
    cardLabel: cardLabel,
    createDeck: createDeck,
    shuffle: shuffle,
    Shoe: Shoe
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.BJ = root.BJ || {}).cards = api;
})(typeof window !== 'undefined' ? window : this);
