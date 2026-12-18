(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const C = BJ.cards;
  const K = BJ.count;
  const L = BJ.lessons;
  const S = BJ.storage;

  // ---------- Geçme koşulları
  test('streak: 20 arka arkaya doğru; bir yanlış sıfırlar', () => {
    const t = new L.Tracker({ type: 'streak', target: 20 });
    for (let i = 0; i < 19; i++) assert.equal(t.record(true).passed, false);
    t.record(false);
    assert.equal(t.streak, 0);
    for (let i = 0; i < 19; i++) t.record(true);
    assert.equal(t.passed, false);
    assert.equal(t.record(true).passed, true);
    assert.equal(t.progressText(), 'Arka arkaya doğru: 20 / 20');
  });

  test('set 10/8: 8 doğruya ulaşınca geçer (gerekirse erken)', () => {
    const early = new L.Tracker({ type: 'set', size: 10, need: 8 });
    for (let i = 0; i < 7; i++) assert.equal(early.record(true).passed, false);
    assert.equal(early.record(true).passed, true);              // 8. soruda 8 doğru

    const mixed = new L.Tracker({ type: 'set', size: 10, need: 8 });
    // D Y D D Y D D D D → 9 soruda 7 doğru, henüz geçmedi
    [true, false, true, true, false, true, true, true, true].forEach((ok) => assert.equal(mixed.record(ok).passed, false));
    assert.equal(mixed.correctInSet(), 7);
    assert.equal(mixed.record(true).passed, true);              // 10. soruda 8 doğru
  });

  test('set 10/8: 3. yanlışta tur başarısız, yeni tur başlar', () => {
    const t = new L.Tracker({ type: 'set', size: 10, need: 8 });
    t.record(false); t.record(true); t.record(false);
    const r = t.record(false);
    assert.deepEqual(r, { passed: false, setFailed: true });
    assert.equal(t.results.length, 0);
    assert.equal(t.setsFailed, 1);
    for (let i = 0; i < 7; i++) assert.equal(t.record(true).passed, false);
    assert.equal(t.record(true).passed, true);
  });

  test('set 5/4 (Ders 2b): 2. başarısız seride tur biter', () => {
    const t = new L.Tracker({ type: 'set', size: 5, need: 4 });
    t.record(true); t.record(false);
    assert.equal(t.record(false).setFailed, true);
    ['ok', 'ok', 'x', 'ok'].forEach((v) => t.record(v === 'ok'));
    assert.equal(t.passed, false);
    assert.equal(t.record(true).passed, true);
  });

  // ---------- Kilit ve ilerleme
  test('kilit: yalnızca Ders 1 açık; ders geçilince sonraki açılır', () => {
    const data = {};
    assert.equal(L.isUnlocked(data, '1'), true);
    assert.equal(L.isUnlocked(data, '2'), false);
    assert.equal(L.isUnlocked(data, '4'), false);
    L.markPartPassed(data, '1', 'a');
    assert.equal(L.isUnlocked(data, '2'), true);
    assert.equal(L.isUnlocked(data, '3'), false);
    assert.equal(L.isUnlocked(data, '99'), false);
  });

  test('çok bölümlü ders: tüm bölümler geçilmeden ders geçilmez', () => {
    const data = {};
    L.markPartPassed(data, '1', 'a');
    let r = L.markPartPassed(data, '2', 'b');
    assert.deepEqual(r, { lessonPassed: false, newlyPassed: false });
    assert.equal(L.isUnlocked(data, '3'), false);
    r = L.markPartPassed(data, '2', 'a', '2026-12-18T10:00:00Z');
    assert.deepEqual(r, { lessonPassed: true, newlyPassed: true });
    assert.equal(data['2'].passedAt, '2026-12-18T10:00:00Z');
    assert.equal(L.isUnlocked(data, '3'), true);
    // tekrar geçmek "yeni" sayılmaz, tarih değişmez
    r = L.markPartPassed(data, '2', 'a', '2027-01-01T00:00:00Z');
    assert.deepEqual(r, { lessonPassed: true, newlyPassed: false });
    assert.equal(data['2'].passedAt, '2026-12-18T10:00:00Z');
  });

  test('bilinmeyen ders/bölüm hata verir', () => {
    assert.throws(() => L.markPartPassed({}, '9', 'a'));
    assert.throws(() => L.markPartPassed({}, '1', 'z'));
  });

  test('ders verisi normalize: sahte "passed" bayrağı kabul edilmez, bölümlerden hesaplanır', () => {
    const raw = {
      '1': { passed: true, parts: { a: true } },
      '2': { passed: true, parts: { a: true } },          // b eksik → geçilmemiş
      '3': { passed: true },                              // bölüm yok
      '5': { passed: true, parts: {} },                   // henüz alıştırması olmayan ders
      'x': { passed: true }
    };
    const n = L.normalizeLessons(raw);
    assert.equal(n['1'].passed, true);
    assert.equal(n['2'].passed, false);
    assert.deepEqual(n['2'].parts, { a: true });
    assert.equal(n['3'].passed, false);
    assert.equal(n['5'].passed, false);
    assert.equal(n.x, undefined);
    assert.deepEqual(L.normalizeLessons('bozuk'), {});
  });

  test('ilerleme localStorage üzerinden korunur', () => {
    const b = S.memoryBackend();
    const st = S.createStore(b);
    st.update((d) => L.markPartPassed(d.lessons, '1', 'a'));
    const st2 = S.createStore(b);
    assert.equal(st2.data().lessons['1'].passed, true);
    assert.equal(L.isUnlocked(st2.data().lessons, '2'), true);
  });

  // ---------- Üreteçler
  test('Ders 1 kartı ve cevabı', () => {
    const rng = C.createRng(1);
    const seen = new Set();
    for (let i = 0; i < 500; i++) {
      const q = L.genHiLo(rng);
      assert.equal(q.answer, K.hiLoValue(q.card));
      seen.add(q.answer);
    }
    assert.equal(seen.size, 3);
  });

  test('Ders 2a çiftleri: cevap = iki kartın toplamı, −2…+2 hepsi çıkar', () => {
    const rng = C.createRng(2);
    const seen = new Set();
    for (let i = 0; i < 500; i++) {
      const q = L.genPair(rng);
      assert.equal(q.cards.length, 2);
      assert.equal(q.answer, K.hiLoValue(q.cards[0]) + K.hiLoValue(q.cards[1]));
      seen.add(q.answer);
    }
    assert.deepEqual([...seen].sort(), [-1, -2, 0, 1, 2].sort());
  });

  test('Ders 2b serisi: 20 farklı kart, cevap running count', () => {
    const rng = C.createRng(3);
    for (let i = 0; i < 50; i++) {
      const q = L.genSeries(rng, 20);
      assert.equal(q.cards.length, 20);
      assert.equal(new Set(q.cards.map(C.cardLabel)).size, 20);
      assert.equal(q.answer, K.runningCount(q.cards));
    }
  });

  test('Ders 5: üç bölüm (sert/yumuşak/çift), her biri 20 sorudan 18; Ders 6: 15 sorudan 14', () => {
    const l5 = L.getLesson('5');
    assert.deepEqual(l5.parts.map((p) => [p.id, p.filter, p.pass.size, p.pass.need]), [['a', 'hard', 20, 18], ['b', 'soft', 20, 18], ['c', 'pair', 20, 18]]);
    const l6 = L.getLesson('6');
    assert.deepEqual(l6.parts.map((p) => [p.kind, p.pass.size, p.pass.need]), [['deviation', 15, 14]]);
  });

  test('Ders 5 soruları seçilen el türünden ve etkin kurallara göre', () => {
    const rng = C.createRng(5);
    const S17 = { h17: false, surrender: false };
    ['hard', 'soft', 'pair'].forEach((f) => {
      for (let i = 0; i < 100; i++) {
        const q = L.genStrategy(rng, f, S17);
        assert.equal(q.cell.kind, f);
        assert.equal(q.answer, BJ.strategy.decide(q.cards, q.up, S17).action);
      }
    });
  });

  test('Ders 6 kilidi ve 1–6 sırası', () => {
    const data = {};
    ['1', '2', '3', '4'].forEach((id) => L.getLesson(id).parts.forEach((p) => L.markPartPassed(data, id, p.id)));
    assert.equal(L.isUnlocked(data, '5'), true);
    assert.equal(L.isUnlocked(data, '6'), false);
    L.markPartPassed(data, '5', 'a');
    L.markPartPassed(data, '5', 'b');
    assert.equal(L.isUnlocked(data, '6'), false);
    L.markPartPassed(data, '5', 'c');
    assert.equal(L.isUnlocked(data, '6'), true);
  });

  test('Ders 4 bahis soruları: iki tür de, cevap max(1, TC−1)', () => {
    const rng = C.createRng(4);
    const types = new Set();
    const bets = new Set();
    for (let i = 0; i < 500; i++) {
      const q = L.genBet(rng);
      types.add(q.type);
      bets.add(q.answer);
      if (q.type === 'rc') assert.equal(q.tc, K.trueCount(q.rc, q.decks));
      assert.equal(q.answer, Math.max(1, q.tc - 1));
    }
    assert.equal(types.size, 2);
    assert.ok(bets.has(1) && bets.has(5), 'hem minimum hem yüksek bahisler çıkmalı');
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
