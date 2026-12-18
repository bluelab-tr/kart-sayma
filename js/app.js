/*
 * app.js – başlatma ve sekme yönetimi.
 * Sekme değişince document üzerinde 'bj:tab' olayı yayınlanır (detail = sekme adı).
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var TAB_KEY = 'bjc.tab';

  function localBackend() {
    try {
      var t = '__bjc_test__';
      root.localStorage.setItem(t, '1');
      root.localStorage.removeItem(t);
      return root.localStorage;
    } catch (e) {
      return null; // engelli/erişilemez → bellekte çalış
    }
  }

  function showTab(name) {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].dataset.tab === name;
      tabs[i].setAttribute('aria-selected', String(on));
      tabs[i].tabIndex = on ? 0 : -1;
    }
    var panels = document.querySelectorAll('.panel');
    for (var j = 0; j < panels.length; j++) {
      panels[j].hidden = panels[j].id !== 'tab-' + name;
    }
    try { sessionStorage.setItem(TAB_KEY, name); } catch (e) { /* yok sayılır */ }
    document.dispatchEvent(new CustomEvent('bj:tab', { detail: name }));
  }

  document.addEventListener('DOMContentLoaded', function () {
    var backend = localBackend();
    BJ.store = BJ.storage.createStore(backend || undefined);
    if (!backend) {
      document.body.insertAdjacentHTML('afterbegin',
        '<p class="banner">Tarayıcı depolaması kullanılamıyor; ilerleme bu oturumdan sonra kaybolacak.</p>');
    }

    BJ.learnView.mount(document.getElementById('tab-learn'), BJ.store);
    BJ.practiceView.mount(document.getElementById('tab-practice'), BJ.store);
    BJ.statsView.mount(document.getElementById('tab-stats'), BJ.store);

    var tablist = document.querySelector('.tabs');
    tablist.addEventListener('click', function (e) {
      var btn = e.target.closest('.tab');
      if (btn) showTab(btn.dataset.tab);
    });
    // Sekme odaktayken ← / → ile sekmeler arasında gezinme
    tablist.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var tabs = Array.prototype.slice.call(tablist.querySelectorAll('.tab'));
      var i = tabs.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      var next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      showTab(next.dataset.tab);
    });

    var saved = null;
    try { saved = sessionStorage.getItem(TAB_KEY); } catch (e) { /* yok sayılır */ }
    showTab(saved && document.getElementById('tab-' + saved) ? saved : 'learn');
  });
})(window);
