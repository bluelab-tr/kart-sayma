(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const C = BJ.cards;
  const K = BJ.count;
  const F = BJ.flash;

  test('soru aralığı 5–20 kart (ayakkabı sonu hariç)', () => {
    const s = new F.FlashSession({ decks: 8, penetration: 0.83, rng: C.createRng(1) });
    let since = 0;
    const gaps = [];
    for (let i = 0; i < 2000; i++) {
      const r = s.deal();
      if (r.newShoe) since = 0;
      since++;
      if (r.ask) {
        if (!r.endOfShoe) gaps.push(since);
        since = 0;
      }
    }
    assert.ok(gaps.length > 50);
    assert.ok(gaps.every((g) => g >= 5 && g <= 20), 'aralık dışı: ' + gaps.filter((g) => g < 5 || g > 20));
    assert.ok(gaps.includes(5) && gaps.includes(20), 'uç değerler de çıkmalı');
  });

  test('running count gösterilen kartlarla tutarlı', () => {
    const s = new F.FlashSession({ decks: 6, penetration: 0.75, rng: C.createRng(2) });
    let rc = 0;
    for (let i = 0; i < 1000; i++) {
      const r = s.deal();
      if (r.newShoe) rc = 0;
      rc += K.hiLoValue(r.card);
      assert.equal(s.runningCount(), rc);
    }
  });

  [[1, 0.66], [2, 0.75], [6, 0.83], [8, 0.75]].forEach(([decks, pen]) => {
    test(`${decks} deste %${Math.round(pen * 100)}: kesme kartında ayakkabı sonu sorusu, sonra yeni ayakkabı`, () => {
      const s = new F.FlashSession({ decks, penetration: pen, rng: C.createRng(decks) });
      const cut = Math.round(decks * 52 * pen);
      let r;
      for (let i = 1; i <= cut; i++) {
        r = s.deal();
        assert.equal(r.endOfShoe, i === cut, 'kart ' + i);
        assert.equal(r.newShoe, false);
      }
      assert.equal(r.ask, true);
      const next = s.deal();
      assert.equal(next.newShoe, true);
      assert.equal(s.shoeNumber, 2);
      assert.equal(s.runningCount(), K.hiLoValue(next.card));
    });
  });

  test('cevap kontrolü', () => {
    const s = new F.FlashSession({ decks: 1, rng: C.createRng(3) });
    for (let i = 0; i < 10; i++) s.deal();
    const rc = s.runningCount();
    assert.deepEqual(s.check(rc), { ok: true, expected: rc });
    assert.equal(s.check(rc + 1).ok, false);
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
