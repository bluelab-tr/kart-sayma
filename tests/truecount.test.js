(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const C = BJ.cards;
  const K = BJ.count;
  const T = BJ.truecount;

  [[1, 0.66], [2, 0.75], [6, 0.75], [6, 0.83], [8, 0.66]].forEach(([decks, pen]) => {
    test(`${decks} deste %${Math.round(pen * 100)}: üretilen sorular geçerli`, () => {
      const rng = C.createRng(decks * 100 + Math.round(pen * 100));
      const cut = Math.round(decks * 52 * pen);
      for (let i = 0; i < 500; i++) {
        const q = T.generate({ decks, penetration: pen, rng });
        assert.ok(q.dealt >= Math.min(26, cut) && q.dealt <= cut, 'dağıtılan ' + q.dealt);
        assert.equal(q.cardsRemaining, decks * 52 - q.dealt);
        assert.equal(q.shownDecks, K.roundToHalfDeck(q.cardsRemaining));
        assert.ok(q.shownDecks > 0);
        assert.ok(Number.isInteger(q.rc));
        assert.equal(q.tc, K.trueCount(q.rc, q.shownDecks));
        assert.equal(q.bet, Math.max(1, q.tc - 1));
      }
    });
  });

  test('6 destede TC yeterince çeşitli (−4…+4 aralığının çoğu çıkar)', () => {
    const rng = C.createRng(77);
    const seen = new Set();
    for (let i = 0; i < 500; i++) seen.add(T.generate({ decks: 6, penetration: 0.75, rng }).tc);
    for (let tc = -4; tc <= 4; tc++) assert.ok(seen.has(tc), 'TC ' + tc + ' hiç çıkmadı');
  });

  test('deste girdisi çözümleme', () => {
    [['3', 3], ['3,5', 3.5], ['3.5', 3.5], [' 2,25 ', 2.25], ['0,5', 0.5]].forEach(([s, n]) => assert.equal(T.parseDecks(s), n, s));
    ['', '0', 'abc', '-1', '3,5,5', '1/2', null].forEach((s) => assert.equal(T.parseDecks(s), null, String(s)));
  });

  // Elle kurulan soru: 6 deste, 130 kart dağıtılmış → 182 kart = 3,5 deste kalan
  const q = { decks: 6, totalCards: 312, dealt: 130, cardsRemaining: 182, exactDecksRemaining: 3.5, shownDecks: 3.5, rc: 9, tc: 2, bet: 1 };

  test('kalan deste tahmini ±0,5 tolerans', () => {
    assert.equal(T.checkDecks(q, 3.5).ok, true);
    assert.equal(T.checkDecks(q, 3).ok, true);
    assert.equal(T.checkDecks(q, 4).ok, true);
    assert.equal(T.checkDecks(q, 2.5).ok, false);
    assert.equal(T.checkDecks(q, 4.5).ok, false);
  });

  test('göster modu: TC yarım desteye yuvarlanmış değerle (9 / 3,5 = 2,57 → 2)', () => {
    assert.deepEqual(T.checkTrueCount(q, 2), { ok: true, expected: 2, basis: 3.5, deckOk: true });
    assert.equal(T.checkTrueCount(q, 3).ok, false);
  });

  test('tahmin modu: TC kullanıcının kendi (toleranstaki) tahminiyle', () => {
    // 3 deste tahmini → 9 / 3 = 3
    assert.equal(T.checkTrueCount(q, 3, 3).ok, true);
    assert.equal(T.checkTrueCount(q, 2, 3).ok, false);
    // 4 deste tahmini → 9 / 4 = 2,25 → 2
    assert.equal(T.checkTrueCount(q, 2, 4).ok, true);
    // tolerans dışı tahmin → TC doğru olsa bile yanlış
    const r = T.checkTrueCount(q, 2, 5);
    assert.equal(r.ok, false);
    assert.equal(r.deckOk, false);
    assert.equal(r.expected, 2);
  });

  test('negatif RC: floor (−5 / 2 = −2,5 → −3)', () => {
    const neg = { ...q, cardsRemaining: 104, exactDecksRemaining: 2, shownDecks: 2, rc: -5 };
    assert.equal(T.checkTrueCount(neg, -3).ok, true);
    assert.equal(T.checkTrueCount(neg, -2).ok, false);
  });

  test('bahis kontrolü beklenen TC üzerinden', () => {
    assert.deepEqual(T.checkBet(4, 3), { ok: true, expected: 3 });
    assert.deepEqual(T.checkBet(-2, 1), { ok: true, expected: 1 });
    assert.equal(T.checkBet(2, 2).ok, false);
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
