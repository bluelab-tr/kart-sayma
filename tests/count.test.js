(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const C = BJ.cards;
  const K = BJ.count;

  test('Hi-Lo değerleri: 2–6 +1, 7–9 0, 10–A −1 (her renk)', () => {
    const expected = { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 0, 8: 0, 9: 0, 10: -1, J: -1, Q: -1, K: -1, A: -1 };
    C.SUITS.forEach((suit) => {
      C.RANKS.forEach((rank) => {
        assert.equal(K.hiLoValue({ rank, suit }), expected[rank], rank + suit);
      });
    });
  });

  test('geçersiz kart hata verir', () => {
    assert.throws(() => K.hiLoValue('1'));
    assert.throws(() => K.hiLoValue('X'));
    assert.throws(() => K.hiLoValue(null));
  });

  [1, 2, 6, 8].forEach((decks) => {
    test(`${decks} deste baştan sona sayılınca running count 0`, () => {
      const shoe = new C.Shoe({ decks, penetration: 1, rng: C.createRng(decks * 31) });
      assert.equal(K.runningCount(shoe.cards), 0);
      const counter = new K.Counter();
      while (shoe.cardsRemaining() > 0) counter.add(shoe.draw());
      assert.equal(counter.running, 0);
      assert.equal(counter.seen, decks * 52);
    });
  });

  test('bir kart eksik deste: sayım eksik kartın grubunu gösterir', () => {
    const deck = C.shuffle(C.createDeck(), C.createRng(3));
    const hidden = deck.pop();
    assert.equal(K.runningCount(deck), 0 - K.hiLoValue(hidden)); // 0 − x: nötr kartta −0 oluşmasın
  });

  test('running count örnek seri', () => {
    // 2 +1, K −1, 5 +1, 7 0, A −1, 6 +1, 3 +1 → +2
    assert.equal(K.runningCount(['2', 'K', '5', '7', 'A', '6', '3']), 2);
    assert.equal(K.runningCount([]), 0);
  });

  test('true count: aşağı yuvarlama (floor)', () => {
    const cases = [
      // [rc, kalan deste, beklenen]
      [6, 3, 2],
      [5, 2, 2],     // 2.5 → 2
      [7, 2.5, 2],   // 2.8 → 2
      [-3, 2, -2],   // −1.5 → −2
      [-1, 2, -1],   // −0.5 → −1
      [-4, 2, -2],
      [1, 4, 0],     // 0.25 → 0
      [0, 3, 0],
      [11, 5.5, 2],
      [12, 0.5, 24]
    ];
    cases.forEach(([rc, d, tc]) => assert.equal(K.trueCount(rc, d), tc, `RC ${rc} / ${d} deste`));
  });

  test('true count -0 üretmez', () => {
    assert.ok(Object.is(K.trueCount(0, 2), 0));
    assert.ok(Object.is(K.trueCountFromCards(0, 52), 0));
  });

  test('true count kart sayısından: tam sayı aritmetiği', () => {
    assert.equal(K.trueCountFromCards(6, 156), 2);     // 3 deste
    assert.equal(K.trueCountFromCards(6, 157), 1);     // 3 destenin biraz üstü → 1.98 → 1
    assert.equal(K.trueCountFromCards(-6, 157), -2);   // −1.98 → −2
    assert.equal(K.trueCountFromCards(-6, 156), -2);
    assert.equal(K.trueCountFromCards(3, 52), 3);
  });

  test('true count: kalan kart/deste pozitif olmalı', () => {
    assert.throws(() => K.trueCount(3, 0));
    assert.throws(() => K.trueCountFromCards(3, 0));
  });

  test('true count tüm aralıkta floor tanımıyla tutarlı', () => {
    for (let rc = -40; rc <= 40; rc++) {
      for (let cards = 13; cards <= 416; cards++) {
        const tc = K.trueCountFromCards(rc, cards);
        // floor tanımı: tc ≤ rc·52/cards < tc + 1  ⇔  tc·cards ≤ rc·52 < (tc+1)·cards
        assert.ok(tc * cards <= rc * 52 && rc * 52 < (tc + 1) * cards, `rc ${rc}, kart ${cards}`);
      }
    }
  });

  test('kalan kartı yarım desteye yuvarlama', () => {
    assert.equal(K.roundToHalfDeck(52), 1);
    assert.equal(K.roundToHalfDeck(60), 1);     // 1.15 → 1
    assert.equal(K.roundToHalfDeck(70), 1.5);   // 1.35 → 1.5
    assert.equal(K.roundToHalfDeck(130), 2.5);
    assert.equal(K.roundToHalfDeck(10), 0.5);   // en az yarım deste
    assert.equal(K.roundToHalfDeck(312), 6);
  });

  test('kullanıcı girdisini sayıya çevirme', () => {
    const ok = [['0', 0], ['3', 3], ['+3', 3], ['-3', -3], ['−3', -3], [' - 2 ', -2], ['-0', 0], ['12', 12]];
    ok.forEach(([s, n]) => assert.ok(Object.is(K.parseCount(s), n), `"${s}" → ${n}`));
    ['', 'abc', '1.5', '1,5', '--2', '+', null, undefined].forEach((s) => assert.equal(K.parseCount(s), null, `"${s}"`));
  });

  test('bahis = max(1, TC − 1)', () => {
    const cases = [[-5, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 2], [4, 3], [6, 5], [10, 9]];
    cases.forEach(([tc, bet]) => assert.equal(K.betUnits(tc), bet, 'TC ' + tc));
    assert.throws(() => K.betUnits(2.5));
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
