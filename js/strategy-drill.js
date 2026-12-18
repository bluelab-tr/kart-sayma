/*
 * strategy-drill.js – Basic strategy testi için soru üretimi (saf mantık).
 *
 * Sorular tablo hücrelerinden seçilir (gerçek dağıtım sıklığı değil, her hücre eşit şanslı);
 * daha önce yanlış cevaplanan hücrelerin ağırlığı hata oranıyla artar ("zayıf eller").
 * Eller iki kartlıdır: sert 5–19 (çift olmayan), yumuşak A,2–A,9, tüm çiftler.
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var cardsLib = isNode ? require('./cards.js') : root.BJ.cards;
  var ST = isNode ? require('./strategy.js') : root.BJ.strategy;
  var DV = isNode ? require('./deviations.js') : root.BJ.deviations;

  var HARD_ROWS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  var SOFT_ROWS = [13, 14, 15, 16, 17, 18, 19, 20];
  var PAIR_ROWS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
  var FILTERS = ['all', 'hard', 'soft', 'pair'];
  var WEAK_FACTOR = 4;

  /** 'H16v10', 'S18v2', 'P8vA' */
  function cellKey(cell) {
    return { hard: 'H', soft: 'S', pair: 'P' }[cell.kind] + cell.row + 'v' + cell.up;
  }

  function parseKey(key) {
    var m = /^([HSP])(\d+|A)v(\d+|A)$/.exec(key);
    if (!m) return null;
    var kind = { H: 'hard', S: 'soft', P: 'pair' }[m[1]];
    var row = kind === 'pair' ? m[2] : Number(m[2]);
    return { kind: kind, row: row, up: m[3] };
  }

  /** 'H16v10' → 'Sert 16 vs 10', 'S18v2' → 'Yumuşak A,7 vs 2', 'P8vA' → '8,8 vs A'. Geçersizse anahtarın kendisi. */
  function keyLabel(key) {
    var c = parseKey(key);
    if (!c) return key;
    if (c.kind === 'pair') return c.row + ',' + c.row + ' vs ' + c.up;
    if (c.kind === 'soft') return 'Yumuşak A,' + (c.row - 11) + ' vs ' + c.up;
    return 'Sert ' + c.row + ' vs ' + c.up;
  }

  /** Filtreye uyan tüm hücreler. */
  function cells(filter) {
    var out = [];
    function add(kind, rows) {
      rows.forEach(function (row) {
        ST.UPS.forEach(function (up) { out.push({ kind: kind, row: row, up: up }); });
      });
    }
    if (filter === 'all' || filter === 'hard') add('hard', HARD_ROWS);
    if (filter === 'all' || filter === 'soft') add('soft', SOFT_ROWS);
    if (filter === 'all' || filter === 'pair') add('pair', PAIR_ROWS);
    return out;
  }

  /** Hücre ağırlığı: 1 + 4 × hata oranı (hiç sorulmadıysa 1). */
  function weight(stat) {
    if (!stat || !stat.asked) return 1;
    return 1 + WEAK_FACTOR * (stat.asked - stat.correct) / stat.asked;
  }

  function pickCell(rng, filter, byHand) {
    var list = cells(filter);
    var ws = list.map(function (c) { return weight(byHand && byHand[cellKey(c)]); });
    var total = ws.reduce(function (a, b) { return a + b; }, 0);
    var x = rng() * total;
    for (var i = 0; i < list.length; i++) {
      x -= ws[i];
      if (x < 0) return list[i];
    }
    return list[list.length - 1];
  }

  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

  /** Puan anahtarından ('2'..'10','A') rastgele renkli kart; '10' için 10/J/Q/K. */
  function cardFor(rng, key) {
    var rank = key === '10' ? pick(rng, ['10', 'J', 'Q', 'K']) : key;
    return { rank: rank, suit: pick(rng, cardsLib.SUITS) };
  }

  /** Hücreye uyan iki kartlı el. */
  function makeHand(rng, cell) {
    if (cell.kind === 'pair') return [cardFor(rng, cell.row), cardFor(rng, cell.row)];
    if (cell.kind === 'soft') return shuffle2(rng, [cardFor(rng, 'A'), cardFor(rng, String(cell.row - 11))]);
    // Sert: iki farklı puanlı kart (2..10), toplam = row
    var options = [];
    for (var a = 2; a <= 10; a++) {
      var b = cell.row - a;
      if (b > a && b <= 10) options.push([a, b]);
    }
    if (!options.length) throw new Error('İki kartla oluşmayan sert toplam: ' + cell.row);
    var pr = pick(rng, options);
    return shuffle2(rng, [cardFor(rng, String(pr[0])), cardFor(rng, String(pr[1]))]);
  }

  function shuffle2(rng, two) {
    return rng() < 0.5 ? two : [two[1], two[0]];
  }

  /**
   * Yeni soru (TC'siz, basic strategy):
   * { cell, key, cards, up, answer, code, basicAction, tc: null, deviation: null, insurance: undefined }
   */
  function makeQuestion(rng, opts) {
    opts = opts || {};
    var cell = pickCell(rng, opts.filter || 'all', opts.byHand);
    var cards = makeHand(rng, cell);
    var up = cardFor(rng, cell.up);
    var d = ST.decide(cards, up, opts.rules);
    return {
      cell: cell, key: cellKey(cell), cards: cards, up: up, answer: d.action, code: d.code, source: d.source,
      basicAction: d.action, tc: null, deviation: null, insurance: undefined, fromSplit: false, note: null
    };
  }

  // ---------- TC'li sorular (sapmalar) ----------
  var THREE_CARD = {
    16: [['10', '4', '2'], ['7', '5', '4'], ['9', '3', '4'], ['8', '6', '2'], ['6', '3', '7'], ['5', '9', '2']],
    15: [['10', '3', '2'], ['7', '5', '3'], ['9', '4', '2'], ['6', '5', '4'], ['8', '4', '3'], ['2', '3', '10']]
  };
  var TWO_CARD = {
    16: [['10', '6'], ['9', '7']],
    15: [['10', '5'], ['9', '6'], ['8', '7']]
  };
  // Senaryo ağırlıkları: 5 sapma + 8,8 vs 10 çeldiricisi
  var SCENARIOS = [['ins', 2], ['16v10', 2], ['15v10', 2], ['TTv5', 2], ['TTv6', 2], ['pair88', 1]];
  // Eşiğe göre TC sapması: eşiğin hemen altı ve tam eşik en sık
  var TC_OFFSETS = [-3, -2, -1, -1, -1, 0, 0, 0, 1, 2, 3];

  function weightedPick(rng, pairs) {
    var total = pairs.reduce(function (a, p) { return a + p[1]; }, 0);
    var x = rng() * total;
    for (var i = 0; i < pairs.length; i++) { x -= pairs[i][1]; if (x < 0) return pairs[i][0]; }
    return pairs[pairs.length - 1][0];
  }

  function cardsOf(rng, ranks) {
    return ranks.map(function (r) { return cardFor(rng, r); });
  }

  /** TC'li soru nesnesini tamamlar: doğru hamle, sigorta beklentisi. */
  function finish(q, rules) {
    var ctx = q.fromSplit ? { fromSplit: true } : undefined;
    var d = DV.decide(q.cards, q.up, rules, q.tc, ctx);
    q.answer = d.action;
    q.basicAction = d.basicAction;
    q.code = d.code;
    q.deviation = d.deviation;
    q.insurance = ST.upKey(q.up) === 'A' ? DV.takeInsurance(q.tc) : undefined;
    q.key = cellKey(q.cell);
    return q;
  }

  /**
   * Sapma sorusu (Ders 6 ve Pratik). opts: { rules, scenario? }
   * Late surrender açıkken 15/16 vs 10 elleri teslimin mümkün olmadığı biçimde gelir
   * (3 kart veya bölünmüş el) – sapmanın kendisi görünsün diye.
   */
  function makeDeviationQuestion(rng, opts) {
    opts = opts || {};
    var rules = opts.rules || {};
    var scenario = opts.scenario || weightedPick(rng, SCENARIOS);
    var q = { scenario: scenario, fromSplit: false, note: null };
    var threshold = scenario === 'pair88' ? 0 : DV.byId(scenario).threshold;
    q.tc = threshold + pick(rng, TC_OFFSETS);

    if (scenario === 'ins') {
      q.cell = pickCell(rng, 'all', null);
      q.cell = { kind: q.cell.kind, row: q.cell.row, up: 'A' };
      q.cards = makeHand(rng, q.cell);
      q.up = cardFor(rng, 'A');
    } else if (scenario === '16v10' || scenario === '15v10') {
      var total = scenario === '16v10' ? 16 : 15;
      q.cell = { kind: 'hard', row: total, up: '10' };
      q.up = cardFor(rng, '10');
      var three = rules.surrender ? rng() < 0.5 : rng() < 0.4;
      if (three) {
        q.cards = cardsOf(rng, pick(rng, THREE_CARD[total]));
        q.note = '3 kartlı el';
      } else {
        q.cards = shuffle2(rng, cardsOf(rng, pick(rng, TWO_CARD[total])));
        if (rules.surrender) {
          q.fromSplit = true;
          q.note = 'Bölünmüş el (teslim yok)';
        }
      }
    } else if (scenario === 'TTv5' || scenario === 'TTv6') {
      var upKey = scenario === 'TTv5' ? '5' : '6';
      q.cell = { kind: 'pair', row: '10', up: upKey };
      q.cards = [cardFor(rng, '10'), cardFor(rng, '10')];
      q.up = cardFor(rng, upKey);
    } else if (scenario === 'pair88') {
      q.cell = { kind: 'pair', row: '8', up: '10' };
      q.cards = [cardFor(rng, '8'), cardFor(rng, '8')];
      q.up = cardFor(rng, '10');
      q.tc = randIntLocal(rng, -3, 6);
    } else {
      throw new Error('Bilinmeyen senaryo: ' + scenario);
    }
    return finish(q, rules);
  }

  /**
   * Senaryo torbası: SCENARIOS ağırlıkları kadar kopya (toplam 11) karıştırılır, sırayla çekilir,
   * bitince yeniden doldurulur. Böylece her 11 soruda her senaryo en az bir kez gelir.
   */
  function scenarioBag(rng) {
    var bag = [];
    return function next() {
      if (!bag.length) {
        SCENARIOS.forEach(function (p) { for (var i = 0; i < p[1]; i++) bag.push(p[0]); });
        cardsLib.shuffle(bag, rng);
      }
      return bag.pop();
    };
  }

  function randIntLocal(rng, min, max) { return min + Math.floor(rng() * (max - min + 1)); }

  /**
   * Pratik "sapmaları dahil et": %35 sapma senaryosu, kalanı normal hücre + rastgele TC (−3…+6).
   * opts: { rules, filter, byHand }
   */
  function makeCountedQuestion(rng, opts) {
    opts = opts || {};
    var filter = opts.filter || 'all';
    if (rng() < 0.35) {
      // Filtreye uyan senaryolar: sert → 15/16 vs 10, çift → 10,10 ve 8,8, yumuşak → yalnızca sigorta
      var allowed = {
        all: null,
        hard: [['16v10', 1], ['15v10', 1], ['ins', 1]],
        soft: [['ins', 1]],
        pair: [['TTv5', 1], ['TTv6', 1], ['pair88', 1], ['ins', 1]]
      }[filter];
      var scenario = allowed ? weightedPick(rng, allowed) : undefined;
      var dq = makeDeviationQuestion(rng, { rules: opts.rules, scenario: scenario });
      if (scenario === 'ins' && dq.cell.kind !== filter) {
        // sigorta senaryosunda el türü filtreye uysun
        var c = pickCell(rng, filter, null);
        dq.cell = { kind: c.kind, row: c.row, up: 'A' };
        dq.cards = makeHand(rng, dq.cell);
        finish(dq, opts.rules || {});
      }
      return dq;
    }
    var q = makeQuestion(rng, opts);
    q.tc = randIntLocal(rng, -3, 6);
    q.scenario = null;
    return finish(q, opts.rules || {});
  }

  var api = {
    FILTERS: FILTERS,
    HARD_ROWS: HARD_ROWS,
    SOFT_ROWS: SOFT_ROWS,
    PAIR_ROWS: PAIR_ROWS,
    cellKey: cellKey,
    parseKey: parseKey,
    keyLabel: keyLabel,
    cells: cells,
    weight: weight,
    pickCell: pickCell,
    makeHand: makeHand,
    makeQuestion: makeQuestion,
    makeDeviationQuestion: makeDeviationQuestion,
    makeCountedQuestion: makeCountedQuestion,
    scenarioBag: scenarioBag,
    SCENARIOS: SCENARIOS
  };

  if (isNode) module.exports = api;
  else (root.BJ = root.BJ || {}).drill = api;
})(typeof window !== 'undefined' ? window : this);
