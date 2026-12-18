/*
 * countdown-view.js – Deste geri sayımı modu.
 * Durumlar: setup → run → answer → result (→ run …). Esc ile kurulum ekranına dönülür.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;
  var fmtTime = BJ.dom.fmtTime;
  var fmtSigned = BJ.dom.fmtSigned;
  var GROUP_LABELS = BJ.countdown.GROUP_LABELS;

  /** ctx: { store } → { destroy } */
  function mount(container, ctx) {
    var store = ctx.store;
    var state = 'setup';
    var session = null;
    var auto = false;
    var startT = 0;
    var timerId = null;
    var autoId = null;
    var els = {};

    function s() { return store.settings(); }

    function stopTimers() {
      clearInterval(timerId);
      clearInterval(autoId);
      timerId = autoId = null;
    }

    function isVisible() {
      return container.isConnected && !container.closest('[hidden]');
    }

    // ---------- Kurulum ----------
    function seg(key, values, fmt) {
      return h('div', { className: 'seg', attrs: { role: 'group' } }, values.map(function (v) {
        return h('button', {
          type: 'button',
          attrs: { 'aria-pressed': String(s()[key] === v) },
          on: { click: function () { store.set(key, v); renderSetup(); } }
        }, fmt(v));
      }));
    }

    function renderSetup() {
      state = 'setup';
      stopTimers();
      clear(container);
      var st = s();
      var speedLabel = BJ.storage.SPEEDS[st.speed].label;

      container.appendChild(h('div', { className: 'mode' },
        h('h3', null, 'Deste geri sayımı'),
        h('p', { className: 'lead' },
          'Desteyi kart kart say. Doğru saydıysan sonunda sayım 0 olur. Amaç: hatasız ve giderek daha hızlı.'),
        h('div', { className: 'form-rows' },
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Deste'),
            seg('countdownDecks', BJ.storage.OPTIONS.countdownDecks, function (v) { return String(v); })),
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'İlerleme'),
            seg('countdownAuto', [false, true], function (v) { return v ? 'Otomatik' : 'Elle'; }),
            h('span', { className: 'hint inline' }, st.countdownAuto
              ? 'Kartlar ' + speedLabel.toLowerCase() + ' aralıkla akar (Ayarlar → Hız).'
              : 'Boşluk veya Enter ile sonraki kart.')),
          h('div', { className: 'form-row' }, h('span', { className: 'form-label' }, 'Zor mod'),
            h('label', { className: 'check' },
              h('input', {
                type: 'checkbox',
                checked: st.countdownHidden,
                on: { change: function (e) { store.set('countdownHidden', e.target.checked); renderSetup(); } }
              }),
              ' 1 kart gizlice ayrılır; sonunda gizli kartın grubunu da söylersin.'))
        ),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn primary', on: { click: start } }, 'Başlat')),
        renderRecords()
      ));
    }

    function renderRecords() {
      var dc = store.data().stats.deckCountdown;
      var decks = s().countdownDecks;
      var best = dc.best[BJ.storage.bestKey(decks, false)];
      var bestHard = dc.best[BJ.storage.bestKey(decks, true)];
      var recent = dc.history.slice(-5).reverse();
      var pct = dc.runs ? Math.round((dc.correct / dc.runs) * 100) : 0;

      return h('div', { className: 'records' },
        h('h4', null, 'Kayıtlar'),
        h('p', null,
          'En iyi süre (' + decks + ' deste, elle): ',
          h('strong', null, best ? fmtTime(best) : '—'),
          ' · zor mod: ',
          h('strong', null, bestHard ? fmtTime(bestHard) : '—')),
        h('p', { className: 'hint' }, dc.runs
          ? 'Toplam ' + dc.runs + ' deneme, ' + dc.correct + ' doğru (%' + pct + ').'
          : 'Henüz deneme yok.'),
        recent.length ? h('table', { className: 'history' },
          h('thead', null, h('tr', null, ['Tarih', 'Deste', 'Süre', 'Sonuç', ''].map(function (t) { return h('th', null, t); }))),
          h('tbody', null, recent.map(function (r) {
            var flags = [r.auto ? 'otomatik' : null, r.hidden ? 'zor' : null].filter(Boolean).join(', ');
            return h('tr', null,
              h('td', null, fmtDate(r.date)),
              h('td', null, String(r.decks)),
              h('td', null, fmtTime(r.timeMs)),
              h('td', { className: r.ok ? 'ok' : 'bad' }, r.ok ? '✔ Doğru' : '✘ Yanlış'),
              h('td', { className: 'hint' }, flags));
          }))
        ) : null
      );
    }

    function fmtDate(iso) {
      var d = new Date(iso);
      if (isNaN(d)) return '';
      return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    }

    // ---------- Sayım ----------
    function start() {
      var st = s();
      auto = st.countdownAuto;
      session = new BJ.countdown.Countdown({ decks: st.countdownDecks, hideOne: st.countdownHidden });
      state = 'run';
      renderRun();
      startT = performance.now();
      showNext();
      timerId = setInterval(tick, 100);
      if (auto) autoId = setInterval(advance, BJ.storage.SPEEDS[st.speed].ms);
    }

    function renderRun() {
      clear(container);
      els.counter = h('span', { className: 'run-counter' });
      els.timer = h('span', { className: 'run-timer' }, '0:00,0');
      els.bar = h('div', { className: 'bar' });
      els.stage = h('div', { className: 'stage' });

      container.appendChild(h('div', { className: 'mode run' },
        h('div', { className: 'run-head' }, els.counter, els.timer),
        h('div', { className: 'progress' }, els.bar),
        els.stage,
        h('div', { className: 'actions' },
          auto ? null : h('button', { type: 'button', className: 'btn primary', on: { click: advance } },
            'Sonraki ', h('kbd', null, 'Boşluk')),
          h('button', { type: 'button', className: 'btn', on: { click: renderSetup } },
            'Vazgeç ', h('kbd', null, 'Esc')))
      ));
    }

    function showNext() {
      var card = session.next();
      clear(els.stage).appendChild(BJ.cardview.render(card, { size: 'lg', deal: true }));
      els.counter.textContent = 'Kart ' + session.shown() + ' / ' + session.total();
      els.bar.style.width = (100 * session.shown() / session.total()) + '%';
    }

    function tick() {
      els.timer.textContent = fmtTime(performance.now() - startT);
    }

    /** Sonraki karta geç; son kart zaten gösterildiyse cevaba geç. */
    function advance() {
      if (state !== 'run') return;
      if (session.isDone()) finishRun();
      else showNext();
    }

    function finishRun() {
      var timeMs = Math.round(performance.now() - startT);
      stopTimers();
      state = 'answer';
      renderAnswer(timeMs);
    }

    // ---------- Cevap ----------
    function renderAnswer(timeMs) {
      clear(container);
      var group = null;
      var input = h('input', {
        type: 'text', id: 'cd-answer', className: 'num-input',
        autocomplete: 'off', placeholder: 'ör. 0',
        attrs: { inputmode: 'text', 'aria-label': 'Son sayım' }
      });
      var error = h('p', { className: 'error', attrs: { role: 'alert' } });

      var groupButtons = null;
      if (session.hideOne) {
        groupButtons = h('div', { className: 'seg' }, ['low', 'neutral', 'high'].map(function (g) {
          return h('button', {
            type: 'button',
            attrs: { 'aria-pressed': 'false' },
            dataset: { group: g },
            on: {
              click: function (e) {
                group = g;
                Array.prototype.forEach.call(groupButtons.children, function (b) {
                  b.setAttribute('aria-pressed', String(b === e.currentTarget));
                });
                input.focus();
              }
            }
          }, GROUP_LABELS[g]);
        }));
      }

      var form = h('form', {
        className: 'answer-form',
        on: {
          submit: function (e) {
            e.preventDefault();
            var n = BJ.count.parseCount(input.value);
            if (n === null) { error.textContent = 'Bir tam sayı yaz (ör. 0, +2, −1).'; input.focus(); return; }
            if (session.hideOne && !group) { error.textContent = 'Gizli kartın grubunu seç.'; return; }
            submitAnswer(n, group, timeMs);
          }
        }
      },
        h('label', { htmlFor: 'cd-answer', className: 'q' }, 'Son sayım kaç?'),
        input,
        session.hideOne ? [h('p', { className: 'q' }, 'Gizli kart hangi gruptan?'), groupButtons] : null,
        error,
        h('div', { className: 'actions' },
          h('button', { type: 'submit', className: 'btn primary' }, 'Kontrol et ', h('kbd', null, 'Enter')))
      );

      container.appendChild(h('div', { className: 'mode' },
        h('h3', null, 'Bitti!'),
        h('p', { className: 'hint' }, 'Süre: ' + fmtTime(timeMs) + ' (durdu)'),
        form));
      input.focus();
    }

    function submitAnswer(answer, group, timeMs) {
      var ev = session.evaluate(answer, group);
      var decks = session.decks;
      var isRecord = store.update(function (data) {
        return BJ.storage.recordCountdown(data, { decks: decks, timeMs: timeMs, ok: ev.ok, hidden: session.hideOne, auto: auto });
      });
      state = 'result';
      renderResult(ev, answer, group, timeMs, isRecord);
    }

    // ---------- Sonuç ----------
    function renderResult(ev, answer, group, timeMs, isRecord) {
      clear(container);
      var perCard = timeMs / session.total() / 1000;
      var again = h('button', { type: 'button', className: 'btn primary', on: { click: start } }, 'Tekrar ', h('kbd', null, 'Enter'));

      container.appendChild(h('div', { className: 'mode result' },
        h('div', { className: 'verdict ' + (ev.ok ? 'ok' : 'bad') }, ev.ok ? '✔ Doğru' : '✘ Yanlış'),
        h('dl', { className: 'facts' },
          h('dt', null, 'Senin sayımın'), h('dd', { className: ev.countOk ? 'ok' : 'bad' }, fmtSigned(answer)),
          h('dt', null, 'Doğru sayım'), h('dd', null, fmtSigned(ev.expectedCount)),
          session.hideOne ? [
            h('dt', null, 'Gizli kart'),
            h('dd', null, BJ.cardview.render(session.hidden, { size: 'sm' }), ' ', GROUP_LABELS[ev.expectedGroup]),
            h('dt', null, 'Senin seçimin'), h('dd', { className: ev.groupOk ? 'ok' : 'bad' }, GROUP_LABELS[group])
          ] : null,
          h('dt', null, 'Süre'), h('dd', null, fmtTime(timeMs),
            isRecord ? h('span', { className: 'badge' }, 'Yeni rekor!') : null),
          h('dt', null, 'Kart başına'), h('dd', null, perCard.toFixed(2).replace('.', ',') + ' sn')
        ),
        !ev.ok && !session.hideOne
          ? h('p', { className: 'hint' }, 'İpucu: tam destenin sayımı her zaman 0’dır. Kartları ikişer ikişer eşleyip (ör. K ile 5) birbirini götürenleri atlamak hızlandırır.')
          : null,
        auto && ev.ok ? h('p', { className: 'hint' }, 'Otomatik moddaki süre rekor sayılmaz.') : null,
        h('div', { className: 'actions' },
          again,
          h('button', { type: 'button', className: 'btn', on: { click: renderSetup } }, 'Ayarlar ve kayıtlar'))
      ));
      again.focus();
    }

    // ---------- Klavye ve sekme değişimi ----------
    function onKey(e) {
      if (!isVisible()) return;
      if (e.key === 'Escape' && (state === 'run' || state === 'answer')) { renderSetup(); return; }
      // Odaklı buton/girdi kendi davranışını yapar (ör. odaklı butonda boşluk = tıklama); çift işlem olmasın.
      var tag = e.target && e.target.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'SUMMARY') return;
      if (state === 'run' && !auto && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        advance();
      } else if (state === 'result' && e.key === 'Enter') {
        e.preventDefault();
        start();
      }
    }

    function onTab(e) {
      // Başka sekmeye geçilirse yarım kalan deneme iptal edilir (kaydedilmez).
      if (e.detail !== 'practice' && (state === 'run' || state === 'answer')) renderSetup();
    }

    document.addEventListener('keydown', onKey);
    document.addEventListener('bj:tab', onTab);
    renderSetup();

    return {
      destroy: function () {
        stopTimers();
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('bj:tab', onTab);
        clear(container);
      }
    };
  }

  BJ.countdownView = { mount: mount };
})(window);
