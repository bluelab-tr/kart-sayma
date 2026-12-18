(function (h) {
  'use strict';
  const { test, assert, BJ } = h;
  const S = BJ.storage;

  function fakeBackend(initial) {
    const b = S.memoryBackend();
    if (initial !== undefined) b.setItem(S.KEY, initial);
    return b;
  }

  test('boş depolama → varsayılanlar (H17, LS kapalı, 6 deste, %75)', () => {
    const st = S.createStore(fakeBackend());
    assert.deepEqual(st.data(), S.defaults());
    assert.equal(st.settings().h17, true);
    assert.equal(st.settings().surrender, false);
    assert.equal(st.settings().decks, 6);
    assert.equal(st.settings().penetration, 0.75);
    assert.equal(st.settings().countdownDecks, 1);
  });

  test('bozuk JSON çökertmez → varsayılanlar', () => {
    const st = S.createStore(fakeBackend('{bozuk json'));
    assert.deepEqual(st.data(), S.defaults());
  });

  test('farklı sürüm → varsayılanlar', () => {
    const st = S.createStore(fakeBackend(JSON.stringify({ version: 99, settings: { decks: 2 } })));
    assert.equal(st.settings().decks, 6);
  });

  test('geçersiz ayar değerleri ayıklanır, geçerliler korunur', () => {
    const raw = { version: 1, settings: { decks: 3, penetration: 0.83, speed: 'roket', h17: 'evet', surrender: true } };
    const d = S.normalize(raw);
    assert.equal(d.settings.decks, 6);
    assert.equal(d.settings.penetration, 0.83);
    assert.equal(d.settings.speed, 'orta');
    assert.equal(d.settings.h17, true);
    assert.equal(d.settings.surrender, true);
  });

  test('bozuk istatistikler düzeltilir', () => {
    const raw = { version: 1, stats: { deckCountdown: { runs: -3, correct: 'x', best: { 1: 30000, 5: 100, 2: -1 }, history: 'yok' } } };
    const dc = S.normalize(raw).stats.deckCountdown;
    assert.equal(dc.runs, 0);
    assert.equal(dc.correct, 0);
    assert.deepEqual(dc.best, { 1: 30000 });
    assert.deepEqual(dc.history, []);
  });

  test('ayar kaydedilir ve yeniden yüklenince korunur', () => {
    const b = fakeBackend();
    const st = S.createStore(b);
    st.set('decks', 8);
    st.set('h17', false);
    const st2 = S.createStore(b);
    assert.equal(st2.settings().decks, 8);
    assert.equal(st2.settings().h17, false);
  });

  test('geçersiz ayar set edilemez', () => {
    const st = S.createStore(fakeBackend());
    assert.throws(() => st.set('decks', 4));
    assert.throws(() => st.set('yok', 1));
    assert.equal(st.settings().decks, 6);
  });

  test('deste geri sayımı kaydı: sayaçlar, rekor yalnızca doğru denemeden', () => {
    const d = S.defaults();
    assert.equal(S.recordCountdown(d, { decks: 1, timeMs: 40000, ok: false }), false);
    assert.equal(d.stats.deckCountdown.best['1'], undefined);
    assert.equal(S.recordCountdown(d, { decks: 1, timeMs: 30000, ok: true }), true);
    assert.equal(S.recordCountdown(d, { decks: 1, timeMs: 35000, ok: true }), false);
    assert.equal(S.recordCountdown(d, { decks: 1, timeMs: 25000, ok: true }), true);
    assert.equal(S.recordCountdown(d, { decks: 2, timeMs: 60000, ok: true }), true);
    const dc = d.stats.deckCountdown;
    assert.equal(dc.runs, 5);
    assert.equal(dc.correct, 4);
    assert.deepEqual(dc.best, { 1: 25000, 2: 60000 });
    assert.equal(dc.history.length, 5);
  });

  test('zor mod rekoru normal moddan ayrı tutulur', () => {
    const d = S.defaults();
    S.recordCountdown(d, { decks: 1, timeMs: 30000, ok: true });
    assert.equal(S.recordCountdown(d, { decks: 1, timeMs: 20000, ok: true, hidden: true }), true);
    assert.deepEqual(d.stats.deckCountdown.best, { 1: 30000, '1z': 20000 });
    const n = S.normalize({ version: 1, stats: { deckCountdown: { best: { '1z': 5, '3z': 5, 'x': 5 } } } });
    assert.deepEqual(n.stats.deckCountdown.best, { '1z': 5 });
  });

  test('otomatik moddaki doğru deneme rekor sayılmaz ama geçmişe girer', () => {
    const d = S.defaults();
    assert.equal(S.recordCountdown(d, { decks: 1, timeMs: 10000, ok: true, auto: true }), false);
    assert.deepEqual(d.stats.deckCountdown.best, {});
    assert.equal(d.stats.deckCountdown.correct, 1);
    assert.equal(d.stats.deckCountdown.history[0].auto, true);
  });

  test('kart flaşı kaydı', () => {
    const d = S.defaults();
    S.recordFlash(d, { ok: true, responseMs: 1500.4 });
    S.recordFlash(d, { ok: false, responseMs: 2500 });
    assert.deepEqual(d.stats.cardFlash, { asked: 2, correct: 1, totalResponseMs: 4000 });
  });

  test('true count kaydı: sorulmayan adımlar sayılmaz', () => {
    const d = S.defaults();
    S.recordTrueCount(d, { ok: true, deck: true, bet: false });
    S.recordTrueCount(d, { ok: false, deck: false });
    S.recordTrueCount(d, { ok: true });
    assert.deepEqual(d.stats.trueCount, { asked: 3, correct: 2, deckAsked: 2, deckCorrect: 1, betAsked: 1, betCorrect: 0 });
  });

  test('sayaç bölümleri normalize edilir; bilinmeyen bölüm korunur', () => {
    const raw = { version: 1, stats: { cardFlash: { asked: 5, correct: 'x', totalResponseMs: -1 }, gelecek: { x: 1 } } };
    const d = S.normalize(raw);
    assert.deepEqual(d.stats.cardFlash, { asked: 5, correct: 0, totalResponseMs: 0 });
    assert.deepEqual(d.stats.trueCount, S.defaults().stats.trueCount);
    assert.deepEqual(d.stats.gelecek, { x: 1 });
  });

  test('strateji kaydı: toplam ve el bazında', () => {
    const d = S.defaults();
    S.recordStrategy(d, { key: 'H16v10', ok: false });
    S.recordStrategy(d, { key: 'H16v10', ok: true });
    S.recordStrategy(d, { key: 'PAvA', ok: true });
    assert.deepEqual(d.stats.strategy, { asked: 3, correct: 2, byHand: { H16v10: { asked: 2, correct: 1 }, PAvA: { asked: 1, correct: 1 } } });
  });

  test('strateji istatistiği normalize: bozuk el kayıtları atılır', () => {
    const raw = { version: 1, stats: { strategy: { asked: 4, correct: 3, byHand: {
      H16v10: { asked: 2, correct: 1 }, PAvA: { asked: 1, correct: 2 }, 'kötü': { asked: 1, correct: 1 }, S18v2: 'x' } } } };
    assert.deepEqual(S.normalize(raw).stats.strategy, { asked: 4, correct: 3, byHand: { H16v10: { asked: 2, correct: 1 } } });
  });

  test('sıfırlama: istatistikler / ders ilerlemesi ayrı ayrı; ayarlar korunur', () => {
    const b = S.memoryBackend();
    const st = S.createStore(b);
    st.set('h17', false);
    st.update((d) => {
      S.recordStrategy(d, { key: 'H16v10', ok: false });
      S.recordCountdown(d, { decks: 1, timeMs: 30000, ok: true });
      d.lessons['1'] = { passed: true, parts: { a: true } };
    });
    st.update((d) => S.resetStats(d));
    let d2 = S.createStore(b).data();
    assert.deepEqual(d2.stats, S.defaults().stats);
    assert.equal(d2.lessons['1'].passed, true);
    assert.equal(d2.settings.h17, false);
    st.update((d) => S.resetLessons(d));
    d2 = S.createStore(b).data();
    assert.deepEqual(d2.lessons, {});
    assert.equal(d2.settings.h17, false);
  });

  test('geçmiş en fazla 50 kayıt tutar (en yeniler)', () => {
    const d = S.defaults();
    for (let i = 0; i < 60; i++) S.recordCountdown(d, { decks: 1, timeMs: 1000 + i, ok: true });
    const hist = d.stats.deckCountdown.history;
    assert.equal(hist.length, S.HISTORY_LIMIT);
    assert.equal(hist[hist.length - 1].timeMs, 1059);
    assert.equal(hist[0].timeMs, 1010);
  });

  test('update kaydeder; reset varsayılana döner', () => {
    const b = fakeBackend();
    const st = S.createStore(b);
    st.update((d) => S.recordCountdown(d, { decks: 1, timeMs: 20000, ok: true }));
    assert.equal(S.createStore(b).data().stats.deckCountdown.runs, 1);
    st.reset();
    assert.deepEqual(st.data(), S.defaults());
    assert.deepEqual(S.createStore(b).data(), S.defaults());
  });

  test('yazma hatası (dolu/engelli depolama) çökertmez', () => {
    const b = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => {} };
    const st = S.createStore(b);
    st.set('decks', 2);
    assert.equal(st.settings().decks, 2);
  });
})(typeof require === 'function' ? require('./_harness.js') : window.BJTest);
