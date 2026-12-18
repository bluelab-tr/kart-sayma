(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const C = BJ.cards;

  test('tek deste 52 kart, her kart bir kez', () => {
    const deck = C.createDeck();
    assert.equal(deck.length, 52);
    const labels = new Set(deck.map(C.cardLabel));
    assert.equal(labels.size, 52);
  });

  [1, 2, 6, 8].forEach((decks) => {
    test(`${decks} desteli ayakkabı: ${decks * 52} kart, her rank ${decks * 4} adet`, () => {
      const shoe = new C.Shoe({ decks, rng: C.createRng(1) });
      assert.equal(shoe.totalCards, decks * 52);
      assert.equal(shoe.cardsRemaining(), decks * 52);
      const byRank = {};
      shoe.cards.forEach((c) => { byRank[c.rank] = (byRank[c.rank] || 0) + 1; });
      C.RANKS.forEach((r) => assert.equal(byRank[r], decks * 4, 'rank ' + r));
    });
  });

  test('kart puanları: A=11, resimli=10, sayılar kendisi', () => {
    assert.equal(C.cardPoints('A'), 11);
    ['10', 'J', 'Q', 'K'].forEach((r) => assert.equal(C.cardPoints(r), 10));
    for (let n = 2; n <= 9; n++) assert.equal(C.cardPoints(String(n)), n);
    assert.throws(() => C.cardPoints('1'));
  });

  test('tohumlu RNG ile karıştırma deterministik', () => {
    const a = new C.Shoe({ decks: 6, rng: C.createRng(42) }).cards.map(C.cardLabel);
    const b = new C.Shoe({ decks: 6, rng: C.createRng(42) }).cards.map(C.cardLabel);
    const c = new C.Shoe({ decks: 6, rng: C.createRng(43) }).cards.map(C.cardLabel);
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
  });

  test('karıştırma sırayı gerçekten değiştirir ama kartları korur', () => {
    const original = C.createDeck().map(C.cardLabel);
    const shuffled = C.shuffle(C.createDeck(), C.createRng(7)).map(C.cardLabel);
    assert.notDeepEqual(shuffled, original);
    assert.deepEqual([...shuffled].sort(), [...original].sort());
  });

  test('RNG [0,1) aralığında', () => {
    const rng = C.createRng(123);
    for (let i = 0; i < 10000; i++) {
      const x = rng();
      assert.ok(x >= 0 && x < 1, 'aralık dışı: ' + x);
    }
  });

  [[0.66, 6, 206], [0.75, 6, 234], [0.83, 6, 259], [0.75, 1, 39], [0.75, 8, 312]].forEach(([pen, decks, cut]) => {
    test(`penetrasyon %${Math.round(pen * 100)}, ${decks} deste → kesme kartı ${cut}. kartta`, () => {
      const shoe = new C.Shoe({ decks, penetration: pen, rng: C.createRng(5) });
      assert.equal(shoe.cutIndex, cut);
      for (let i = 0; i < cut - 1; i++) shoe.draw();
      assert.equal(shoe.needsShuffle(), false);
      shoe.draw();
      assert.equal(shoe.needsShuffle(), true);
    });
  });

  test('draw kalan kartı ve kalan desteyi azaltır; boş ayakkabıda hata', () => {
    const shoe = new C.Shoe({ decks: 1, penetration: 1, rng: C.createRng(9) });
    for (let i = 0; i < 26; i++) shoe.draw();
    assert.equal(shoe.cardsRemaining(), 26);
    assert.equal(shoe.decksRemaining(), 0.5);
    for (let i = 0; i < 26; i++) shoe.draw();
    assert.throws(() => shoe.draw());
  });

  test('yeniden karıştırma ayakkabıyı sıfırlar', () => {
    const shoe = new C.Shoe({ decks: 2, rng: C.createRng(11) });
    for (let i = 0; i < 80; i++) shoe.draw();
    shoe.shuffle();
    assert.equal(shoe.dealt, 0);
    assert.equal(shoe.cardsRemaining(), 104);
  });

  test('geçersiz penetrasyon reddedilir', () => {
    assert.throws(() => new C.Shoe({ decks: 6, penetration: 0 }));
    assert.throws(() => new C.Shoe({ decks: 6, penetration: 1.2 }));
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
