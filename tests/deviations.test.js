(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const DV = BJ.deviations;
  const ST = BJ.strategy;

  const H17 = { h17: true, surrender: false };
  const S17 = { h17: false, surrender: false };
  const H17LS = { h17: true, surrender: true };
  const S17LS = { h17: false, surrender: true };
  const act = (cards, up, rules, tc, ctx) => DV.decide(cards, up, rules, tc, ctx).action;

  test('sigorta: TC ≥ +3', () => {
    assert.equal(DV.takeInsurance(2), false);
    assert.equal(DV.takeInsurance(3), true);
    assert.equal(DV.takeInsurance(-4), false);
    assert.equal(DV.takeInsurance(10), true);
  });

  test('TC tam sayı (floor) olmalı', () => {
    assert.throws(() => DV.takeInsurance(2.9));
    assert.throws(() => DV.decide(['10', '6'], '10', H17, 0.5));
  });

  test('floor ile eşik: ham TC +2,9 → floor +2 → sigorta yok; −0,2 → −1 → 16v10 çek', () => {
    const tcIns = BJ.count.trueCount(29, 10);          // 2,9 → 2
    assert.equal(DV.takeInsurance(tcIns), false);
    const tc16 = BJ.count.trueCount(-1, 5);            // −0,2 → −1
    assert.equal(tc16, -1);
    assert.equal(act(['10', '6'], '10', H17, tc16), 'H');
    assert.equal(act(['10', '6'], '10', H17, BJ.count.trueCount(2, 5)), 'S');   // +0,4 → 0
  });

  [['H17', H17], ['S17', S17]].forEach(([name, rules]) => {
    test(`${name}: 5 sapmanın eşiğin hemen altı ve üstü`, () => {
      // #2 16 vs 10, TC ≥ 0
      assert.equal(act(['10', '6'], '10', rules, -1), 'H');
      assert.equal(act(['10', '6'], '10', rules, 0), 'S');
      assert.equal(act(['9', '7'], 'K', rules, 0), 'S');           // resimli krupiye kartı = 10
      // #3 15 vs 10, TC ≥ +4
      assert.equal(act(['10', '5'], '10', rules, 3), 'H');
      assert.equal(act(['10', '5'], '10', rules, 4), 'S');
      // #4 10,10 vs 5, TC ≥ +5
      assert.equal(act(['10', '10'], '5', rules, 4), 'S');
      assert.equal(act(['10', '10'], '5', rules, 5), 'P');
      // #5 10,10 vs 6, TC ≥ +4
      assert.equal(act(['10', '10'], '6', rules, 3), 'S');
      assert.equal(act(['10', '10'], '6', rules, 4), 'P');
    });
  });

  test('sapma bilgisi: numara, eşik, uygulandı mı, basic hamle', () => {
    const r = DV.decide(['10', '6'], '10', H17, 0);
    assert.deepEqual(r, { action: 'S', basicAction: 'H', code: 'H', deviation: { id: '16v10', no: 2, threshold: 0, applied: true } });
    const below = DV.decide(['K', 'Q'], '6', H17, 3);
    assert.deepEqual(below.deviation, { id: 'TTv6', no: 5, threshold: 4, applied: false });
    assert.equal(below.action, 'S');
  });

  test('10,10: tüm 10 değerli ikililer (K,Q / J,10) çift sayılır', () => {
    assert.equal(act(['K', 'Q'], '5', H17, 5), 'P');
    assert.equal(act(['J', '10'], '6', H17, 4), 'P');
  });

  test('3+ kartlı 15/16 vs 10: sapma geçerli', () => {
    assert.equal(act(['10', '4', '2'], '10', H17, -1), 'H');
    assert.equal(act(['10', '4', '2'], '10', H17, 0), 'S');
    assert.equal(act(['7', '5', '3'], 'Q', H17, 4), 'S');
    assert.equal(act(['7', '5', '3'], 'Q', H17, 3), 'H');
  });

  test('yumuşak 15/16 vs 10: sapma yok', () => {
    assert.equal(DV.decide(['A', '5'], '10', H17, 5).deviation, null);
    assert.equal(act(['A', '5'], '10', H17, 5), 'H');
    assert.equal(act(['A', '4'], '10', H17, 5), 'H');
  });

  test('sapma olmayan ellerde TC hamleyi değiştirmez', () => {
    const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
    [-5, 0, 3, 8].forEach((tc) => {
      ranks.forEach((a) => ranks.forEach((b) => ST.UPS.forEach((up) => {
        const cards = [a, b];
        if (DV.match(cards, up)) return;
        assert.equal(act(cards, up, H17, tc), ST.decide(cards, up, H17).action, `${a},${b} vs ${up} @ ${tc}`);
      })));
    });
  });

  // ---- 8,8 vs 10
  test('8,8 vs 10: her TC’de böl, 16 vs 10 sapması uygulanmaz', () => {
    for (let tc = -10; tc <= 10; tc++) {
      [H17, S17, H17LS, S17LS].forEach((rules) => {
        const r = DV.decide(['8', '8'], '10', rules, tc);
        assert.equal(r.action, 'P', `TC ${tc}`);
        assert.equal(r.deviation.id, 'pair88');
        assert.equal(r.deviation.applied, false);
      });
    }
    assert.equal(act(['8', '8'], 'K', H17, 5), 'P');
  });

  test('8,8 vs 10 bölünemiyorsa sert 16: sapma uygulanır', () => {
    assert.equal(act(['8', '8'], '10', H17, -1, { canSplit: false }), 'H');
    assert.equal(act(['8', '8'], '10', H17, 0, { canSplit: false }), 'S');
    const r = DV.decide(['8', '8'], '10', H17, 0, { canSplit: false });
    assert.equal(r.deviation.id, '16v10');
  });

  test('8,8 dışındaki 16’lar (10,6 / 9,7) sapmaya tabidir', () => {
    assert.equal(act(['9', '7'], '10', H17, 0), 'S');
    assert.equal(act(['10', '6'], '10', H17, 0), 'S');
  });

  // ---- Late surrender
  test('LS: iki kartlı 16/15 vs 10’da teslim her TC’de önce gelir', () => {
    [-3, 0, 4, 8].forEach((tc) => {
      assert.equal(act(['10', '6'], '10', H17LS, tc), 'R', '16 @ ' + tc);
      assert.equal(act(['10', '5'], '10', H17LS, tc), 'R', '15 @ ' + tc);
      assert.equal(act(['10', '6'], '10', S17LS, tc), 'R');
    });
    assert.equal(DV.decide(['10', '6'], '10', H17LS, 0).deviation.preempted, 'surrender');
  });

  test('LS: teslim mümkün değilse (3 kart / bölünmüş el) sapma uygulanır', () => {
    assert.equal(act(['10', '4', '2'], '10', H17LS, 0), 'S');
    assert.equal(act(['10', '4', '2'], '10', H17LS, -1), 'H');
    assert.equal(act(['10', '6'], '10', H17LS, 0, { fromSplit: true }), 'S');
    assert.equal(act(['10', '5'], '10', H17LS, 4, { fromSplit: true }), 'S');
    assert.equal(act(['10', '5'], '10', H17LS, 3, { fromSplit: true }), 'H');
  });

  test('LS: 10,10 sapmaları değişmez', () => {
    assert.equal(act(['10', '10'], '5', H17LS, 5), 'P');
    assert.equal(act(['10', '10'], '6', S17LS, 3), 'S');
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
