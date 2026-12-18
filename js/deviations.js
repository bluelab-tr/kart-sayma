/*
 * deviations.js – Illustrious 18'in ilk 5 sapması (Hi-Lo). Saf mantık.
 *
 * TC her zaman aşağı yuvarlanmış (floor) tam sayıdır; eşik karşılaştırması "TC ≥ eşik".
 *
 *   #1 Sigorta (krupiye A)     basic: alma   sapma: al     TC ≥ +3
 *   #2 Sert 16 vs 10           basic: çek    sapma: dur    TC ≥ 0
 *   #3 Sert 15 vs 10           basic: çek    sapma: dur    TC ≥ +4
 *   #4 10,10 vs 5              basic: dur    sapma: böl    TC ≥ +5
 *   #5 10,10 vs 6              basic: dur    sapma: böl    TC ≥ +4
 *
 * Özel durumlar:
 *   - 8,8 vs 10 çift olarak oynanır: bölünebiliyorsa her TC'de BÖL; #2 uygulanmaz.
 *     Bölünemiyorsa (ör. tekrar bölme sınırı) sert 16 sayılır ve #2 uygulanır.
 *   - Late surrender açıkken teslim mümkünse (iki kart, bölünmemiş el) 15/16 vs 10'da teslim
 *     önceliklidir; #2 ve #3 yalnızca teslim mümkün değilken uygulanır.
 *   - Eşikler H17 ve S17'de aynıdır.
 */
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var ST = isNode ? require('./strategy.js') : root.BJ.strategy;

  var INSURANCE_THRESHOLD = 3;

  var DEVIATIONS = [
    { id: 'ins', no: 1, title: 'Sigorta', hand: 'Krupiye A gösteriyor', threshold: 3, basic: 'Alma', dev: 'Al' },
    { id: '16v10', no: 2, title: 'Sert 16 vs 10', hand: 'Sert 16', up: '10', threshold: 0, basic: 'H', dev: 'S' },
    { id: '15v10', no: 3, title: 'Sert 15 vs 10', hand: 'Sert 15', up: '10', threshold: 4, basic: 'H', dev: 'S' },
    { id: 'TTv5', no: 4, title: '10,10 vs 5', hand: '10,10', up: '5', threshold: 5, basic: 'S', dev: 'P' },
    { id: 'TTv6', no: 5, title: '10,10 vs 6', hand: '10,10', up: '6', threshold: 4, basic: 'S', dev: 'P' }
  ];

  function byId(id) {
    for (var i = 0; i < DEVIATIONS.length; i++) if (DEVIATIONS[i].id === id) return DEVIATIONS[i];
    return null;
  }

  function checkTc(tc) {
    if (typeof tc !== 'number' || Math.floor(tc) !== tc) throw new Error('True count tam sayı (floor) olmalı: ' + tc);
  }

  /** Sigorta alınmalı mı? */
  function takeInsurance(tc) {
    checkTc(tc);
    return tc >= INSURANCE_THRESHOLD;
  }

  function canSplitOf(cards, ctx) {
    var pk = ST.pairKey(cards);
    if (!pk) return false;
    return ctx && ctx.canSplit != null ? !!ctx.canSplit : true;
  }

  /**
   * Eldeki durum bir sapma durumu mu? (eşikten bağımsız)
   * Dönüş: deviation tanımı | { id: 'pair88' } | null
   */
  function match(cards, up, ctx) {
    var u = ST.upKey(up);
    var pk = ST.pairKey(cards);
    var split = canSplitOf(cards, ctx);
    if (pk === '10' && split && (u === '5' || u === '6')) return byId(u === '5' ? 'TTv5' : 'TTv6');
    if (u !== '10') return null;
    if (pk === '8' && split) return { id: 'pair88' };
    var v = ST.handValue(cards);
    if (v.soft) return null;
    if (v.total === 16) return byId('16v10');
    if (v.total === 15) return byId('15v10');
    return null;
  }

  /**
   * True count'a göre hamle.
   * Dönüş: {
   *   action,        // nihai hamle
   *   basicAction,   // sapmasız basic strategy hamlesi
   *   code,          // basic strategy tablo kodu
   *   deviation: null | { id, no, threshold, applied, preempted? }
   *     preempted: 'surrender' → durum sapma durumu ama teslim öncelikli
   *     id 'pair88'  → 8,8 vs 10: çift olarak böl, #2 uygulanmaz
   * }
   */
  function decide(cards, up, rules, tc, ctx) {
    checkTc(tc);
    var base = ST.decide(cards, up, rules, ctx);
    var out = { action: base.action, basicAction: base.action, code: base.code, deviation: null };
    var m = match(cards, up, ctx);
    if (!m) return out;
    if (m.id === 'pair88') {
      out.deviation = { id: 'pair88', applied: false };
      return out;
    }
    if ((m.id === '16v10' || m.id === '15v10') && base.action === 'R') {
      out.deviation = { id: m.id, no: m.no, threshold: m.threshold, applied: false, preempted: 'surrender' };
      return out;
    }
    var applied = tc >= m.threshold;
    out.deviation = { id: m.id, no: m.no, threshold: m.threshold, applied: applied };
    if (applied) out.action = m.dev;
    return out;
  }

  var api = {
    INSURANCE_THRESHOLD: INSURANCE_THRESHOLD,
    DEVIATIONS: DEVIATIONS,
    byId: byId,
    takeInsurance: takeInsurance,
    match: match,
    decide: decide
  };

  if (isNode) module.exports = api;
  else (root.BJ = root.BJ || {}).deviations = api;
})(typeof window !== 'undefined' ? window : this);
