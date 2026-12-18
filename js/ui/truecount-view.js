/*
 * truecount-view.js – True count sorusu modu.
 * Her soru: (tahmin modunda) kalan deste → true count → (isteğe bağlı) bahis.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;
  var fmtSigned = BJ.dom.fmtSigned;
  var fmtDec = BJ.dom.fmtDec;
  var T = BJ.truecount;

  function mount(container, ctx) {
    var store = ctx.store;
    var state = 'setup';
    var score = null;
    var els = {};

    function s() { return store.settings(); }

    function seg(key, values, labels) {
      return h('div', { className: 'seg' }, values.map(function (v, i) {
        return h('button', {
          type: 'button', attrs: { 'aria-pressed': String(s()[key] === v) },
          on: { click: function () { store.set(key, v); renderSetup(); } }
        }, labels[i]);
      }));
    }

    // ---------- Kurulum ----------
    function renderSetup() {
      state = 'setup';
      clear(container);
      var st = s();
      var t = store.data().stats.trueCount;
      var pct = function (a, b) { return b ? '%' + Math.round(100 * a / b) : '—'; };

      container.appendChild(h('div', { className: 'mode' },
        h('h3', null, 'True count'),
        h('p', { className: 'lead' },
          'Running count ve atılan kart yığını verilir. Kalan desteyi bul, running count’u kalan desteye böl, ',
          h('strong', null, 'aşağı yuvarla'), '.'),
        h('p', { className: 'hint' },
          'Ayakkabı: ' + st.decks + ' deste, penetrasyon %' + Math.round(st.penetration * 100) + '. (Ayarlar’dan değiştir.)'),
        h('div', { className: 'form-rows' },
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Kalan deste'),
            seg('tcMode', ['estimate', 'show'], ['Yığından tahmin et', 'Sayı olarak göster']),
            h('span', { className: 'hint inline' }, st.tcMode === 'estimate' ? '±0,5 deste tolerans.' : '')),
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Bahis'),
            seg('tcAskBet', [false, true], ['Sorma', 'Bahsi de sor']),
            h('span', { className: 'hint inline' }, st.tcAskBet ? 'Bahis = TC − 1 birim, en az 1.' : ''))
        ),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn primary', on: { click: start } }, 'Başlat')),
        score && score.asked ? h('p', { className: 'session-summary' },
          'Son oturum: ', h('strong', null, score.correct + ' / ' + score.asked + ' soru tamamen doğru'), '.') : null,
        h('div', { className: 'records' },
          h('h4', null, 'Kayıtlar'),
          t.asked ? h('p', { className: 'hint' },
            'True count: ' + t.correct + ' / ' + t.asked + ' (' + pct(t.correct, t.asked) + ')',
            t.deckAsked ? ' · Deste tahmini: ' + t.deckCorrect + ' / ' + t.deckAsked + ' (' + pct(t.deckCorrect, t.deckAsked) + ')' : '',
            t.betAsked ? ' · Bahis: ' + t.betCorrect + ' / ' + t.betAsked + ' (' + pct(t.betCorrect, t.betAsked) + ')' : '')
            : h('p', { className: 'hint' }, 'Henüz soru cevaplanmadı.'))
      ));
    }

    // ---------- Soru ----------
    function start() {
      score = { asked: 0, correct: 0 };
      nextQuestion();
    }

    function nextQuestion() {
      state = 'question';
      var st = s();
      var q = T.generate({ decks: st.decks, penetration: st.penetration });
      var estimateMode = st.tcMode === 'estimate';
      var askBet = st.tcAskBet;
      var result = { deck: undefined, tc: null, bet: undefined, estimate: null };

      clear(container);
      els.steps = h('div', { className: 'tc-steps' });
      container.appendChild(h('div', { className: 'mode' },
        h('div', { className: 'run-head' },
          h('span', { className: 'run-counter' }, 'Soru ' + (score.asked + 1)),
          h('span', { className: 'run-score' }, score.asked ? 'Doğru ' + score.correct + ' / ' + score.asked : '')),
        h('div', { className: 'tc-layout' },
          h('figure', { className: 'tc-tray' },
            BJ.trayView.render({ decks: q.decks, dealt: q.dealt }),
            h('figcaption', null, 'Atılan kartlar', h('br'), h('span', { className: 'hint' }, q.decks + ' destelik ayakkabı'))),
          h('div', { className: 'tc-main' },
            h('div', { className: 'given' },
              h('div', null, h('span', { className: 'given-label' }, 'Running count'), h('span', { className: 'given-value' }, fmtSigned(q.rc))),
              estimateMode ? null : h('div', null, h('span', { className: 'given-label' }, 'Kalan deste'), h('span', { className: 'given-value' }, fmtDec(q.shownDecks)))),
            els.steps)),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn', on: { click: renderSetup } }, 'Bitir ', h('kbd', null, 'Esc')))
      ));

      if (estimateMode) askDecks(); else askTc();

      function addStep(form) {
        els.steps.appendChild(form);
        form.focusInput();
        return form;
      }

      function replaceWithResult(form, ok, text) {
        form.replaceWith(h('p', { className: 'step-result ' + (ok ? 'ok' : 'bad') }, (ok ? '✔ ' : '✘ ') + text));
      }

      function askDecks() {
        var form = addStep(BJ.dom.answerForm({
          id: 'tc-decks', label: 'Kaç deste kaldı?', placeholder: 'ör. 3,5',
          parse: T.parseDecks, invalidMsg: 'Bir sayı yaz (ör. 3 veya 3,5).',
          onSubmit: function (est) {
            var r = T.checkDecks(q, est);
            result.deck = r.ok;
            result.estimate = est;
            replaceWithResult(form, r.ok,
              'Kalan deste tahminin ' + fmtDec(est) + '. Gerçekte ' + q.cardsRemaining + ' kart = ' +
              fmtDec(r.exact, 1) + ' deste (' + q.dealt + ' kart atılmış).' +
              (r.ok ? '' : ' ±0,5 deste toleransın dışında.'));
            askTc();
          }
        }));
      }

      function askTc() {
        var form = addStep(BJ.dom.answerForm({
          id: 'tc-answer', label: 'True count kaç?', placeholder: 'ör. +2',
          parse: BJ.count.parseCount, invalidMsg: 'Bir tam sayı yaz (ör. 0, +2, −1).',
          onSubmit: function (n) {
            var r = T.checkTrueCount(q, n, estimateMode ? result.estimate : undefined);
            result.tc = r;
            var exactDiv = q.rc / r.basis;
            var expl = fmtSigned(q.rc) + ' ÷ ' + fmtDec(r.basis) + ' = ' +
              (exactDiv === r.expected
                ? fmtSigned(r.expected) + ' (tam sayı, yuvarlama gerekmez).'
                : fmtDec(exactDiv, 2).replace('-', '\u2212') + ' → aşağı yuvarla → ' + fmtSigned(r.expected) + '.');
            var text;
            if (r.ok) text = 'True count ' + fmtSigned(n) + '. ' + expl;
            else if (estimateMode && !r.deckOk) text = 'Deste tahmini tutmadığı için true count da yanlış sayılır. Yarım desteye yuvarlanmış değerle: ' + expl;
            else text = 'Senin cevabın ' + fmtSigned(n) + '. Doğrusu: ' + expl;
            if (estimateMode && r.deckOk && r.basis !== q.shownDecks) text += ' (Senin deste tahminine göre hesaplandı.)';
            replaceWithResult(form, r.ok, text);
            if (askBet) askBetStep(); else finish();
          }
        }));
      }

      function askBetStep() {
        var form = addStep(BJ.dom.answerForm({
          id: 'tc-bet', label: 'Bahis kaç birim?', placeholder: 'ör. 1',
          parse: function (t) { var n = BJ.count.parseCount(t); return n !== null && n >= 1 ? n : null; },
          invalidMsg: 'En az 1 olan bir tam sayı yaz.',
          onSubmit: function (n) {
            var tcv = result.tc.expected;
            var r = T.checkBet(tcv, n);
            result.bet = r.ok;
            replaceWithResult(form, r.ok, (r.ok ? n + ' birim. ' : 'Senin cevabın ' + n + '. ') +
              'TC ' + fmtSigned(tcv) + ' → ' + (tcv - 1 >= 1 ? fmtSigned(tcv) + ' − 1 = ' + r.expected + ' birim.' : 'TC − 1 < 1 olduğu için en az bahis: 1 birim.'));
            finish();
          }
        }));
      }

      function finish() {
        state = 'done';
        var allOk = result.tc.ok && result.bet !== false && result.deck !== false;
        score.asked++;
        if (allOk) score.correct++;
        store.update(function (d) {
          BJ.storage.recordTrueCount(d, { ok: result.tc.ok, deck: result.deck, bet: result.bet });
        });
        var next = h('button', { type: 'button', className: 'btn primary', on: { click: nextQuestion } }, 'Sonraki soru ', h('kbd', null, 'Enter'));
        els.steps.appendChild(h('div', { className: 'actions' }, next));
        next.focus();
      }
    }

    var destroyLifecycle = BJ.dom.viewLifecycle(container, {
      onEscape: function () { if (state !== 'setup') renderSetup(); },
      onLeave: function () { if (state !== 'setup') renderSetup(); }
    });

    renderSetup();

    return {
      destroy: function () {
        destroyLifecycle();
        clear(container);
      }
    };
  }

  BJ.trueCountView = { mount: mount };
})(window);
