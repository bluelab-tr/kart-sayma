/*
 * strategy.js – Basic strategy motoru (4–8 deste, DAS). Saf mantık.
 *
 * Kurallar: rules = { h17: boolean, surrender: boolean }  (late surrender)
 *
 * Tablo kodları:
 *   H  = çek            S  = dur
 *   D  = double, olmazsa çek       Ds = double, olmazsa dur
 *   P  = böl
 *   Rh = teslim, olmazsa çek       Rs = teslim, olmazsa dur      Rp = teslim, olmazsa böl
 * Nihai hamleler: 'H' | 'S' | 'D' | 'P' | 'R'
 *
 * Kaynak: yaygın yayımlanan 4–8 deste, DAS basic strategy tabloları (Wizard of Odds'un
 * "4 to 8 decks" H17/S17 tabloları gibi). Veri bir sayfadan kopyalanmadı; standart tablo
 * bilgisinden yazıldı. Kullanıcı ayrı bir Claude sohbetinde standart 4–8 deste H17 DAS tablosuyla
 * hücre hücre karşılaştırdı ve doğru buldu; S17 farkları ve late surrender hücreleri de kontrol
 * edildi. Wizard of Odds sayfasıyla doğrudan karşılaştırılmadı. Ayrıntı: PLAN.md §2.
 */
(function (root) {
  'use strict';

  var UPS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];

  // ---- Temel tablo: H17, surrender YOK. Sütunlar krupiye 2..A. ----
  var HARD = {
    4: 'H H H H H H H H H H',
    5: 'H H H H H H H H H H',
    6: 'H H H H H H H H H H',
    7: 'H H H H H H H H H H',
    8: 'H H H H H H H H H H',
    9: 'H D D D D H H H H H',
    10: 'D D D D D D D D H H',
    11: 'D D D D D D D D D D',
    12: 'H H S S S H H H H H',
    13: 'S S S S S H H H H H',
    14: 'S S S S S H H H H H',
    15: 'S S S S S H H H H H',
    16: 'S S S S S H H H H H',
    17: 'S S S S S S S S S S',
    18: 'S S S S S S S S S S',
    19: 'S S S S S S S S S S',
    20: 'S S S S S S S S S S',
    21: 'S S S S S S S S S S'
  };

  var SOFT = {
    12: 'H H H H H H H H H H',          // A,A bölünemezse / çok kartlı yumuşak 12
    13: 'H H H D D H H H H H',          // A,2
    14: 'H H H D D H H H H H',          // A,3
    15: 'H H D D D H H H H H',          // A,4
    16: 'H H D D D H H H H H',          // A,5
    17: 'H D D D D H H H H H',          // A,6
    18: 'Ds Ds Ds Ds Ds S S H H H',     // A,7
    19: 'S S S S Ds S S S S S',         // A,8
    20: 'S S S S S S S S S S',          // A,9
    21: 'S S S S S S S S S S'
  };

  // Çiftler: yalnızca bölme kararı. '-' = bölme, el toplamına göre (sert/yumuşak tablo) oyna.
  var PAIRS = {
    '2': 'P P P P P P - - - -',
    '3': 'P P P P P P - - - -',
    '4': '- - - P P - - - - -',
    '5': '- - - - - - - - - -',          // 5,5 asla bölünmez → sert 10
    '6': 'P P P P P - - - - -',
    '7': 'P P P P P P - - - -',
    '8': 'P P P P P P P P P P',
    '9': 'P P P P P - P P - -',
    '10': '- - - - - - - - - -',
    'A': 'P P P P P P P P P P'
  };

  // ---- Kural farkları (temel tabloya göre) ----
  // S17: [tablo, satır, krupiye, kod]
  var S17_DIFFS = [
    ['hard', 11, 'A', 'H'],
    ['soft', 19, '6', 'S'],
    ['soft', 18, '2', 'S']
  ];
  var LS_COMMON = [
    ['hard', 15, '10', 'Rh'],
    ['hard', 16, '9', 'Rh'],
    ['hard', 16, '10', 'Rh'],
    ['hard', 16, 'A', 'Rh']
  ];
  var LS_H17_ONLY = [
    ['hard', 15, 'A', 'Rh'],
    ['hard', 17, 'A', 'Rs'],
    ['pair', '8', 'A', 'Rp']
  ];

  function parseRows(obj) {
    var out = {};
    Object.keys(obj).forEach(function (k) { out[k] = obj[k].split(/\s+/); });
    return out;
  }

  var cache = {};

  /** Kurallara göre tam tablolar: { hard: {toplam: [10 kod]}, soft: {...}, pair: {rank: [...]} } */
  function tables(rules) {
    rules = normRules(rules);
    var key = (rules.h17 ? 'H17' : 'S17') + (rules.surrender ? '-LS' : '');
    if (cache[key]) return cache[key];
    var t = { hard: parseRows(HARD), soft: parseRows(SOFT), pair: parseRows(PAIRS) };
    function apply(list) {
      list.forEach(function (d) { t[d[0]][d[1]][UPS.indexOf(d[2])] = d[3]; });
    }
    if (!rules.h17) apply(S17_DIFFS);
    if (rules.surrender) {
      apply(LS_COMMON);
      if (rules.h17) apply(LS_H17_ONLY);
    }
    cache[key] = t;
    return t;
  }

  function normRules(rules) {
    rules = rules || {};
    return { h17: rules.h17 !== false, surrender: !!rules.surrender };
  }

  /** Kart/rank → krupiye sütun anahtarı ('J','Q','K' → '10'). */
  function upKey(card) {
    var r = typeof card === 'string' ? card : card.rank;
    if (r === 'J' || r === 'Q' || r === 'K') return '10';
    if (UPS.indexOf(r) === -1) throw new Error('Geçersiz krupiye kartı: ' + r);
    return r;
  }

  function rankOf(c) { return typeof c === 'string' ? c : c.rank; }

  function points(r) {
    if (r === 'A') return 1;
    if (r === 'J' || r === 'Q' || r === 'K' || r === '10') return 10;
    var n = parseInt(r, 10);
    if (!(n >= 2 && n <= 9)) throw new Error('Geçersiz kart: ' + r);
    return n;
  }

  /** El değeri: { total, soft } – soft: bir as 11 sayılıyor. */
  function handValue(cards) {
    var sum = 0;
    var aces = 0;
    cards.forEach(function (c) {
      var r = rankOf(c);
      if (r === 'A') aces++;
      sum += points(r);
    });
    if (aces && sum + 10 <= 21) return { total: sum + 10, soft: true };
    return { total: sum, soft: false };
  }

  /** İki kart aynı puanda mı (10/J/Q/K birbirinin çifti sayılır)? Çiftse tablo anahtarı, değilse null. */
  function pairKey(cards) {
    if (cards.length !== 2) return null;
    var a = upKey(rankOf(cards[0]));
    var b = upKey(rankOf(cards[1]));
    return a === b ? a : null;
  }

  /** Toplam tablosu (sert/yumuşak) kodu. */
  function totalCode(t, value, ui) {
    if (value.soft) return t.soft[Math.max(12, value.total)][ui];
    if (value.total >= 21) return 'S';
    return t.hard[Math.max(4, value.total)][ui];
  }

  /**
   * Tablo hücresinin kodu (görüntüleme ve tablo testleri için).
   * kind: 'hard' (row = toplam), 'soft' (row = toplam), 'pair' (row = rank anahtarı)
   * Çiftlerde bölme yoksa elin toplam tablosundaki kod döner (ör. 5,5 → sert 10).
   */
  function tableCode(kind, row, up, rules) {
    var t = tables(rules);
    var ui = UPS.indexOf(upKey(up));
    if (kind === 'hard' || kind === 'soft') return t[kind][row][ui];
    if (kind === 'pair') {
      var pc = t.pair[row][ui];
      if (pc !== '-') return pc;
      var v = handValue([row, row]);
      return totalCode(t, v, ui);
    }
    throw new Error('Geçersiz tablo: ' + kind);
  }

  /**
   * Hamle kararı.
   * ctx (isteğe bağlı): { canDouble, canSurrender, canSplit }
   *   varsayılanlar: double/teslim yalnızca ilk iki kartta; teslim kural açıksa ve el bölünmemişse
   *   (ctx.fromSplit); bölme yalnızca iki kartlı çiftte.
   * Dönüş: { action: 'H'|'S'|'D'|'P'|'R', code, source: 'pair'|'hard'|'soft' }
   */
  function decide(cards, up, rules, ctx) {
    rules = normRules(rules);
    ctx = ctx || {};
    var two = cards.length === 2;
    var canDouble = ctx.canDouble != null ? ctx.canDouble : two;
    var canSurrender = ctx.canSurrender != null ? ctx.canSurrender : (rules.surrender && two && !ctx.fromSplit);
    var pk = pairKey(cards);
    var canSplit = ctx.canSplit != null ? ctx.canSplit && !!pk : !!pk;
    var t = tables(rules);
    var ui = UPS.indexOf(upKey(up));

    if (pk && canSplit) {
      var pc = t.pair[pk][ui];
      if (pc === 'P') return { action: 'P', code: pc, source: 'pair' };
      if (pc === 'Rp') return { action: canSurrender ? 'R' : 'P', code: pc, source: 'pair' };
    } else if (pk && t.pair[pk][ui] === 'Rp' && canSurrender) {
      return { action: 'R', code: 'Rp', source: 'pair' };
    }

    var value = handValue(cards);
    var code = totalCode(t, value, ui);
    var source = value.soft ? 'soft' : 'hard';
    return { action: resolve(code, canDouble, canSurrender), code: code, source: source };
  }

  function resolve(code, canDouble, canSurrender) {
    switch (code) {
      case 'H': return 'H';
      case 'S': return 'S';
      case 'D': return canDouble ? 'D' : 'H';
      case 'Ds': return canDouble ? 'D' : 'S';
      case 'Rh': return canSurrender ? 'R' : 'H';
      case 'Rs': return canSurrender ? 'R' : 'S';
      default: throw new Error('Bilinmeyen kod: ' + code);
    }
  }

  var ACTION_LABELS = { H: 'Çek', S: 'Dur', D: 'Double', P: 'Böl', R: 'Teslim' };
  var CODE_LABELS = {
    H: 'Çek', S: 'Dur', D: 'Double (olmazsa çek)', Ds: 'Double (olmazsa dur)', P: 'Böl',
    Rh: 'Teslim (olmazsa çek)', Rs: 'Teslim (olmazsa dur)', Rp: 'Teslim (olmazsa böl)'
  };

  /** Görüntülenecek tablo satırları (tablo görünümü ve testler için). */
  var ROWS = {
    hard: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    soft: [13, 14, 15, 16, 17, 18, 19, 20],
    pair: ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A']
  };

  var api = {
    UPS: UPS,
    ROWS: ROWS,
    ACTION_LABELS: ACTION_LABELS,
    CODE_LABELS: CODE_LABELS,
    tables: tables,
    tableCode: tableCode,
    decide: decide,
    handValue: handValue,
    pairKey: pairKey,
    upKey: upKey,
    resolve: resolve
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.BJ = root.BJ || {}).strategy = api;
})(typeof window !== 'undefined' ? window : this);
