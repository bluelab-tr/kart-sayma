/*
 * lessons.js – Öğren bölümünün saf mantığı: ders tanımları, geçme koşulu takibi,
 * kilit kuralı, ilerleme kaydı ve alıştırma soru üreteçleri. DOM'a dokunmaz.
 *
 * Geçme koşulu türleri:
 *   streak: arka arkaya `target` doğru (bir yanlış seriyi sıfırlar)
 *   set:    `size` soruluk turda en az `need` doğru; tur kurtarılamaz hale gelince
 *           (yanlış > size − need) tur başarısız olur ve yeni tur başlar
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var cardsLib = isNode ? require('./cards.js') : root.BJ.cards;
  var countLib = isNode ? require('./count.js') : root.BJ.count;
  var tcLib = isNode ? require('./truecount.js') : root.BJ.truecount;
  var drillLib = isNode ? require('./strategy-drill.js') : root.BJ.drill;

  // ---------- Ders tanımları ----------
  var LESSONS = [
    {
      id: '1', title: 'Hi-Lo kart değerleri',
      parts: [
        { id: 'a', kind: 'hilo', label: 'Kart değerleri', pass: { type: 'streak', target: 20 }, timeLimitMs: 2000 }
      ]
    },
    {
      id: '2', title: 'Running count',
      parts: [
        { id: 'a', kind: 'pair', label: 'Kart çiftleri', pass: { type: 'streak', target: 15 } },
        { id: 'b', kind: 'series', label: '20 kartlık seri', pass: { type: 'set', size: 5, need: 4 }, seriesLength: 20, timeLimitMs: 15000 }
      ]
    },
    {
      id: '3', title: 'True count',
      parts: [
        { id: 'a', kind: 'decks', label: 'Kalan desteyi tahmin et', pass: { type: 'set', size: 10, need: 8 } },
        { id: 'b', kind: 'tc', label: 'True count hesapla', pass: { type: 'set', size: 10, need: 8 } }
      ]
    },
    {
      id: '4', title: 'Bahis',
      parts: [
        { id: 'a', kind: 'bet', label: 'Bahis birimi', pass: { type: 'streak', target: 10 } }
      ]
    },
    {
      id: '5', title: 'Basic strategy',
      parts: [
        { id: 'a', kind: 'strategy', filter: 'hard', label: 'Sert eller', pass: { type: 'set', size: 20, need: 18 } },
        { id: 'b', kind: 'strategy', filter: 'soft', label: 'Yumuşak eller', pass: { type: 'set', size: 20, need: 18 } },
        { id: 'c', kind: 'strategy', filter: 'pair', label: 'Çiftler', pass: { type: 'set', size: 20, need: 18 } }
      ]
    },
    {
      id: '6', title: 'Illustrious 18 – ilk 5 sapma',
      parts: [
        { id: 'a', kind: 'deviation', label: 'Sapmalar ve sigorta', pass: { type: 'set', size: 15, need: 14 } }
      ]
    }
  ];

  function getLesson(id) {
    for (var i = 0; i < LESSONS.length; i++) if (LESSONS[i].id === String(id)) return LESSONS[i];
    return null;
  }

  // ---------- Geçme koşulu takibi ----------
  function Tracker(spec) {
    this.spec = spec;
    this.reset();
  }

  Tracker.prototype.reset = function () {
    this.streak = 0;
    this.results = [];
    this.passed = false;
    this.setsFailed = 0;
  };

  /**
   * Bir cevabı işler. Dönüş: { passed, setFailed }
   *   setFailed: (set türü) tur kurtarılamaz hale geldi, yeni tur başladı.
   */
  Tracker.prototype.record = function (ok) {
    var spec = this.spec;
    var setFailed = false;
    if (this.passed) return { passed: true, setFailed: false };
    if (spec.type === 'streak') {
      this.streak = ok ? this.streak + 1 : 0;
      if (this.streak >= spec.target) this.passed = true;
    } else if (spec.type === 'set') {
      this.results.push(!!ok);
      var correct = this.correctInSet();
      var wrong = this.results.length - correct;
      if (correct >= spec.need) this.passed = true;
      else if (wrong > spec.size - spec.need) {
        setFailed = true;
        this.setsFailed++;
        this.results = [];
      }
    } else {
      throw new Error('Bilinmeyen geçme koşulu: ' + spec.type);
    }
    return { passed: this.passed, setFailed: setFailed };
  };

  Tracker.prototype.correctInSet = function () {
    return this.results.filter(Boolean).length;
  };

  /** İlerleme metni (Türkçe). */
  Tracker.prototype.progressText = function () {
    var spec = this.spec;
    if (spec.type === 'streak') return 'Arka arkaya doğru: ' + this.streak + ' / ' + spec.target;
    var n = this.results.length;
    var c = this.correctInSet();
    return 'Bu tur: ' + n + ' / ' + spec.size + ' soru, ' + c + ' doğru (en az ' + spec.need + ' doğru gerekli)';
  };

  // ---------- Kilit ve ilerleme ----------
  /** Ders açık mı? Ders 1 her zaman; diğerleri bir önceki geçildiyse. */
  function isUnlocked(lessonsData, id) {
    var idx = -1;
    for (var i = 0; i < LESSONS.length; i++) if (LESSONS[i].id === String(id)) idx = i;
    if (idx === -1) return false;
    if (idx === 0) return true;
    var prev = lessonsData[LESSONS[idx - 1].id];
    return !!(prev && prev.passed);
  }

  /**
   * Bir alıştırma bölümünün geçildiğini kaydeder (veri yerinde değişir).
   * Dersin tüm bölümleri geçildiyse ders geçilmiş olur. Dönüş: { lessonPassed, newlyPassed }
   */
  function markPartPassed(lessonsData, lessonId, partId, now) {
    var lesson = getLesson(lessonId);
    if (!lesson) throw new Error('Bilinmeyen ders: ' + lessonId);
    var known = lesson.parts.some(function (p) { return p.id === partId; });
    if (!known) throw new Error('Bilinmeyen bölüm: ' + lessonId + partId);
    var entry = lessonsData[lesson.id] || (lessonsData[lesson.id] = { passed: false, parts: {} });
    entry.parts[partId] = true;
    var all = lesson.parts.every(function (p) { return entry.parts[p.id]; });
    var newlyPassed = all && !entry.passed;
    if (all) {
      entry.passed = true;
      if (newlyPassed) entry.passedAt = now || new Date().toISOString();
    }
    return { lessonPassed: entry.passed, newlyPassed: newlyPassed };
  }

  /** localStorage'dan gelen ders verisini doğrular. */
  function normalizeLessons(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    LESSONS.forEach(function (l) {
      var e = raw[l.id];
      if (!e || typeof e !== 'object') return;
      var parts = {};
      if (e.parts && typeof e.parts === 'object') {
        l.parts.forEach(function (p) { if (e.parts[p.id] === true) parts[p.id] = true; });
      }
      var all = l.parts.length > 0 && l.parts.every(function (p) { return parts[p.id]; });
      var entry = { passed: all, parts: parts };
      if (all && typeof e.passedAt === 'string') entry.passedAt = e.passedAt;
      out[l.id] = entry;
    });
    return out;
  }

  // ---------- Soru üreteçleri ----------
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function randInt(rng, min, max) { return min + Math.floor(rng() * (max - min + 1)); }
  function randomCard(rng) { return { rank: pick(rng, cardsLib.RANKS), suit: pick(rng, cardsLib.SUITS) }; }

  /** Ders 1: tek kart → Hi-Lo değeri. */
  function genHiLo(rng) {
    var card = randomCard(rng);
    return { card: card, answer: countLib.hiLoValue(card) };
  }

  /** Ders 2a: iki kart → net değer (−2…+2). Her net değer eşit olasılıkla gelsin. */
  function genPair(rng) {
    var target = randInt(rng, -2, 2);
    var groups = { '1': ['2', '3', '4', '5', '6'], '0': ['7', '8', '9'], '-1': ['10', 'J', 'Q', 'K', 'A'] };
    var combos = { '-2': [-1, -1], '-1': [-1, 0], '0': pick(rng, [[1, -1], [0, 0]]), '1': [1, 0], '2': [1, 1] }[String(target)];
    if (rng() < 0.5) combos = [combos[1], combos[0]];
    var cards = combos.map(function (v) { return { rank: pick(rng, groups[String(v)]), suit: pick(rng, cardsLib.SUITS) }; });
    return { cards: cards, answer: countLib.runningCount(cards) };
  }

  /** Ders 2b: karıştırılmış desteden n kartlık seri. */
  function genSeries(rng, n) {
    var deck = cardsLib.shuffle(cardsLib.createDeck(), rng);
    var cards = deck.slice(0, n || 20);
    return { cards: cards, answer: countLib.runningCount(cards) };
  }

  /** Ders 3: 6 destelik ayakkabıdan true count sorusu (truecount.js üreteci). */
  function genTrueCount(rng) {
    return tcLib.generate({ decks: 6, penetration: 0.83, rng: rng });
  }

  /**
   * Ders 4: bahis sorusu. Yarısı TC hazır verilir, yarısı RC + kalan deste.
   * Dönüş: { type: 'tc'|'rc', tc, rc?, decks?, answer }
   */
  function genBet(rng) {
    if (rng() < 0.5) {
      var t = randInt(rng, -3, 8);
      return { type: 'tc', tc: t, answer: countLib.betUnits(t) };
    }
    var decks = randInt(rng, 2, 11) / 2;              // 1 … 5,5 deste
    var rc = randInt(rng, Math.round(-2 * decks), Math.round(7 * decks));
    var tc = countLib.trueCount(rc, decks);
    return { type: 'rc', rc: rc, decks: decks, tc: tc, answer: countLib.betUnits(tc) };
  }

  /** Ders 5: verilen el türünden basic strategy sorusu (etkin kurallarla). */
  function genStrategy(rng, filter, rules) {
    return drillLib.makeQuestion(rng, { filter: filter, rules: rules });
  }

  /**
   * Ders 6: sapma sorusu (krupiye A ise önce sigorta). bag: drillLib.scenarioBag(rng) –
   * verilirse senaryolar torbadan çekilir (her 11 soruda her senaryo en az bir kez).
   */
  function genDeviation(rng, rules, bag) {
    return drillLib.makeDeviationQuestion(rng, { rules: rules, scenario: bag ? bag() : undefined });
  }

  var api = {
    LESSONS: LESSONS,
    genStrategy: genStrategy,
    genDeviation: genDeviation,
    getLesson: getLesson,
    Tracker: Tracker,
    isUnlocked: isUnlocked,
    markPartPassed: markPartPassed,
    normalizeLessons: normalizeLessons,
    genHiLo: genHiLo,
    genPair: genPair,
    genSeries: genSeries,
    genTrueCount: genTrueCount,
    genBet: genBet
  };

  if (isNode) module.exports = api;
  else (root.BJ = root.BJ || {}).lessons = api;
})(typeof window !== 'undefined' ? window : this);
