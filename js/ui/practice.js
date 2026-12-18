/*
 * practice.js – Pratik sekmesi: ortak ayarlar + mod seçimi.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var clear = BJ.dom.clear;

  var MODES = [
    { id: 'countdown', title: 'Deste geri sayımı', desc: 'Desteyi say, sonuç 0 olmalı. Süre tutulur.', view: function () { return BJ.countdownView; } },
    { id: 'flash', title: 'Kart flaşı', desc: 'Kartlar akar, rastgele anda “running count kaç?”', view: function () { return BJ.flashView; } },
    { id: 'truecount', title: 'True count', desc: 'Running count + atılan kart yığınından true count.', view: function () { return BJ.trueCountView; } },
    { id: 'strategy', title: 'Basic strategy testi', desc: 'El + krupiye kartı → doğru hamle. Strateji tablosu burada.', view: function () { return BJ.strategyView; } }
  ];

  function mount(panel, store) {
    var current = null;
    var area = h('div', { className: 'mode-area' });

    clear(panel);
    panel.appendChild(h('h2', null, 'Pratik'));
    panel.appendChild(BJ.settingsView.render(store));
    panel.appendChild(area);

    function showMenu() {
      if (current) { current.destroy(); current = null; }
      clear(area);
      area.appendChild(h('div', { className: 'mode-grid' }, MODES.map(function (m) {
        return h('button', {
          type: 'button',
          className: 'mode-tile',
          disabled: !!m.soon,
          on: { click: function () { openMode(m); } }
        },
          h('strong', null, m.title),
          h('span', null, m.desc),
          m.soon ? h('em', { className: 'soon' }, 'Yakında – ' + m.soon) : null);
      })));
    }

    function openMode(m) {
      clear(area);
      var holder = h('div');
      area.appendChild(h('button', { type: 'button', className: 'btn link back', on: { click: showMenu } }, '← Modlar'));
      area.appendChild(holder);
      current = m.view().mount(holder, { store: store });
    }

    // Sıfırlamadan sonra mod ekranlarındaki kayıtlar eski kalmasın.
    document.addEventListener('bj:reset', function () { showMenu(); });
    showMenu();
  }

  BJ.practiceView = { mount: mount };
})(window);
