/*
 * stats-view.js – İstatistik sekmesi: ders ilerlemesi, mod başına özet kutucukları,
 * deste geri sayımı süreleri, en çok hata yapılan 10 el, onaylı sıfırlama.
 * Sekme her açıldığında ve sıfırlamadan sonra yeniden çizilir.
 * Sıfırlamadan sonra document üzerinde 'bj:reset' olayı yayınlanır (diğer sekmeler tazelenir).
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;
  var fmtTime = BJ.dom.fmtTime;
  var fmtDec = BJ.dom.fmtDec;

  function pct(a, b) { return b ? '%' + Math.round((100 * a) / b) : '—'; }

  function fmtDate(iso, withTime) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var o = { day: '2-digit', month: '2-digit', year: 'numeric' };
    if (withTime) { o = { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }; }
    return d.toLocaleString('tr-TR', o);
  }

  /** Stat kutucuğu: etiket · değer · alt açıklama */
  function tile(label, value, sub) {
    return h('div', { className: 'stat-tile' },
      h('div', { className: 'stat-label' }, label),
      h('div', { className: 'stat-value' }, value),
      sub ? h('div', { className: 'stat-sub' }, sub) : null);
  }

  function section(title, children) {
    return h('section', { className: 'stats-section' }, h('h3', null, title), children);
  }

  function empty(text) { return h('p', { className: 'hint' }, text); }

  function mount(panel, store) {
    var confirming = null;   // 'stats' | 'all' | null

    function render() {
      var d = store.data();
      var s = d.stats;
      clear(panel);
      panel.appendChild(h('h2', null, 'İstatistik'));

      // ---- Ders ilerlemesi
      var lessons = BJ.lessons.LESSONS;
      var passedCount = lessons.filter(function (l) { return d.lessons[l.id] && d.lessons[l.id].passed; }).length;
      panel.appendChild(section('Ders ilerlemesi', [
        h('div', { className: 'stat-row' }, tile('Geçilen ders', passedCount + ' / ' + lessons.length)),
        h('table', { className: 'stats-table' },
          h('thead', null, h('tr', null, h('th', null, 'Ders'), h('th', null, 'Durum'))),
          h('tbody', null, lessons.map(function (l) {
            var e = d.lessons[l.id];
            var status = e && e.passed ? '✔ Geçildi' + (e.passedAt ? ' (' + fmtDate(e.passedAt) + ')' : '')
              : BJ.lessons.isUnlocked(d.lessons, l.id) ? 'Açık' : 'Kilitli';
            return h('tr', null, h('td', null, l.id + '. ' + l.title), h('td', { className: e && e.passed ? 'ok' : '' }, status));
          })))
      ]));

      // ---- Deste geri sayımı
      var dc = s.deckCountdown;
      var bestRows = [1, 2, 6, 8].map(function (n) {
        return { n: n, normal: dc.best[BJ.storage.bestKey(n, false)], hard: dc.best[BJ.storage.bestKey(n, true)] };
      }).filter(function (r) { return r.normal || r.hard; });
      var recent = dc.history.slice(-10).reverse();
      panel.appendChild(section('Deste geri sayımı', dc.runs ? [
        h('div', { className: 'stat-row' },
          tile('Deneme', String(dc.runs)),
          tile('Doğru', pct(dc.correct, dc.runs), dc.correct + ' / ' + dc.runs)),
        bestRows.length ? h('table', { className: 'stats-table' },
          h('caption', null, 'En iyi süreler (doğru ve elle ilerlenen denemeler)'),
          h('thead', null, h('tr', null, h('th', null, 'Deste'), h('th', { className: 'num' }, 'Normal'), h('th', { className: 'num' }, 'Zor mod'))),
          h('tbody', null, bestRows.map(function (r) {
            return h('tr', null, h('td', null, String(r.n)),
              h('td', { className: 'num' }, r.normal ? fmtTime(r.normal) : '—'),
              h('td', { className: 'num' }, r.hard ? fmtTime(r.hard) : '—'));
          }))) : empty('Henüz rekor yok (rekor için elle ilerlenen, doğru bir deneme gerekir).'),
        h('table', { className: 'stats-table' },
          h('caption', null, 'Son ' + recent.length + ' deneme'),
          h('thead', null, h('tr', null, ['Tarih', 'Deste', 'Süre', 'Sonuç', 'Mod'].map(function (t, i) {
            return h('th', { className: i === 2 ? 'num' : '' }, t);
          }))),
          h('tbody', null, recent.map(function (r) {
            var mode = [r.auto ? 'otomatik' : 'elle', r.hidden ? 'zor' : null].filter(Boolean).join(', ');
            return h('tr', null,
              h('td', null, fmtDate(r.date, true)), h('td', null, String(r.decks)),
              h('td', { className: 'num' }, fmtTime(r.timeMs)),
              h('td', { className: r.ok ? 'ok' : 'bad' }, r.ok ? '✔ Doğru' : '✘ Yanlış'),
              h('td', { className: 'hint' }, mode));
          })))
      ] : empty('Henüz deneme yok. Pratik → Deste geri sayımı.')));

      // ---- Kart flaşı ve true count
      var f = s.cardFlash;
      var t = s.trueCount;
      panel.appendChild(section('Kart flaşı ve true count', (f.asked || t.asked) ? h('div', { className: 'stat-row' },
        f.asked ? [
          tile('Kart flaşı doğruluğu', pct(f.correct, f.asked), f.correct + ' / ' + f.asked + ' soru'),
          tile('Ortalama cevap süresi', fmtDec(f.totalResponseMs / f.asked / 1000, 1) + ' sn', 'kart flaşında')
        ] : null,
        t.asked ? tile('True count doğruluğu', pct(t.correct, t.asked), t.correct + ' / ' + t.asked + ' soru') : null,
        t.deckAsked ? tile('Deste tahmini', pct(t.deckCorrect, t.deckAsked), t.deckCorrect + ' / ' + t.deckAsked + ' (±0,5 deste)') : null,
        t.betAsked ? tile('Bahis', pct(t.betCorrect, t.betAsked), t.betCorrect + ' / ' + t.betAsked) : null
      ) : empty('Henüz soru cevaplanmadı. Pratik → Kart flaşı / True count.')));

      // ---- Basic strategy
      var sg = s.strategy;
      var weak = Object.keys(sg.byHand)
        .map(function (k) { var e = sg.byHand[k]; return { key: k, asked: e.asked, wrong: e.asked - e.correct }; })
        .filter(function (e) { return e.wrong > 0; })
        .sort(function (a, b) { return (b.wrong / b.asked) - (a.wrong / a.asked) || b.wrong - a.wrong || a.key.localeCompare(b.key); })
        .slice(0, 10);
      panel.appendChild(section('Basic strategy testi', sg.asked ? [
        h('div', { className: 'stat-row' },
          tile('Doğruluk', pct(sg.correct, sg.asked), sg.correct + ' / ' + sg.asked + ' soru'),
          tile('Farklı el', String(Object.keys(sg.byHand).length), 'sorulan el × krupiye kartı')),
        weak.length ? h('table', { className: 'stats-table' },
          h('caption', null, 'En çok hata yapılan ' + weak.length + ' el'),
          h('thead', null, h('tr', null, h('th', null, 'El'), h('th', { className: 'num' }, 'Soru'), h('th', { className: 'num' }, 'Yanlış'), h('th', { className: 'num' }, 'Hata oranı'))),
          h('tbody', null, weak.map(function (e) {
            return h('tr', null, h('td', null, BJ.drill.keyLabel(e.key)),
              h('td', { className: 'num' }, String(e.asked)), h('td', { className: 'num' }, String(e.wrong)),
              h('td', { className: 'num' }, pct(e.wrong, e.asked)));
          }))) : empty('Hata yapılan el yok.'),
        h('p', { className: 'hint' }, 'Hata yapılan eller Pratik’teki testte daha sık sorulur.')
      ] : empty('Henüz soru cevaplanmadı. Pratik → Basic strategy testi.')));

      // ---- Sıfırlama
      panel.appendChild(section('Sıfırlama', renderReset()));
    }

    function renderReset() {
      if (confirming) {
        var what = confirming === 'stats'
          ? 'Tüm pratik istatistikleri ve rekorlar silinecek. Ders ilerlemesi ve ayarlar korunur.'
          : 'Tüm istatistikler ve ders ilerlemesi silinecek; dersler yeniden kilitlenir. Ayarlar korunur.';
        var cancel = h('button', { type: 'button', className: 'btn', on: { click: function () { confirming = null; render(); } } }, 'Vazgeç');
        var box = h('div', { className: 'confirm-box', attrs: { role: 'alertdialog', 'aria-label': 'Sıfırlama onayı' } },
          h('p', null, h('strong', null, 'Emin misin? '), what, ' Bu işlem geri alınamaz.'),
          h('div', { className: 'actions' },
            h('button', { type: 'button', className: 'btn danger', on: { click: doReset } }, 'Evet, sıfırla'),
            cancel));
        setTimeout(function () { cancel.focus(); }, 0);
        return box;
      }
      return h('div', { className: 'actions' },
        h('button', { type: 'button', className: 'btn', on: { click: function () { confirming = 'stats'; render(); } } }, 'İstatistikleri sıfırla'),
        h('button', { type: 'button', className: 'btn', on: { click: function () { confirming = 'all'; render(); } } }, 'Tüm ilerlemeyi sıfırla'));
    }

    function doReset() {
      var kind = confirming;
      store.update(function (d) {
        BJ.storage.resetStats(d);
        if (kind === 'all') BJ.storage.resetLessons(d);
      });
      confirming = null;
      document.dispatchEvent(new CustomEvent('bj:reset', { detail: kind }));
      render();
      panel.insertBefore(h('p', { className: 'flash-msg ok', attrs: { role: 'status' } },
        kind === 'all' ? 'Tüm ilerleme sıfırlandı.' : 'İstatistikler sıfırlandı.'), panel.children[1]);
    }

    document.addEventListener('bj:tab', function (e) {
      if (e.detail === 'stats') { confirming = null; render(); }
    });
    render();
  }

  BJ.statsView = { mount: mount };
})(window);
