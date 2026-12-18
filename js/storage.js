/*
 * storage.js – ayarlar, ders ilerlemesi ve istatistiklerin localStorage'da saklanması.
 * normalize / recordCountdown saf fonksiyonlardır (test edilir). createStore bir
 * depolama arka ucu (localStorage veya test için sahte nesne) ile çalışır.
 */
(function (root) {
  'use strict';

  // Ders verisinin doğrulaması lessons.js'te (ders tanımlarını o bilir). Tarayıcıda lessons.js
  // storage.js'ten önce yüklenmelidir.
  function lessonsLib() {
    return typeof module !== 'undefined' && module.exports ? require('./lessons.js') : root.BJ.lessons;
  }

  var KEY = 'bjc.v1';
  var VERSION = 1;
  var HISTORY_LIMIT = 50;

  var SPEEDS = {
    yavas: { label: 'Yavaş (1,5 sn)', ms: 1500 },
    orta: { label: 'Orta (1 sn)', ms: 1000 },
    hizli: { label: 'Hızlı (0,6 sn)', ms: 600 },
    cokhizli: { label: 'Çok hızlı (0,35 sn)', ms: 350 }
  };

  /** Her ayarın izin verilen değerleri; ilk değer değil, DEFAULTS geçerlidir. */
  var OPTIONS = {
    decks: [1, 2, 6, 8],
    penetration: [0.66, 0.75, 0.83],
    speed: Object.keys(SPEEDS),
    h17: [true, false],
    surrender: [false, true],
    countdownDecks: [1, 2, 6, 8],
    countdownAuto: [false, true],
    countdownHidden: [false, true],
    flashGroup: [1, 2],
    tcMode: ['estimate', 'show'],
    tcAskBet: [false, true],
    stratFilter: ['all', 'hard', 'soft', 'pair'],
    stratDeviations: [false, true]
  };

  function defaults() {
    return {
      version: VERSION,
      settings: {
        decks: 6,
        penetration: 0.75,
        speed: 'orta',
        h17: true,
        surrender: false,
        countdownDecks: 1,
        countdownAuto: false,
        countdownHidden: false,
        flashGroup: 1,
        tcMode: 'estimate',
        tcAskBet: false,
        stratFilter: 'all',
        stratDeviations: false
      },
      lessons: {},
      stats: {
        deckCountdown: { runs: 0, correct: 0, best: {}, history: [] },
        cardFlash: { asked: 0, correct: 0, totalResponseMs: 0 },
        trueCount: { asked: 0, correct: 0, deckAsked: 0, deckCorrect: 0, betAsked: 0, betCorrect: 0 },
        strategy: { asked: 0, correct: 0, byHand: {} }
      }
    };
  }

  /** Yalnızca negatif olmayan tam sayı sayaçlardan oluşan istatistik bölümleri. */
  var COUNTER_SECTIONS = ['cardFlash', 'trueCount'];

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function isCount(n) {
    return typeof n === 'number' && isFinite(n) && n >= 0 && Math.floor(n) === n;
  }

  function isValidSetting(key, value) {
    return Object.prototype.hasOwnProperty.call(OPTIONS, key) && OPTIONS[key].indexOf(value) !== -1;
  }

  /** Bilinmeyen/bozuk veriyi varsayılanlarla birleştirip geçerli bir yapı döndürür. Asla hata fırlatmaz. */
  function normalize(raw) {
    var out = defaults();
    if (!isPlainObject(raw) || raw.version !== VERSION) return out;

    if (isPlainObject(raw.settings)) {
      Object.keys(out.settings).forEach(function (k) {
        if (isValidSetting(k, raw.settings[k])) out.settings[k] = raw.settings[k];
      });
    }

    out.lessons = lessonsLib().normalizeLessons(raw.lessons);

    var s = isPlainObject(raw.stats) ? raw.stats : {};
    var dc = isPlainObject(s.deckCountdown) ? s.deckCountdown : {};
    var outDc = out.stats.deckCountdown;
    if (isCount(dc.runs)) outDc.runs = dc.runs;
    if (isCount(dc.correct) && dc.correct <= outDc.runs) outDc.correct = dc.correct;
    if (isPlainObject(dc.best)) {
      Object.keys(dc.best).forEach(function (k) {
        var m = /^(\d+)z?$/.exec(k);
        if (m && OPTIONS.countdownDecks.indexOf(Number(m[1])) !== -1 && dc.best[k] > 0) outDc.best[k] = dc.best[k];
      });
    }
    if (Array.isArray(dc.history)) {
      outDc.history = dc.history.filter(isPlainObject).slice(-HISTORY_LIMIT);
    }
    COUNTER_SECTIONS.forEach(function (name) {
      var src = isPlainObject(s[name]) ? s[name] : {};
      Object.keys(out.stats[name]).forEach(function (f) {
        if (isCount(src[f])) out.stats[name][f] = src[f];
      });
    });
    var sg = isPlainObject(s.strategy) ? s.strategy : {};
    var outSg = out.stats.strategy;
    if (isCount(sg.asked)) outSg.asked = sg.asked;
    if (isCount(sg.correct) && sg.correct <= outSg.asked) outSg.correct = sg.correct;
    if (isPlainObject(sg.byHand)) {
      Object.keys(sg.byHand).forEach(function (k) {
        var e = sg.byHand[k];
        if (/^[HSP](\d+|A)v(\d+|A)$/.test(k) && isPlainObject(e) && isCount(e.asked) && isCount(e.correct) && e.correct <= e.asked) {
          outSg.byHand[k] = { asked: e.asked, correct: e.correct };
        }
      });
    }
    // Henüz tanımlanmamış bölümler (sonraki aşamalar) dokunulmadan korunur.
    Object.keys(s).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(out.stats, k) && isPlainObject(s[k])) out.stats[k] = s[k];
    });
    return out;
  }

  /** Kart flaşı sorusu sonucu. result: { ok, responseMs } */
  function recordFlash(data, result) {
    var f = data.stats.cardFlash;
    f.asked++;
    if (result.ok) f.correct++;
    f.totalResponseMs += Math.max(0, Math.round(result.responseMs || 0));
  }

  /**
   * True count sorusu sonucu.
   * result: { ok, deck: undefined|true|false, bet: undefined|true|false }
   *   deck/bet: o adım sorulmadıysa undefined.
   */
  function recordTrueCount(data, result) {
    var t = data.stats.trueCount;
    t.asked++;
    if (result.ok) t.correct++;
    if (result.deck !== undefined) { t.deckAsked++; if (result.deck) t.deckCorrect++; }
    if (result.bet !== undefined) { t.betAsked++; if (result.bet) t.betCorrect++; }
  }

  /** Strateji sorusu sonucu. result: { key: 'H16v10', ok } */
  function recordStrategy(data, result) {
    var sg = data.stats.strategy;
    sg.asked++;
    if (result.ok) sg.correct++;
    var e = sg.byHand[result.key] || (sg.byHand[result.key] = { asked: 0, correct: 0 });
    e.asked++;
    if (result.ok) e.correct++;
  }

  /** Tüm istatistikleri sıfırlar (ders ilerlemesi ve ayarlar korunur). */
  function resetStats(data) {
    data.stats = defaults().stats;
  }

  /** Ders ilerlemesini sıfırlar (istatistikler ve ayarlar korunur). */
  function resetLessons(data) {
    data.lessons = {};
  }

  /** Rekor anahtarı: deste sayısı, zor modda "z" eki (ör. "1", "1z"). Zor mod ayrı rekor tutar. */
  function bestKey(decks, hidden) {
    return String(decks) + (hidden ? 'z' : '');
  }

  /**
   * Bir deste geri sayımı sonucunu veriye işler (yerinde) ve rekor kırıldıysa true döndürür.
   * result: { decks, timeMs, ok, hidden, auto, date }
   */
  function recordCountdown(data, result) {
    var dc = data.stats.deckCountdown;
    dc.runs++;
    if (result.ok) dc.correct++;
    var key = bestKey(result.decks, result.hidden);
    var isRecord = false;
    // Rekor yalnızca doğru bitirilen, elle ilerlenen denemelerden sayılır
    // (otomatik modda süreyi hız ayarı belirler).
    if (result.ok && !result.auto && (!dc.best[key] || result.timeMs < dc.best[key])) {
      dc.best[key] = result.timeMs;
      isRecord = true;
    }
    dc.history.push({
      date: result.date || new Date().toISOString(),
      decks: result.decks,
      timeMs: result.timeMs,
      ok: !!result.ok,
      hidden: !!result.hidden,
      auto: !!result.auto
    });
    if (dc.history.length > HISTORY_LIMIT) dc.history.splice(0, dc.history.length - HISTORY_LIMIT);
    return isRecord;
  }

  /** Bellekte çalışan yedek depolama (localStorage yoksa/engelliyse). */
  function memoryBackend() {
    var m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; }
    };
  }

  function createStore(backend) {
    backend = backend || memoryBackend();
    var data;

    function read() {
      try { return JSON.parse(backend.getItem(KEY)); } catch (e) { return null; }
    }

    function save() {
      try { backend.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
    }

    data = normalize(read());

    return {
      data: function () { return data; },
      settings: function () { return data.settings; },
      set: function (key, value) {
        if (!isValidSetting(key, value)) throw new Error('Geçersiz ayar: ' + key + ' = ' + value);
        data.settings[key] = value;
        save();
      },
      /** fn(data) veriyi değiştirir; dönüş değeri aynen döndürülür, sonra kaydedilir. */
      update: function (fn) {
        var r = fn(data);
        save();
        return r;
      },
      reset: function () {
        data = defaults();
        try { backend.removeItem(KEY); } catch (e) { /* yok sayılır */ }
      }
    };
  }

  var api = {
    KEY: KEY,
    VERSION: VERSION,
    HISTORY_LIMIT: HISTORY_LIMIT,
    SPEEDS: SPEEDS,
    OPTIONS: OPTIONS,
    defaults: defaults,
    normalize: normalize,
    bestKey: bestKey,
    recordCountdown: recordCountdown,
    recordFlash: recordFlash,
    recordTrueCount: recordTrueCount,
    recordStrategy: recordStrategy,
    resetStats: resetStats,
    resetLessons: resetLessons,
    memoryBackend: memoryBackend,
    createStore: createStore
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.BJ = root.BJ || {}).storage = api;
})(typeof window !== 'undefined' ? window : this);
