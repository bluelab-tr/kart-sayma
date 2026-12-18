/*
 * truecount.js – True count soru üreteci ve değerlendirme (saf mantık).
 *
 * Soru: ayakkabıdan rastgele sayıda kart dağıtılmış (en az yarım deste, en fazla kesme kartı),
 * running count verilir. Kullanıcı:
 *   1) (tahmin modunda) atılan kart yığınından kalan desteyi tahmin eder – ±0,5 deste tolerans,
 *   2) true count'u söyler,
 *   3) (isteğe bağlı) bahis birimini söyler.
 *
 * "Göster" modunda kalan deste yarım desteye yuvarlanmış olarak verilir ve doğru TC
 * bu değerle hesaplanır. Tahmin modunda TC, kullanıcının (tolerans içindeki) kendi tahminiyle
 * hesaplanan değerle karşılaştırılır; tahmin toleransın dışındaysa TC de yanlış sayılır.
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var cardsLib = isNode ? require('./cards.js') : root.BJ.cards;
  var countLib = isNode ? require('./count.js') : root.BJ.count;
  var CPD = cardsLib.CARDS_PER_DECK;
  var DECK_TOLERANCE = 0.5;

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  /** opts: { decks, penetration, rng } */
  function generate(opts) {
    var rng = opts.rng || Math.random;
    var decks = opts.decks || 6;
    var penetration = opts.penetration || 0.75;
    var totalCards = decks * CPD;
    var cut = Math.round(totalCards * penetration);
    var dealt = randInt(rng, Math.min(CPD / 2, cut), cut);
    var cardsRemaining = totalCards - dealt;
    var shownDecks = countLib.roundToHalfDeck(cardsRemaining);
    // Running count: TC'nin yaklaşık −5…+5 aralığına yayılması için kalan desteyle ölçeklenir.
    var range = Math.max(3, Math.round((cardsRemaining / CPD) * 5));
    var rc = randInt(rng, -range, range);
    if (rc === 0 && rng() < 0.5) rc = randInt(rng, 1, range); // 0 çok sık gelmesin
    var tc = countLib.trueCount(rc, shownDecks);
    return {
      decks: decks,
      totalCards: totalCards,
      dealt: dealt,
      cardsRemaining: cardsRemaining,
      exactDecksRemaining: cardsRemaining / CPD,
      shownDecks: shownDecks,
      rc: rc,
      tc: tc,
      bet: countLib.betUnits(tc)
    };
  }

  /** "3", "3,5", "3.5", " 2,25 " → sayı; geçersizse null. */
  function parseDecks(text) {
    if (typeof text !== 'string') return null;
    var s = text.trim().replace(',', '.');
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(s)) return null;
    var n = parseFloat(s);
    return n > 0 ? n : null;
  }

  /** Kalan deste tahmini toleransta mı? */
  function checkDecks(q, estimate) {
    return { ok: Math.abs(estimate - q.exactDecksRemaining) <= DECK_TOLERANCE + 1e-9, exact: q.exactDecksRemaining, shown: q.shownDecks };
  }

  /**
   * TC değerlendirmesi. estimate verilirse (tahmin modu) ve toleranstaysa beklenen TC
   * kullanıcının tahminiyle hesaplanır; aksi halde yarım desteye yuvarlanmış değerle.
   */
  function checkTrueCount(q, answer, estimate) {
    var basis = q.shownDecks;
    var deckOk = true;
    if (estimate != null) {
      deckOk = checkDecks(q, estimate).ok;
      if (deckOk) basis = estimate;
    }
    var expected = countLib.trueCount(q.rc, basis);
    return { ok: deckOk && answer === expected, expected: expected, basis: basis, deckOk: deckOk };
  }

  /** Bahis: kullanıcının (doğru) TC'sine göre değil, beklenen TC'ye göre. */
  function checkBet(expectedTc, answer) {
    var expected = countLib.betUnits(expectedTc);
    return { ok: answer === expected, expected: expected };
  }

  var api = {
    DECK_TOLERANCE: DECK_TOLERANCE,
    generate: generate,
    parseDecks: parseDecks,
    checkDecks: checkDecks,
    checkTrueCount: checkTrueCount,
    checkBet: checkBet
  };

  if (isNode) module.exports = api;
  else (root.BJ = root.BJ || {}).truecount = api;
})(typeof window !== 'undefined' ? window : this);
