/*
 * learn-view.js – Öğren sekmesi: ders listesi → ders sayfası (anlatım + alıştırmalar) → alıştırma.
 * İlerleme BJ.store içindeki `lessons` alanında tutulur; kilit kuralı BJ.lessons.isUnlocked.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;
  var fmtSigned = BJ.dom.fmtSigned;
  var fmtDec = BJ.dom.fmtDec;
  var fmtTime = BJ.dom.fmtTime;
  var L = BJ.lessons;
  var rng = Math.random;

  function passText(part) {
    var p = part.pass;
    var t = p.type === 'streak' ? 'Arka arkaya ' + p.target + ' doğru' : p.size + ' sorudan en az ' + p.need + ' doğru';
    if (part.kind === 'series') t = p.size + ' seriden en az ' + p.need + '’ü doğru';
    if (part.kind === 'hilo') t += ', her kart en fazla ' + part.timeLimitMs / 1000 + ' sn';
    if (part.kind === 'series') t += ', her seri en fazla ' + part.timeLimitMs / 1000 + ' sn';
    return t;
  }

  function mount(panel, store) {
    var runner = null;     // etkin alıştırma { destroy }

    function lessonsData() { return store.data().lessons; }
    function rules() { var s = store.settings(); return { h17: s.h17, surrender: s.surrender }; }
    function isPassed(id) { var e = lessonsData()[id]; return !!(e && e.passed); }
    function partPassed(lessonId, partId) { var e = lessonsData()[lessonId]; return !!(e && e.parts && e.parts[partId]); }

    function stopRunner() { if (runner) { runner.destroy(); runner = null; } }

    // ---------- Ders listesi ----------
    function showList() {
      stopRunner();
      clear(panel);
      panel.appendChild(h('h2', null, 'Öğren'));
      panel.appendChild(h('p', { className: 'lead' }, 'Dersler sırayla açılır: bir dersin alıştırmasını geçince sonraki ders açılır.'));
      panel.appendChild(h('ol', { className: 'lesson-list' }, L.LESSONS.map(function (l) {
        var unlocked = L.isUnlocked(lessonsData(), l.id);
        var passed = isPassed(l.id);
        var status = l.soon && unlocked ? 'Yakında – ' + l.soon : passed ? '✔ Geçildi' : unlocked ? 'Açık' : '🔒 Kilitli';
        var cls = 'lesson-item' + (passed ? ' passed' : '') + (!unlocked ? ' locked' : '');
        return h('li', null, h('button', {
          type: 'button', className: cls, disabled: !unlocked || !!l.soon,
          on: { click: function () { showLesson(l.id); } }
        },
          h('span', { className: 'lesson-no' }, l.id),
          h('span', { className: 'lesson-title' }, l.title),
          h('span', { className: 'lesson-status' }, status)));
      })));
    }

    // ---------- Ders sayfası ----------
    function showLesson(id, flash) {
      stopRunner();
      var l = L.getLesson(id);
      if (!l || !L.isUnlocked(lessonsData(), id)) { showList(); return; }
      clear(panel);
      panel.appendChild(h('button', { type: 'button', className: 'btn link back', on: { click: showList } }, '← Dersler'));
      if (flash) panel.appendChild(flash);
      panel.appendChild(h('article', { className: 'lesson' },
        h('h2', null, 'Ders ' + l.id + ' · ' + l.title),
        h('div', { className: 'lesson-body' }, BJ.lessonContent[l.id]({ rules: rules() })),
        h('h3', null, 'Alıştırma'),
        h('ol', { className: 'part-list' }, l.parts.map(function (p, i) {
          var done = partPassed(l.id, p.id);
          var prevOk = l.parts.slice(0, i).every(function (q) { return partPassed(l.id, q.id); });
          return h('li', { className: 'part-item' + (done ? ' passed' : '') },
            h('div', null,
              h('strong', null, p.label),
              h('div', { className: 'hint' }, 'Geçme koşulu: ' + passText(p))),
            h('div', { className: 'part-action' },
              done ? h('span', { className: 'ok' }, '✔ Geçildi ') : null,
              h('button', {
                type: 'button', className: 'btn' + (!done && prevOk ? ' primary' : ''), disabled: !prevOk,
                title: prevOk ? '' : 'Önce önceki bölümü geç',
                on: { click: function () { startPart(l, p); } }
              }, done ? 'Tekrar çalış' : 'Başla')));
        }))));
    }

    // ---------- Alıştırma ----------
    function startPart(lesson, part) {
      stopRunner();
      clear(panel);
      var holder = h('div');
      panel.appendChild(h('button', { type: 'button', className: 'btn link back', on: { click: function () { showLesson(lesson.id); } } }, '← Ders ' + lesson.id));
      panel.appendChild(holder);
      var ctx = {
        lesson: lesson, part: part, tracker: new L.Tracker(part.pass),
        onPassed: function () { partDone(lesson, part); },
        onExit: function () { showLesson(lesson.id); }
      };
      if (part.kind === 'series') runner = seriesRunner(holder, ctx);
      else if (part.kind === 'strategy') runner = handRunner(holder, ctx, function () { return L.genStrategy(rng, part.filter, rules()); });
      else if (part.kind === 'deviation') {
        var bag = BJ.drill.scenarioBag(rng);
        runner = handRunner(holder, ctx, function () { return L.genDeviation(rng, rules(), bag); });
      }
      else runner = quizRunner(holder, ctx, QUIZ[part.kind]);
    }

    // ---------- El soruları çalıştırıcısı (Ders 5–6) ----------
    function handRunner(container, ctx, gen) {
      var quiz = null;
      var els = {};
      container.appendChild(h('div', { className: 'mode' },
        h('div', { className: 'run-head' },
          h('span', { className: 'run-counter' }, 'Ders ' + ctx.lesson.id + ' · ' + ctx.part.label + ' · ' +
            (rules().h17 ? 'H17' : 'S17') + (rules().surrender ? ' · LS' : '')),
          els.progress = h('span', { className: 'run-score' })),
        els.holder = h('div'),
        els.note = h('div'),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn', on: { click: ctx.onExit } }, 'Çık ', h('kbd', null, 'Esc')))));

      function next() {
        if (quiz) quiz.destroy();
        clear(els.note);
        els.progress.textContent = ctx.tracker.progressText();
        quiz = BJ.handQuiz.mount(els.holder, gen(), {
          rules: rules(),
          nextLabel: 'Devam',
          onNext: next,
          onAnswered: function (r) {
            var res = ctx.tracker.record(r.ok);
            els.progress.textContent = ctx.tracker.progressText();
            if (res.passed) { ctx.onPassed(); return; }
            if (res.setFailed) {
              els.note.appendChild(h('p', { className: 'set-failed' },
                'Bu tur artık geçilemez (en fazla ' + (ctx.part.pass.size - ctx.part.pass.need) + ' yanlış). Yeni tur başlıyor.'));
            }
          }
        });
      }

      var destroyLifecycle = BJ.dom.viewLifecycle(container, { tab: 'learn', onEscape: ctx.onExit, onLeave: ctx.onExit });
      next();
      return {
        destroy: function () {
          if (quiz) quiz.destroy();
          destroyLifecycle();
        }
      };
    }

    function partDone(lesson, part) {
      var r = store.update(function (d) { return L.markPartPassed(d.lessons, lesson.id, part.id); });
      var idx = L.LESSONS.indexOf(lesson);
      var next = L.LESSONS[idx + 1];
      var msg = h('div', { className: 'flash-msg ok', attrs: { role: 'status' } },
        h('strong', null, '✔ “' + part.label + '” geçildi.'),
        r.newlyPassed ? [' Ders ' + lesson.id + ' tamamlandı!', next ? ' Ders ' + next.id + ' (' + next.title + ') açıldı.' : ''] : null);
      if (r.newlyPassed && next && !next.soon) {
        msg.appendChild(h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn primary', on: { click: function () { showLesson(next.id); } } }, 'Sonraki derse geç: Ders ' + next.id)));
      }
      showLesson(lesson.id, msg);
      var b = msg.querySelector('button');
      if (b) b.focus();
    }

    // ---------- Soru-cevap çalıştırıcısı ----------
    /*
     * cfg: {
     *   gen() → soru
     *   prompt(q) → DOM
     *   buttons?: [{ label, value, key }]   (yoksa metin girişi)
     *   input?: { label, placeholder, parse, invalidMsg }
     *   check(q, cevap) → { ok, text }       (text: açıklama)
     *   autoNext?: doğru cevapta açıklama beklemeden sonraki soru
     * }
     */
    function quizRunner(container, ctx, cfg) {
      var state = 'idle';
      var q = null;
      var timeoutId = null;
      var askedAt = 0;
      var els = {};
      var limit = ctx.part.timeLimitMs || 0;

      container.appendChild(h('div', { className: 'mode' },
        h('div', { className: 'run-head' },
          h('span', { className: 'run-counter' }, 'Ders ' + ctx.lesson.id + ' · ' + ctx.part.label),
          els.progress = h('span', { className: 'run-score' })),
        limit ? h('div', { className: 'progress timer' }, els.timerBar = h('div', { className: 'bar' })) : null,
        els.prompt = h('div', { className: 'quiz-prompt' }),
        els.answer = h('div', { className: 'quiz-answer' }),
        els.feedback = h('div', { className: 'quiz-feedback', attrs: { 'aria-live': 'polite' } }),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn', on: { click: ctx.onExit } }, 'Çık ', h('kbd', null, 'Esc')))));

      function updateProgress() { els.progress.textContent = ctx.tracker.progressText(); }

      function next() {
        clearTimeout(timeoutId);
        state = 'question';
        q = cfg.gen();
        clear(els.feedback);
        clear(els.prompt).appendChild(cfg.prompt(q));
        clear(els.answer);
        if (cfg.buttons) {
          els.answer.appendChild(h('div', { className: 'answer-buttons' }, cfg.buttons.map(function (b) {
            return h('button', {
              type: 'button', className: 'btn big', dataset: { value: String(b.value) },
              on: { click: function () { answer(b.value); } }
            }, b.label, h('kbd', null, b.key));
          })));
        } else {
          var form = BJ.dom.answerForm({
            id: 'lesson-input', label: cfg.input.label, placeholder: cfg.input.placeholder,
            parse: cfg.input.parse, invalidMsg: cfg.input.invalidMsg, onSubmit: answer
          });
          els.answer.appendChild(form);
          form.focusInput();
        }
        updateProgress();
        askedAt = performance.now();
        if (limit) {
          // Süre çubuğu: tamdan boşa doğru akar
          els.timerBar.style.transition = 'none';
          els.timerBar.style.width = '100%';
          void els.timerBar.offsetWidth;
          els.timerBar.style.transition = 'width ' + limit + 'ms linear';
          els.timerBar.style.width = '0%';
          timeoutId = setTimeout(function () { answer(null); }, limit);
        }
      }

      function answer(value) {
        if (state !== 'question') return;
        clearTimeout(timeoutId);
        var elapsed = performance.now() - askedAt;
        var timedOut = value === null || (limit && elapsed > limit);
        var res = timedOut ? { ok: false, text: cfg.check(q, NaN).text } : cfg.check(q, value);
        var ok = res.ok && !timedOut;
        var r = ctx.tracker.record(ok);
        state = 'feedback';
        if (limit) { els.timerBar.style.transition = 'none'; els.timerBar.style.width = els.timerBar.getBoundingClientRect().width + 'px'; }
        els.answer.querySelectorAll('button').forEach(function (b) {
          b.disabled = true;
          if (cfg.buttons && b.dataset.value === String(value)) b.classList.add(ok ? 'correct' : 'wrong');
        });
        updateProgress();
        if (r.passed) { ctx.onPassed(); return; }

        if (ok && cfg.autoNext) {
          els.feedback.appendChild(h('p', { className: 'step-result ok' }, '✔'));
          timeoutId = setTimeout(next, 350);
          return;
        }
        var cont = h('button', { type: 'button', className: 'btn primary', on: { click: next } }, 'Devam ', h('kbd', null, 'Enter'));
        els.feedback.appendChild(h('div', null,
          h('p', { className: 'step-result ' + (ok ? 'ok' : 'bad') },
            (ok ? '✔ ' : timedOut ? '⏱ Süre doldu. ' : '✘ ') + res.text),
          r.setFailed ? h('p', { className: 'set-failed' },
            'Bu tur artık geçilemez (en fazla ' + (ctx.part.pass.size - ctx.part.pass.need) + ' yanlış). Yeni tur başlıyor.') : null,
          !ok && ctx.part.pass.type === 'streak' ? h('p', { className: 'hint' }, 'Seri sıfırlandı.') : null,
          h('div', { className: 'actions' }, cont)));
        cont.focus();
      }

      function onKey(e) {
        if (state !== 'question' || !cfg.buttons || !container.isConnected || container.closest('[hidden]')) return;
        var b = cfg.buttons.filter(function (x) { return x.key === e.key; })[0];
        if (b) { e.preventDefault(); answer(b.value); }
      }

      document.addEventListener('keydown', onKey);
      var destroyLifecycle = BJ.dom.viewLifecycle(container, { tab: 'learn', onEscape: ctx.onExit, onLeave: ctx.onExit });
      next();

      return {
        destroy: function () {
          clearTimeout(timeoutId);
          document.removeEventListener('keydown', onKey);
          destroyLifecycle();
        }
      };
    }

    // ---------- Alıştırma tanımları ----------
    var parseInt0 = BJ.count.parseCount;
    var QUIZ = {
      hilo: {
        gen: function () { return L.genHiLo(rng); },
        prompt: function (q) { return h('div', { className: 'stage' }, BJ.cardview.render(q.card, { size: 'lg', deal: true })); },
        buttons: [{ label: '+1', value: 1, key: '1' }, { label: '0', value: 0, key: '2' }, { label: '\u22121', value: -1, key: '3' }],
        autoNext: true,
        check: function (q, a) {
          var group = q.answer === 1 ? 'düşük kart (2–6)' : q.answer === 0 ? 'nötr kart (7–9)' : 'yüksek kart (10, J, Q, K, A)';
          return { ok: a === q.answer, text: q.card.rank + ' = ' + fmtSigned(q.answer) + ': ' + group + '.' };
        }
      },
      pair: {
        gen: function () { return L.genPair(rng); },
        prompt: function (q) {
          return h('div', { className: 'stage' }, h('div', { className: 'card-row' },
            q.cards.map(function (c) { return BJ.cardview.render(c, { size: 'lg', deal: true }); })));
        },
        buttons: [-2, -1, 0, 1, 2].map(function (v, i) { return { label: fmtSigned(v), value: v, key: String(i + 1) }; }),
        autoNext: true,
        check: function (q, a) {
          var parts = q.cards.map(function (c) { return c.rank + ' = ' + fmtSigned(BJ.count.hiLoValue(c)); });
          var cancel = q.answer === 0 && BJ.count.hiLoValue(q.cards[0]) !== 0 ? ' (birbirini götürür)' : '';
          return { ok: a === q.answer, text: parts.join(', ') + ' → ' + fmtSigned(q.answer) + cancel + '.' };
        }
      },
      decks: {
        gen: function () { return L.genTrueCount(rng); },
        prompt: function (q) {
          return h('div', { className: 'lesson-tray' },
            BJ.trayView.render({ decks: q.decks, dealt: q.dealt }),
            h('p', null, q.decks + ' destelik ayakkabı. Atılan kart yığınına bak: ', h('strong', null, 'kaç deste kaldı?')));
        },
        input: { label: 'Kalan deste', placeholder: 'ör. 3,5', parse: BJ.truecount.parseDecks, invalidMsg: 'Bir sayı yaz (ör. 3 veya 3,5).' },
        check: function (q, a) {
          var r = BJ.truecount.checkDecks(q, a);
          var dealtDecks = q.dealt / 52;
          return {
            ok: r.ok,
            text: 'Atılan ' + fmtDec(dealtDecks, 1) + ' deste (' + q.dealt + ' kart) → kalan ' + fmtDec(r.exact, 1) + ' deste (' + q.cardsRemaining + ' kart).' +
              (isNaN(a) ? '' : ' Senin tahminin ' + fmtDec(a) + (r.ok ? ' (±0,5 içinde).' : ' (±0,5 dışında).'))
          };
        }
      },
      tc: {
        gen: function () { return L.genTrueCount(rng); },
        prompt: function (q) {
          return h('div', { className: 'given' },
            h('div', null, h('span', { className: 'given-label' }, 'Running count'), h('span', { className: 'given-value' }, fmtSigned(q.rc))),
            h('div', null, h('span', { className: 'given-label' }, 'Kalan deste'), h('span', { className: 'given-value' }, fmtDec(q.shownDecks))));
        },
        input: { label: 'True count kaç?', placeholder: 'ör. +2', parse: parseInt0, invalidMsg: 'Bir tam sayı yaz (ör. 0, +2, −1).' },
        check: function (q, a) {
          var exact = q.rc / q.shownDecks;
          var expl = fmtSigned(q.rc) + ' ÷ ' + fmtDec(q.shownDecks) + ' = ' +
            (exact === q.tc ? fmtSigned(q.tc) + '.' : fmtDec(exact, 2).replace('-', '\u2212') + ' → aşağı yuvarla → ' + fmtSigned(q.tc) + '.');
          return { ok: a === q.tc, text: expl };
        }
      },
      bet: {
        gen: function () { return L.genBet(rng); },
        prompt: function (q) {
          if (q.type === 'tc') {
            return h('div', { className: 'given' },
              h('div', null, h('span', { className: 'given-label' }, 'True count'), h('span', { className: 'given-value' }, fmtSigned(q.tc))));
          }
          return h('div', { className: 'given' },
            h('div', null, h('span', { className: 'given-label' }, 'Running count'), h('span', { className: 'given-value' }, fmtSigned(q.rc))),
            h('div', null, h('span', { className: 'given-label' }, 'Kalan deste'), h('span', { className: 'given-value' }, fmtDec(q.decks))));
        },
        input: {
          label: 'Bahis kaç birim?', placeholder: 'ör. 2',
          parse: function (t) { var n = parseInt0(t); return n !== null && n >= 1 ? n : null; },
          invalidMsg: 'En az 1 olan bir tam sayı yaz.'
        },
        check: function (q, a) {
          var pre = q.type === 'rc'
            ? fmtSigned(q.rc) + ' ÷ ' + fmtDec(q.decks) + ' → TC ' + fmtSigned(q.tc) + '. '
            : '';
          var calc = q.tc - 1 >= 1 ? fmtSigned(q.tc) + ' − 1 = ' + q.answer + ' birim.' : 'TC − 1 < 1 → en az bahis: 1 birim.';
          return { ok: a === q.answer, text: pre + calc };
        }
      }
    };

    // ---------- Seri çalıştırıcısı (Ders 2b) ----------
    function seriesRunner(container, ctx) {
      var part = ctx.part;
      var state = 'intro';
      var q = null;
      var idx = 0;
      var startT = 0;
      var timerId = null;
      var els = {};
      var seriesNo = 0;

      container.appendChild(h('div', { className: 'mode' },
        h('div', { className: 'run-head' },
          h('span', { className: 'run-counter' }, 'Ders ' + ctx.lesson.id + ' · ' + part.label),
          els.progress = h('span', { className: 'run-score' })),
        els.body = h('div'),
        h('div', { className: 'actions' },
          h('button', { type: 'button', className: 'btn', on: { click: ctx.onExit } }, 'Çık ', h('kbd', null, 'Esc')))));

      function updateProgress() {
        var t = ctx.tracker;
        els.progress.textContent = 'Bu tur: ' + t.results.length + ' / ' + part.pass.size + ' seri, ' + t.correctInSet() + ' başarılı (en az ' + part.pass.need + ' gerekli)';
      }

      function intro(extra) {
        state = 'intro';
        clearInterval(timerId);
        clear(els.body);
        var go = h('button', { type: 'button', className: 'btn primary', on: { click: startSeries } }, 'Seriyi başlat ', h('kbd', null, 'Enter'));
        els.body.appendChild(h('div', null,
          extra || null,
          h('p', null, part.seriesLength + ' kart gelecek. Boşluk (veya Enter) ile sonraki karta geç. Son karttan sonra bir kez daha bas ve sayımı yaz. ',
            'Süre ilk kartta başlar, son karttan sonraki basışta durur; en fazla ' + part.timeLimitMs / 1000 + ' sn.'),
          h('div', { className: 'actions' }, go)));
        updateProgress();
        go.focus();
      }

      function startSeries() {
        q = L.genSeries(rng, part.seriesLength);
        idx = 0;
        seriesNo++;
        state = 'run';
        clear(els.body);
        els.body.appendChild(h('div', null,
          h('div', { className: 'run-head' },
            els.counter = h('span', { className: 'run-counter' }),
            els.timer = h('span', { className: 'run-timer' }, '0:00,0')),
          h('div', { className: 'progress' }, els.bar = h('div', { className: 'bar' })),
          els.stage = h('div', { className: 'stage' }),
          h('div', { className: 'actions' },
            h('button', { type: 'button', className: 'btn primary', on: { click: advance } }, 'Sonraki ', h('kbd', null, 'Boşluk')))));
        startT = performance.now();
        showCard();
        timerId = setInterval(function () {
          var ms = performance.now() - startT;
          els.timer.textContent = fmtTime(ms);
          els.timer.classList.toggle('over', ms > part.timeLimitMs);
        }, 100);
      }

      function showCard() {
        clear(els.stage).appendChild(BJ.cardview.render(q.cards[idx], { size: 'lg', deal: true }));
        els.counter.textContent = 'Kart ' + (idx + 1) + ' / ' + q.cards.length;
        els.bar.style.width = (100 * (idx + 1) / q.cards.length) + '%';
      }

      function advance() {
        if (state !== 'run') return;
        if (idx < q.cards.length - 1) { idx++; showCard(); return; }
        var timeMs = Math.round(performance.now() - startT);
        clearInterval(timerId);
        state = 'answer';
        clear(els.body);
        var form = BJ.dom.answerForm({
          id: 'lesson-input', label: 'Running count kaç?', placeholder: 'ör. +2',
          parse: BJ.count.parseCount, invalidMsg: 'Bir tam sayı yaz (ör. 0, +2, −1).',
          onSubmit: function (n) { result(n, timeMs); }
        });
        els.body.appendChild(h('div', null, h('p', { className: 'hint' }, 'Süre: ' + fmtTime(timeMs)), form));
        form.focusInput();
      }

      function result(n, timeMs) {
        var countOk = n === q.answer;
        var timeOk = timeMs <= part.timeLimitMs;
        var ok = countOk && timeOk;
        var r = ctx.tracker.record(ok);
        if (r.passed) { ctx.onPassed(); return; }
        var lines = [
          (countOk ? '✔ Sayım doğru: ' : '✘ Sayım yanlış. Doğrusu ' + fmtSigned(q.answer) + ', senin cevabın ') + fmtSigned(countOk ? q.answer : n) + '.',
          (timeOk ? '✔ Süre ' : '✘ Süre aşıldı: ') + fmtTime(timeMs) + ' (sınır ' + part.timeLimitMs / 1000 + ' sn).'
        ];
        intro(h('div', { className: 'step-result ' + (ok ? 'ok' : 'bad') },
          h('strong', null, 'Seri ' + seriesNo + ': ' + (ok ? 'başarılı' : 'başarısız')),
          lines.map(function (t) { return h('div', null, t); }),
          r.setFailed ? h('div', { className: 'set-failed' }, 'Bu tur artık geçilemez (en fazla ' + (part.pass.size - part.pass.need) + ' başarısız seri). Yeni tur başlıyor.') : null));
      }

      function onKey(e) {
        if (!container.isConnected || container.closest('[hidden]')) return;
        var tag = e.target && e.target.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;   // odaklı buton kendi tıklamasını yapar
        if (state === 'run' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); advance(); }
      }

      document.addEventListener('keydown', onKey);
      var destroyLifecycle = BJ.dom.viewLifecycle(container, { tab: 'learn', onEscape: ctx.onExit, onLeave: ctx.onExit });
      intro();

      return {
        destroy: function () {
          clearInterval(timerId);
          document.removeEventListener('keydown', onKey);
          destroyLifecycle();
        }
      };
    }

    // İstatistik sekmesinden sıfırlama yapılınca ders listesi yeniden çizilir (kilitler güncellenir).
    document.addEventListener('bj:reset', function () { showList(); });
    showList();
  }

  BJ.learnView = { mount: mount };
})(window);
