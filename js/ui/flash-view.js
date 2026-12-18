/*
 * flash-view.js – Kart flaşı modu.
 * Durumlar: setup → run ⇄ (ask → feedback) … ; Esc/Durdur → setup (oturum özeti ile).
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;
  var fmtSigned = BJ.dom.fmtSigned;
  var fmtDec = BJ.dom.fmtDec;

  function mount(container, ctx) {
    var store = ctx.store;
    var state = 'setup';
    var session = null;
    var tickId = null;
    var pending = null;     // son flaştaki soru bilgisi: { endOfShoe }
    var askedAt = 0;
    var score = null;       // { asked, correct, totalMs }
    var els = {};

    function s() { return store.settings(); }
    function stopTick() { clearInterval(tickId); tickId = null; }

    // ---------- Kurulum ----------
    function renderSetup() {
      state = 'setup';
      stopTick();
      clear(container);
      var st = s();
      var f = store.data().stats.cardFlash;
      var speed = BJ.storage.SPEEDS[st.speed].label.toLowerCase();

      container.appendChild(h('div', { className: 'mode' },
        h('h3', null, 'Kart flaşı'),
        h('p', { className: 'lead' },
          'Kartlar ' + speed + ' aralıkla akar. 5–20 kartta bir durur ve running count sorulur. ',
          'Kesme kartına gelince ayakkabı biter, yeni ayakkabıda sayım 0’dan başlar.'),
        h('p', { className: 'hint' },
          'Ayakkabı: ' + st.decks + ' deste, penetrasyon %' + Math.round(st.penetration * 100) + ', hız ' + speed + '. (Ayarlar’dan değiştir.)'),
        h('div', { className: 'form-rows' },
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Gösterim'),
            h('div', { className: 'seg' }, [1, 2].map(function (n) {
              return h('button', {
                type: 'button', attrs: { 'aria-pressed': String(st.flashGroup === n) },
                on: { click: function () { store.set('flashGroup', n); renderSetup(); } }
              }, n === 1 ? 'Tek kart' : 'İkişer kart');
            })),
            h('span', { className: 'hint inline' }, st.flashGroup === 2 ? 'İkili gruplarda birbirini götüren kartları (ör. K + 5) atlamayı dene.' : ''))
        ),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn primary', on: { click: start } }, 'Başlat')),
        score && score.asked ? h('p', { className: 'session-summary' },
          'Son oturum: ', h('strong', null, score.correct + ' / ' + score.asked + ' doğru'),
          ', ortalama cevap süresi ' + fmtDec(score.totalMs / score.asked / 1000, 1) + ' sn.') : null,
        h('div', { className: 'records' },
          h('h4', null, 'Kayıtlar'),
          h('p', { className: 'hint' }, f.asked
            ? 'Toplam ' + f.asked + ' soru, ' + f.correct + ' doğru (%' + Math.round(100 * f.correct / f.asked) +
              '), ortalama cevap süresi ' + fmtDec(f.totalResponseMs / f.asked / 1000, 1) + ' sn.'
            : 'Henüz soru cevaplanmadı.'))
      ));
    }

    // ---------- Akış ----------
    function start() {
      var st = s();
      session = new BJ.flash.FlashSession({ decks: st.decks, penetration: st.penetration });
      score = { asked: 0, correct: 0, totalMs: 0 };
      pending = null;
      renderRun();
      resume();
    }

    function renderRun() {
      clear(container);
      els.shoe = h('span', { className: 'run-counter' });
      els.score = h('span', { className: 'run-score' });
      els.bar = h('div', { className: 'bar' });
      els.stage = h('div', { className: 'stage' });
      els.panel = h('div', { className: 'flash-panel' });
      container.appendChild(h('div', { className: 'mode run' },
        h('div', { className: 'run-head' }, els.shoe, els.score),
        h('div', { className: 'progress', attrs: { title: 'Kesme kartına kalan' } }, els.bar),
        els.stage,
        els.panel,
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn', on: { click: renderSetup } }, 'Durdur ', h('kbd', null, 'Esc')))
      ));
      updateHead();
    }

    function updateHead() {
      var shoe = session.shoe;
      els.shoe.textContent = 'Ayakkabı ' + session.shoeNumber + ' · ' + shoe.dealt + ' / ' + shoe.cutIndex + ' kart (kesme kartına)';
      els.bar.style.width = (100 * Math.min(1, shoe.dealt / shoe.cutIndex)) + '%';
      els.score.textContent = score.asked ? 'Doğru ' + score.correct + ' / ' + score.asked : '';
    }

    function resume() {
      state = 'run';
      clear(els.panel);
      clear(els.stage);
      tick();
      tickId = setInterval(tick, BJ.storage.SPEEDS[s().speed].ms);
    }

    function tick() {
      if (state !== 'run') return;
      if (pending) { ask(); return; }  // son kart(lar) bir gösterim süresi boyunca görüldü
      var group = s().flashGroup;
      var shown = [];
      for (var i = 0; i < group; i++) {
        var r = session.deal();
        shown.push(r.card);
        if (r.ask) { pending = { endOfShoe: r.endOfShoe }; break; }
      }
      clear(els.stage).appendChild(h('div', { className: 'card-row' }, shown.map(function (c) {
        return BJ.cardview.render(c, { size: 'lg', deal: true });
      })));
      updateHead();
    }

    // ---------- Soru ----------
    function ask() {
      stopTick();
      state = 'ask';
      var endOfShoe = pending.endOfShoe;
      clear(els.stage).appendChild(h('div', { className: 'stage-msg' },
        endOfShoe ? 'Kesme kartı! Ayakkabı bitti.' : 'Dur!'));
      var form = BJ.dom.answerForm({
        id: 'flash-answer',
        label: 'Running count kaç?',
        placeholder: 'ör. +3',
        parse: BJ.count.parseCount,
        invalidMsg: 'Bir tam sayı yaz (ör. 0, +2, −1).',
        onSubmit: answer
      });
      clear(els.panel).appendChild(form);
      form.focusInput();
      askedAt = performance.now();
    }

    function answer(n) {
      var ms = performance.now() - askedAt;
      var res = session.check(n);
      var endOfShoe = pending.endOfShoe;
      pending = null;
      score.asked++;
      if (res.ok) score.correct++;
      score.totalMs += ms;
      store.update(function (d) { BJ.storage.recordFlash(d, { ok: res.ok, responseMs: ms }); });
      state = 'feedback';
      updateHead();

      var next = h('button', { type: 'button', className: 'btn primary', on: { click: resume } }, 'Devam ', h('kbd', null, 'Enter'));
      clear(els.panel).appendChild(h('div', { className: 'feedback ' + (res.ok ? 'ok' : 'bad') },
        h('p', { className: 'verdict-sm' }, res.ok
          ? '✔ Doğru: ' + fmtSigned(res.expected)
          : '✘ Yanlış. Doğrusu ' + fmtSigned(res.expected) + ' (senin cevabın ' + fmtSigned(n) + ')'),
        h('p', { className: 'hint' }, 'Cevap süresi ' + fmtDec(ms / 1000, 1) + ' sn.' +
          (!res.ok && !endOfShoe ? ' Saymaya doğru değerden devam et.' : '')),
        endOfShoe ? h('p', null, 'Yeni ayakkabı karıştırılıyor – sayım 0’dan başlar.') : null,
        h('div', { className: 'actions' }, next)));
      next.focus();
    }

    var destroyLifecycle = BJ.dom.viewLifecycle(container, {
      onEscape: function () { if (state !== 'setup') renderSetup(); },
      onLeave: function () { if (state !== 'setup') renderSetup(); }
    });

    renderSetup();

    return {
      destroy: function () {
        stopTick();
        destroyLifecycle();
        clear(container);
      }
    };
  }

  BJ.flashView = { mount: mount };
})(window);
