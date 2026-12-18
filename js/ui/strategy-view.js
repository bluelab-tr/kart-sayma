/*
 * strategy-view.js – Basic strategy testi modu + strateji tablosu ekranı.
 * Durumlar: setup → question → feedback → question … ; setup → chart.
 * Klavye: H / S / D / P / R hamleleri; Enter sonraki; Esc kuruluma döner.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;
  var ST = BJ.strategy;
  var DR = BJ.drill;

  var FILTER_LABELS = { all: 'Hepsi', hard: 'Sert', soft: 'Yumuşak', pair: 'Çiftler' };

  function mount(container, ctx) {
    var store = ctx.store;
    var state = 'setup';
    var score = null;
    var quiz = null;

    function s() { return store.settings(); }
    function rules() { return { h17: s().h17, surrender: s().surrender }; }

    // ---------- Kurulum ----------
    function renderSetup() {
      stopQuiz();
      state = 'setup';
      clear(container);
      var st = s();
      var sg = store.data().stats.strategy;

      container.appendChild(h('div', { className: 'mode' },
        h('h3', null, 'Basic strategy testi'),
        h('p', { className: 'lead' }, 'El ve krupiyenin açık kartı gösterilir; doğru hamleyi seç. Yanlış yaptığın eller daha sık gelir.'),
        h('p', { className: 'hint' }, 'Kurallar: ' + BJ.strategyTable.rulesText(rules()) + '. (Ayarlar’dan değiştir.)'),
        h('div', { className: 'form-rows' },
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Eller'),
            h('div', { className: 'seg' }, DR.FILTERS.map(function (f) {
              return h('button', {
                type: 'button', attrs: { 'aria-pressed': String(st.stratFilter === f) },
                on: { click: function () { store.set('stratFilter', f); renderSetup(); } }
              }, FILTER_LABELS[f]);
            }))),
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Sapmalar'),
            h('div', { className: 'seg' }, [false, true].map(function (v) {
              return h('button', {
                type: 'button', attrs: { 'aria-pressed': String(st.stratDeviations === v) },
                on: { click: function () { store.set('stratDeviations', v); renderSetup(); } }
              }, v ? 'Dahil et' : 'Dahil etme');
            })),
            h('span', { className: 'hint inline' }, st.stratDeviations
              ? 'True count gösterilir; Illustrious 18’in ilk 5 sapması uygulanır, krupiye A’da sigorta sorulur.'
              : ''))),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn primary', on: { click: start } }, 'Başlat'),
          h('button', { type: 'button', className: 'btn', on: { click: renderChart } }, 'Strateji tablosu')),
        score && score.asked ? h('p', { className: 'session-summary' },
          'Son oturum: ', h('strong', null, score.correct + ' / ' + score.asked + ' doğru'), '.') : null,
        renderRecords(sg)
      ));
    }

    function renderRecords(sg) {
      var weak = Object.keys(sg.byHand)
        .map(function (k) { var e = sg.byHand[k]; return { key: k, asked: e.asked, wrong: e.asked - e.correct }; })
        .filter(function (e) { return e.wrong > 0; })
        .sort(function (a, b) { return (b.wrong / b.asked) - (a.wrong / a.asked) || b.wrong - a.wrong; })
        .slice(0, 5);
      return h('div', { className: 'records' },
        h('h4', null, 'Kayıtlar'),
        h('p', { className: 'hint' }, sg.asked
          ? 'Toplam ' + sg.asked + ' soru, ' + sg.correct + ' doğru (%' + Math.round(100 * sg.correct / sg.asked) + ').'
          : 'Henüz soru cevaplanmadı.'),
        weak.length ? [
          h('p', null, 'En zayıf eller:'),
          h('ul', { className: 'weak-list' }, weak.map(function (e) {
            return h('li', null, DR.keyLabel(e.key), h('span', { className: 'hint' }, ' – ' + e.wrong + ' / ' + e.asked + ' yanlış'));
          }))
        ] : null);
    }

    // ---------- Tablo ----------
    function renderChart() {
      stopQuiz();
      state = 'chart';
      clear(container);
      var view = rules();
      var holder = h('div');

      function seg(values, labels, get, set) {
        return h('div', { className: 'seg' }, values.map(function (v, i) {
          return h('button', {
            type: 'button', attrs: { 'aria-pressed': String(get() === v) },
            on: { click: function (e) { set(v); draw(); syncSeg(e.currentTarget); } }
          }, labels[i]);
        }));
      }
      function syncSeg(btn) {
        Array.prototype.forEach.call(btn.parentNode.children, function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      }
      function draw() { clear(holder).appendChild(BJ.strategyTable.render(view)); }

      container.appendChild(h('div', { className: 'mode' },
        h('h3', null, 'Strateji tablosu'),
        h('p', { className: 'hint' }, 'Buradaki kural seçimi yalnızca görüntülemeyi değiştirir; testin kuralları Ayarlar’dan gelir.'),
        h('div', { className: 'form-rows' },
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Krupiye'),
            seg([true, false], ['H17', 'S17'], function () { return view.h17; }, function (v) { view.h17 = v; })),
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Surrender'),
            seg([false, true], ['Yok', 'Late surrender'], function () { return view.surrender; }, function (v) { view.surrender = v; }))),
        holder,
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn', on: { click: renderSetup } }, '← Geri ', h('kbd', null, 'Esc')))));
      draw();
    }

    // ---------- Soru ----------
    function start() {
      score = { asked: 0, correct: 0 };
      nextQuestion();
    }

    function nextQuestion() {
      stopQuiz();
      state = 'question';
      var st = s();
      var gen = st.stratDeviations ? DR.makeCountedQuestion : DR.makeQuestion;
      var q = gen(Math.random, { filter: st.stratFilter, rules: rules(), byHand: store.data().stats.strategy.byHand });
      var holder = h('div');
      var scoreEl = h('span', { className: 'run-score' }, score.asked ? 'Doğru ' + score.correct + ' / ' + score.asked : '');

      clear(container);
      container.appendChild(h('div', { className: 'mode' },
        h('div', { className: 'run-head' },
          h('span', { className: 'run-counter' }, 'Soru ' + (score.asked + 1) + ' · ' + (st.h17 ? 'H17' : 'S17') +
            (st.surrender ? ' · LS' : '') + (st.stratDeviations ? ' · sapmalar' : '')),
          scoreEl),
        holder,
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn', on: { click: renderSetup } }, 'Bitir ', h('kbd', null, 'Esc')))));

      quiz = BJ.handQuiz.mount(holder, q, {
        rules: rules(),
        onNext: nextQuestion,
        onAnswered: function (r) {
          state = 'feedback';
          score.asked++;
          if (r.ok) score.correct++;
          scoreEl.textContent = 'Doğru ' + score.correct + ' / ' + score.asked;
          store.update(function (d) { BJ.storage.recordStrategy(d, { key: q.key, ok: r.ok }); });
        }
      });
    }

    function stopQuiz() { if (quiz) { quiz.destroy(); quiz = null; } }

    var destroyLifecycle = BJ.dom.viewLifecycle(container, {
      onEscape: function () { if (state !== 'setup') renderSetup(); },
      onLeave: function () { if (state === 'question' || state === 'feedback') renderSetup(); }
    });

    renderSetup();

    return {
      destroy: function () {
        stopQuiz();
        destroyLifecycle();
        clear(container);
      }
    };
  }

  BJ.strategyView = { mount: mount };
})(window);
