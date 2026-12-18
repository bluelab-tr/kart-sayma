(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const ST = BJ.strategy;
  const FIX = h.fixtures.strategyTables;
  const UPS = ST.UPS;

  // ---- Tam tablo: 4 kombinasyon × (17 sert + 8 yumuşak + 10 çift) × 10 = 350 hücre/kombinasyon
  Object.keys(FIX).forEach((name) => {
    const { rules, table } = FIX[name];
    test(`${name}: tablonun tüm hücreleri (350) beklenen değerle aynı`, () => {
      let cells = 0;
      const diffs = [];
      ['hard', 'soft', 'pair'].forEach((kind) => {
        assert.deepEqual(Object.keys(table[kind]).sort(), ST.ROWS[kind].map(String).sort(), kind + ' satırları');
        ST.ROWS[kind].forEach((row) => {
          const expected = table[kind][row].split(' ');
          assert.equal(expected.length, 10, `${kind} ${row} fixture sütun sayısı`);
          UPS.forEach((up, i) => {
            cells++;
            const got = ST.tableCode(kind, row, up, rules);
            if (got !== expected[i]) diffs.push(`${kind} ${row} vs ${up}: beklenen ${expected[i]}, gelen ${got}`);
          });
        });
      });
      assert.equal(cells, 350);
      assert.deepEqual(diffs, []);
    });
  });

  const H17 = { h17: true, surrender: false };
  const S17 = { h17: false, surrender: false };
  const H17LS = { h17: true, surrender: true };
  const S17LS = { h17: false, surrender: true };
  const act = (cards, up, rules, ctx) => ST.decide(cards, up, rules, ctx).action;

  test('kural varsayılanı H17, surrender kapalı', () => {
    assert.equal(act(['6', '5'], 'A', {}), 'D');
    assert.equal(act(['10', '6'], '10', {}), 'H');
  });

  test('H17/S17 farkları: 11 vs A, A,8 vs 6, A,7 vs 2', () => {
    assert.equal(act(['6', '5'], 'A', H17), 'D');
    assert.equal(act(['6', '5'], 'A', S17), 'H');
    assert.equal(act(['A', '8'], '6', H17), 'D');
    assert.equal(act(['A', '8'], '6', S17), 'S');
    assert.equal(act(['A', '7'], '2', H17), 'D');
    assert.equal(act(['A', '7'], '2', S17), 'S');
  });

  test('el değeri: sert/yumuşak, çok kartlı, as düşmesi', () => {
    assert.deepEqual(ST.handValue(['A', '6']), { total: 17, soft: true });
    assert.deepEqual(ST.handValue(['A', '2', '3']), { total: 16, soft: true });
    assert.deepEqual(ST.handValue(['A', '6', '9']), { total: 16, soft: false });
    assert.deepEqual(ST.handValue(['A', 'A']), { total: 12, soft: true });
    assert.deepEqual(ST.handValue(['A', 'A', 'K']), { total: 12, soft: false });
    assert.deepEqual(ST.handValue(['K', 'Q']), { total: 20, soft: false });
    assert.deepEqual(ST.handValue(['A', 'K']), { total: 21, soft: true });
  });

  test('resimli kartlar: krupiyede 10 sütunu, elde 10 çifti', () => {
    assert.equal(ST.upKey('K'), '10');
    assert.equal(ST.pairKey(['K', '10']), '10');
    assert.equal(ST.pairKey(['J', 'Q']), '10');
    assert.equal(ST.pairKey(['9', '10']), null);
    assert.equal(act(['10', '6'], 'Q', H17), act(['10', '6'], '10', H17));
    assert.equal(act(['K', 'J'], '6', H17), 'S');
  });

  test('5,5 → sert 10 gibi; A,A her zaman böl', () => {
    UPS.forEach((up) => assert.equal(act(['5', '5'], up, H17), act(['6', '4'], up, H17), '5,5 vs ' + up));
    UPS.forEach((up) => assert.equal(act(['A', 'A'], up, H17), 'P'));
  });

  test('3+ kartlı elde double yok: D → çek, Ds → dur', () => {
    assert.equal(act(['6', '5'], '6', H17), 'D');
    assert.equal(act(['2', '4', '5'], '6', H17), 'H');           // sert 11 üç kart
    assert.equal(act(['A', '7'], '3', H17), 'D');
    assert.equal(act(['A', '2', '5'], '3', H17), 'S');           // yumuşak 18 üç kart: Ds → dur
    assert.equal(act(['A', '2', '4'], '4', H17), 'H');           // yumuşak 17 üç kart: D → çek
    assert.equal(act(['A', '2', '3'], '5', H17), 'H');           // yumuşak 16 üç kart vs 5: D → çek
  });

  test('3+ kartlı yumuşak el doğru satırdan okunur (A,2,3 = yumuşak 16)', () => {
    const r = ST.decide(['A', '2', '3'], '5', H17);
    assert.equal(r.source, 'soft');
    assert.equal(r.code, 'D');
  });

  test('bölme yasakken (ör. tekrar bölme sınırı) çift toplamıyla oynanır', () => {
    assert.equal(act(['8', '8'], '10', H17, { canSplit: false }), 'H');   // sert 16 vs 10
    assert.equal(act(['A', 'A'], '6', H17, { canSplit: false }), 'H');   // yumuşak 12
    assert.equal(act(['9', '9'], '6', H17, { canSplit: false }), 'S');
  });

  test('surrender: iki kartta teslim; 3+ kart veya bölünmüş elde yedeğe düşer', () => {
    assert.equal(act(['10', '6'], '10', H17LS), 'R');
    assert.equal(act(['10', '6'], '9', H17LS), 'R');
    assert.equal(act(['10', '5'], 'A', H17LS), 'R');
    assert.equal(act(['10', '5'], 'A', S17LS), 'H');
    assert.equal(act(['10', '7'], 'A', H17LS), 'R');
    assert.equal(act(['10', '7'], 'A', S17LS), 'S');
    assert.equal(act(['4', '5', '7'], '10', H17LS), 'H');     // 3 kartlı 16: Rh → çek
    assert.equal(act(['4', '6', '7'], 'A', H17LS), 'S');      // 3 kartlı 17: Rs → dur
    assert.equal(act(['10', '6'], '10', H17LS, { fromSplit: true }), 'H');
  });

  test('surrender: 8,8 vs A (H17) teslim, olmazsa böl; S17\'de böl', () => {
    assert.equal(act(['8', '8'], 'A', H17LS), 'R');
    assert.equal(act(['8', '8'], 'A', H17LS, { fromSplit: true }), 'P');
    assert.equal(act(['8', '8'], 'A', S17LS), 'P');
    assert.equal(act(['8', '8'], '10', H17LS), 'P');           // 8,8 vs 10: teslim değil böl
    assert.equal(act(['8', '8'], 'A', H17), 'P');
  });

  test('surrender kapalıyken hiçbir kararda R çıkmaz', () => {
    const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
    [H17, S17].forEach((rules) => {
      ranks.forEach((a) => ranks.forEach((b) => UPS.forEach((up) => {
        assert.notEqual(act([a, b], up, rules), 'R', `${a},${b} vs ${up}`);
      })));
    });
  });

  test('geçersiz girdiler hata verir', () => {
    assert.throws(() => ST.decide(['1', '5'], '6', H17));
    assert.throws(() => ST.decide(['5', '6'], 'X', H17));
    assert.throws(() => ST.tableCode('yok', 5, '6', H17));
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
