(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const C = BJ.cards;
  const ST = BJ.strategy;
  const DR = BJ.drill;

  test('hücre sayıları: sert 15×10, yumuşak 8×10, çift 10×10', () => {
    assert.equal(DR.cells('hard').length, 150);
    assert.equal(DR.cells('soft').length, 80);
    assert.equal(DR.cells('pair').length, 100);
    assert.equal(DR.cells('all').length, 330);
  });

  test('anahtar biçimi gidiş-dönüş', () => {
    DR.cells('all').forEach((c) => assert.deepEqual(DR.parseKey(DR.cellKey(c)), c));
    assert.equal(DR.cellKey({ kind: 'hard', row: 16, up: '10' }), 'H16v10');
    assert.equal(DR.cellKey({ kind: 'pair', row: 'A', up: 'A' }), 'PAvA');
    assert.equal(DR.parseKey('X1v2'), null);
  });

  test('el anahtarının Türkçe etiketi', () => {
    assert.equal(DR.keyLabel('H16v10'), 'Sert 16 vs 10');
    assert.equal(DR.keyLabel('S18v2'), 'Yumuşak A,7 vs 2');
    assert.equal(DR.keyLabel('P8vA'), '8,8 vs A');
    assert.equal(DR.keyLabel('PAvA'), 'A,A vs A');
    assert.equal(DR.keyLabel('bozuk'), 'bozuk');
  });

  test('her hücre için üretilen el o hücreye denk gelir', () => {
    const rng = C.createRng(10);
    DR.cells('all').forEach((cell) => {
      for (let i = 0; i < 5; i++) {
        const cards = DR.makeHand(rng, cell);
        assert.equal(cards.length, 2);
        const v = ST.handValue(cards);
        const pk = ST.pairKey(cards);
        if (cell.kind === 'pair') assert.equal(pk, cell.row);
        else {
          assert.equal(pk, null, 'çift olmamalı: ' + cards.map((c) => c.rank));
          assert.equal(v.total, cell.row);
          assert.equal(v.soft, cell.kind === 'soft');
        }
      }
    });
  });

  test('soru cevabı strateji motorunun kararıyla aynı (4 kural kombinasyonu)', () => {
    const rng = C.createRng(11);
    [{ h17: true, surrender: false }, { h17: false, surrender: false }, { h17: true, surrender: true }, { h17: false, surrender: true }]
      .forEach((rules) => {
        for (let i = 0; i < 300; i++) {
          const q = DR.makeQuestion(rng, { rules });
          assert.equal(q.answer, ST.decide(q.cards, q.up, rules).action);
          assert.equal(ST.upKey(q.up), q.cell.up);
          if (!rules.surrender) assert.notEqual(q.answer, 'R');
        }
      });
  });

  test('filtre yalnızca seçilen tür eller üretir', () => {
    const rng = C.createRng(12);
    ['hard', 'soft', 'pair'].forEach((f) => {
      for (let i = 0; i < 200; i++) assert.equal(DR.makeQuestion(rng, { filter: f }).cell.kind, f);
    });
  });

  const DV = BJ.deviations;
  const RULESETS = [{ h17: true, surrender: false }, { h17: false, surrender: false }, { h17: true, surrender: true }, { h17: false, surrender: true }];
  const decideQ = (q, rules) => DV.decide(q.cards, q.up, rules, q.tc, q.fromSplit ? { fromSplit: true } : undefined);

  test('sapma soruları: her senaryo doğru eli üretir, cevap motorla aynı', () => {
    const rng = C.createRng(21);
    RULESETS.forEach((rules) => {
      DR.SCENARIOS.forEach(([sc]) => {
        for (let i = 0; i < 60; i++) {
          const q = DR.makeDeviationQuestion(rng, { rules, scenario: sc });
          assert.ok(Number.isInteger(q.tc));
          assert.equal(q.answer, decideQ(q, rules).action);
          assert.equal(q.insurance === undefined, ST.upKey(q.up) !== 'A', 'sigorta yalnızca krupiye A iken');
          if (sc === 'ins') assert.equal(q.insurance, q.tc >= 3);
          if (sc === '16v10' || sc === '15v10') {
            const v = ST.handValue(q.cards);
            assert.equal(v.soft, false);
            assert.equal(v.total, sc === '16v10' ? 16 : 15);
            assert.equal(ST.upKey(q.up), '10');
            assert.equal(q.deviation.id, sc);
            // teslim mümkün olmayan biçimde gelir → cevap hiçbir zaman R değil
            assert.notEqual(q.answer, 'R');
            if (rules.surrender) assert.ok(q.cards.length === 3 || q.fromSplit, 'LS açıkken 3 kart veya bölünmüş el');
            assert.equal(q.answer, q.tc >= q.deviation.threshold ? 'S' : 'H');
          }
          if (sc === 'TTv5' || sc === 'TTv6') {
            assert.equal(ST.pairKey(q.cards), '10');
            assert.equal(q.answer, q.tc >= q.deviation.threshold ? 'P' : 'S');
          }
          if (sc === 'pair88') {
            assert.equal(ST.pairKey(q.cards), '8');
            assert.equal(q.answer, 'P');
            assert.equal(q.deviation.id, 'pair88');
          }
        }
      });
    });
  });

  test('sapma sorularında TC eşiğin hem altında hem üstünde çıkar', () => {
    const rng = C.createRng(22);
    ['ins', '16v10', '15v10', 'TTv5', 'TTv6'].forEach((sc) => {
      const th = DV.byId(sc).threshold;
      let below = 0, atOrAbove = 0;
      for (let i = 0; i < 200; i++) {
        const q = DR.makeDeviationQuestion(rng, { rules: {}, scenario: sc });
        if (q.tc < th) below++; else atOrAbove++;
        assert.ok(q.tc >= th - 3 && q.tc <= th + 3);
      }
      assert.ok(below > 40 && atOrAbove > 40, `${sc}: altı ${below}, üstü ${atOrAbove}`);
    });
  });

  test('senaryo torbası: her 11 soruluk dilimde her senaryo ağırlığı kadar gelir', () => {
    const rng = C.createRng(25);
    const next = DR.scenarioBag(rng);
    const expected = Object.fromEntries(DR.SCENARIOS);
    for (let round = 0; round < 20; round++) {
      const counts = {};
      for (let i = 0; i < 11; i++) { const s = next(); counts[s] = (counts[s] || 0) + 1; }
      assert.deepEqual(counts, expected);
    }
  });

  test('Ders 6: torbayla 15 soruluk turda sigorta ve 5 sapmanın hepsi gelir', () => {
    const rng = C.createRng(26);
    for (let t = 0; t < 50; t++) {
      const bag = DR.scenarioBag(rng);
      const seen = new Set();
      for (let i = 0; i < 15; i++) {
        const q = BJ.lessons.genDeviation(rng, {}, bag);
        seen.add(q.scenario);
        if (q.scenario === 'ins') assert.equal(q.insurance !== undefined, true);
      }
      ['ins', '16v10', '15v10', 'TTv5', 'TTv6', 'pair88'].forEach((s) => assert.ok(seen.has(s), s));
    }
  });

  test('karışık senaryo seçimi: hepsi çıkar', () => {
    const rng = C.createRng(23);
    const seen = new Set();
    for (let i = 0; i < 500; i++) seen.add(DR.makeDeviationQuestion(rng, { rules: {} }).scenario);
    assert.equal(seen.size, 6);
  });

  test('TC’li pratik soruları: filtreye uyar, cevap motorla aynı, A’da sigorta', () => {
    const rng = C.createRng(24);
    RULESETS.forEach((rules) => {
      ['all', 'hard', 'soft', 'pair'].forEach((filter) => {
        for (let i = 0; i < 150; i++) {
          const q = DR.makeCountedQuestion(rng, { rules, filter });
          if (filter !== 'all') assert.equal(q.cell.kind, filter, `${filter}: ${q.scenario}`);
          assert.ok(Number.isInteger(q.tc));
          assert.equal(q.answer, decideQ(q, rules).action);
          assert.equal(q.insurance === undefined, ST.upKey(q.up) !== 'A');
          assert.equal(ST.upKey(q.up), q.cell.up);
        }
      });
    });
  });

  test('ağırlık: hata oranıyla artar', () => {
    assert.equal(DR.weight(undefined), 1);
    assert.equal(DR.weight({ asked: 4, correct: 4 }), 1);
    assert.equal(DR.weight({ asked: 2, correct: 0 }), 5);
    assert.equal(DR.weight({ asked: 4, correct: 2 }), 3);
  });

  test('zayıf el daha sık sorulur', () => {
    const rng = C.createRng(13);
    const byHand = { H16v10: { asked: 3, correct: 0 } };   // ağırlık 5, diğerleri 1
    let hits = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) if (DR.cellKey(DR.pickCell(rng, 'hard', byHand)) === 'H16v10') hits++;
    // beklenen oran 5 / (149 + 5) ≈ %3,25; ağırlıksız %0,67
    const rate = hits / N;
    assert.ok(rate > 0.025 && rate < 0.04, 'oran ' + rate);
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
