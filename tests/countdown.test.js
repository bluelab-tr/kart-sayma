(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const C = BJ.cards;
  const K = BJ.count;
  const D = BJ.countdown;

  [1, 2, 6, 8].forEach((decks) => {
    test(`normal mod, ${decks} deste: tüm kartlar gelir, son sayım 0`, () => {
      const cd = new D.Countdown({ decks, rng: C.createRng(decks) });
      assert.equal(cd.total(), decks * 52);
      const counter = new K.Counter();
      let card;
      while ((card = cd.next())) counter.add(card);
      assert.equal(cd.isDone(), true);
      assert.equal(cd.shown(), decks * 52);
      assert.equal(counter.running, 0);
      assert.equal(cd.expectedCount(), 0);
      assert.equal(cd.next(), null);
    });
  });

  test('normal mod değerlendirme: yalnızca 0 doğru', () => {
    const cd = new D.Countdown({ decks: 1, rng: C.createRng(1) });
    assert.equal(cd.evaluate(0).ok, true);
    assert.equal(cd.evaluate(1).ok, false);
    assert.equal(cd.evaluate(-1).ok, false);
    assert.equal(cd.expectedGroup(), null);
  });

  test('zor mod: 51 kart, son sayım = −(gizli kartın değeri)', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const cd = new D.Countdown({ decks: 1, hideOne: true, rng: C.createRng(seed) });
      assert.equal(cd.total(), 51);
      const counter = new K.Counter();
      let card;
      while ((card = cd.next())) counter.add(card);
      assert.equal(counter.running, 0 - K.hiLoValue(cd.hidden)); // 0 − x: nötr kartta −0 oluşmasın
      assert.equal(cd.expectedCount(), counter.running);
    }
  });

  test('zor mod: grup eşlemesi (son sayım −1 → düşük, 0 → nötr, +1 → yüksek)', () => {
    const seen = new Set();
    for (let seed = 1; seed <= 200; seed++) {
      const cd = new D.Countdown({ decks: 1, hideOne: true, rng: C.createRng(seed) });
      const expected = { '-1': 'low', '0': 'neutral', '1': 'high' }[String(cd.expectedCount())];
      assert.equal(cd.expectedGroup(), expected);
      seen.add(expected);
    }
    assert.equal(seen.size, 3, 'üç grup da örneklerde çıkmalı');
  });

  test('zor mod değerlendirme: sayım ve grup ikisi de doğru olmalı', () => {
    const cd = new D.Countdown({ decks: 1, hideOne: true, rng: C.createRng(5) });
    const n = cd.expectedCount();
    const g = cd.expectedGroup();
    const wrongGroup = g === 'low' ? 'high' : 'low';
    assert.deepEqual(cd.evaluate(n, g), { ok: true, countOk: true, groupOk: true, expectedCount: n, expectedGroup: g });
    assert.equal(cd.evaluate(n, wrongGroup).ok, false);
    assert.equal(cd.evaluate(n + 1, g).ok, false);
    assert.equal(cd.evaluate(n, undefined).ok, false);
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
