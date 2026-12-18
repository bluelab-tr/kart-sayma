/*
 * hand-quiz.js – Tek bir el sorusu: (krupiye A ise) sigorta → hamle → açıklama.
 * Pratik'teki basic strategy testi ile Ders 5–6 aynı bileşeni kullanır.
 *
 * q: strategy-drill soru nesnesi { cards, up, tc|null, insurance?, answer, basicAction, code,
 *    deviation, cell, fromSplit, note }
 * opts: { rules, onAnswered(result), onNext(), nextLabel }
 *   result: { ok, actionOk, insuranceOk (sorulmadıysa null), chosen }
 * Klavye: sigorta adımında E (evet) / H (hayır); hamlede H / S / D / P / R.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;
  var fmtSigned = BJ.dom.fmtSigned;
  var ST = BJ.strategy;
  var DV = BJ.deviations;

  var ACTIONS = ['H', 'S', 'D', 'P', 'R'];
  var L = ST.ACTION_LABELS;

  function handLabel(q) {
    var base;
    if (q.cell && q.cell.kind === 'pair' && q.cards.length === 2) base = q.cell.row + ',' + q.cell.row + ' çifti';
    else {
      var v = ST.handValue(q.cards);
      base = (v.soft ? 'Yumuşak ' : 'Sert ') + v.total;
    }
    return base + (q.note ? ' · ' + q.note : '');
  }

  /** Sapma / tablo açıklaması (Türkçe). */
  function explain(q) {
    var d = q.deviation;
    if (!d) return null;
    if (d.id === 'pair88') {
      return '8,8 çift olarak oynanır: her true count’ta böl. 16 vs 10 sapması 8,8’e uygulanmaz.';
    }
    var def = DV.byId(d.id);
    var head = 'Sapma #' + def.no + ' (' + def.title + ', TC ≥ ' + fmtSigned(def.threshold) + '): ';
    if (d.preempted === 'surrender') return head + 'teslim mümkün olduğu için önce teslim; sapma uygulanmaz.';
    if (d.applied) return head + 'TC ' + fmtSigned(q.tc) + ' eşikte veya üstünde → ' + L[q.answer] + '. (Basic strategy: ' + L[q.basicAction] + '.)';
    return head + 'TC ' + fmtSigned(q.tc) + ' eşiğin altında → sapma yok, basic strategy: ' + L[q.basicAction] + '.';
  }

  function mount(container, q, opts) {
    var rules = opts.rules;
    var state = q.insurance !== undefined ? 'ins' : 'action';
    var insuranceOk = null;
    var els = {};

    clear(container);
    container.appendChild(h('div', { className: 'hand-quiz' },
      q.tc !== null && q.tc !== undefined
        ? h('div', { className: 'tc-badge' }, 'True count ', h('strong', null, fmtSigned(q.tc)))
        : null,
      h('div', { className: 'table-felt' },
        h('div', { className: 'seat' },
          h('span', { className: 'seat-label' }, 'Krupiye'),
          h('div', { className: 'card-row' }, BJ.cardview.render(q.up, { size: 'md' }), BJ.cardview.renderBack({ size: 'md' }))),
        h('div', { className: 'seat' },
          h('span', { className: 'seat-label' }, 'Sen · ' + handLabel(q)),
          h('div', { className: 'card-row' }, q.cards.map(function (c) { return BJ.cardview.render(c, { size: 'md' }); })))),
      els.ins = h('div', { className: 'ins-step' }),
      els.actions = h('div', { className: 'action-buttons', attrs: { role: 'group', 'aria-label': 'Hamle' } }),
      els.feedback = h('div', { className: 'strat-feedback' })));

    var isPair = !!ST.pairKey(q.cards);
    ACTIONS.filter(function (a) { return a !== 'R' || rules.surrender; }).forEach(function (a) {
      els.actions.appendChild(h('button', {
        type: 'button', className: 'btn act act-' + a, dataset: { action: a },
        disabled: state !== 'action' || (a === 'P' && !isPair),
        title: a === 'P' && !isPair ? 'Yalnızca çiftler bölünebilir' : '',
        on: { click: function () { answerAction(a); } }
      }, L[a], h('kbd', null, a)));
    });

    if (state === 'ins') {
      els.ins.appendChild(h('div', { className: 'ins-question' },
        h('p', { className: 'q' }, 'Krupiye A gösteriyor. Sigorta alır mısın?'),
        h('div', { className: 'answer-buttons' },
          h('button', { type: 'button', className: 'btn big ins-yes', on: { click: function () { answerIns(true); } } }, 'Evet', h('kbd', null, 'E')),
          h('button', { type: 'button', className: 'btn big ins-no', on: { click: function () { answerIns(false); } } }, 'Hayır', h('kbd', null, 'H')))));
    }

    function answerIns(take) {
      if (state !== 'ins') return;
      insuranceOk = take === q.insurance;
      clear(els.ins).appendChild(h('p', { className: 'step-result ' + (insuranceOk ? 'ok' : 'bad') },
        (insuranceOk ? '✔ ' : '✘ ') + 'Sigorta: ' + (q.insurance ? 'Al' : 'Alma') +
        ' — TC ' + fmtSigned(q.tc) + (q.insurance ? ' ≥ +3.' : ' < +3.') +
        (insuranceOk ? '' : ' (Senin cevabın: ' + (take ? 'Evet' : 'Hayır') + ')')));
      state = 'action';
      els.actions.querySelectorAll('.act').forEach(function (b) {
        b.disabled = b.dataset.action === 'P' && !isPair;
      });
    }

    function answerAction(a) {
      if (state !== 'action') return;
      state = 'done';
      var actionOk = a === q.answer;
      var ok = actionOk && insuranceOk !== false;
      els.actions.querySelectorAll('.act').forEach(function (b) {
        b.disabled = true;
        if (b.dataset.action === q.answer) b.classList.add('correct');
        else if (b.dataset.action === a) b.classList.add('wrong');
      });
      var dev = explain(q);
      var next = h('button', { type: 'button', className: 'btn primary', on: { click: function () { opts.onNext(); } } },
        opts.nextLabel || 'Sonraki', ' ', h('kbd', null, 'Enter'));
      els.feedback.appendChild(h('div', { className: 'feedback ' + (ok ? 'ok' : 'bad') },
        h('p', { className: 'verdict-sm ' + (actionOk ? 'ok' : 'bad') }, actionOk
          ? (insuranceOk === false ? '✔ Hamle doğru: ' : '✔ Doğru: ') + L[q.answer]
          : '✘ Yanlış. Doğrusu: ' + L[q.answer]),
        insuranceOk === false ? h('p', { className: 'bad' }, 'Sigorta cevabı yanlış olduğu için soru yanlış sayılır.') : null,
        dev ? h('p', { className: 'dev-expl' }, dev) : [
          h('p', { className: 'hint' }, 'Tablo kodu ' + q.code + ' = ' + ST.CODE_LABELS[q.code] + '.' +
            (q.tc !== null && q.tc !== undefined ? ' Bu elde sapma yok; true count hamleyi değiştirmez.' : '')),
          BJ.strategyTable.renderRow(q.cell.kind, q.cell.row, rules, q.cell.up)
        ],
        h('div', { className: 'actions' }, next)));
      next.focus();
      opts.onAnswered({ ok: ok, actionOk: actionOk, insuranceOk: insuranceOk, chosen: a });
    }

    function onKey(e) {
      if (!container.isConnected || container.closest('[hidden]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = (e.key || '').toUpperCase();
      if (state === 'ins') {
        if (k === 'E') { e.preventDefault(); answerIns(true); }
        else if (k === 'H') { e.preventDefault(); answerIns(false); }
        return;
      }
      if (state !== 'action' || ACTIONS.indexOf(k) === -1) return;
      var btn = container.querySelector('.act-' + k);
      if (!btn || btn.disabled) return;
      e.preventDefault();
      answerAction(k);
    }

    document.addEventListener('keydown', onKey);
    return {
      destroy: function () { document.removeEventListener('keydown', onKey); }
    };
  }

  BJ.handQuiz = { mount: mount, handLabel: handLabel, explain: explain };
})(window);
