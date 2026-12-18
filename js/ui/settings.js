/*
 * settings.js – Pratik bölümünün ortak ayarlar paneli. Her değişiklik anında kaydedilir.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;

  var FIELDS = [
    { key: 'decks', label: 'Deste sayısı', fmt: function (v) { return v + ' deste'; } },
    { key: 'penetration', label: 'Penetrasyon', fmt: function (v) { return '%' + Math.round(v * 100); } },
    { key: 'speed', label: 'Hız', fmt: function (v) { return BJ.storage.SPEEDS[v].label; } },
    { key: 'h17', label: 'Krupiye kuralı', fmt: function (v) { return v ? "H17 – yumuşak 17'de çeker" : "S17 – 17'de durur"; } },
    { key: 'surrender', label: 'Late surrender', fmt: function (v) { return v ? 'Açık' : 'Kapalı'; } }
  ];

  function render(store) {
    var settings = store.settings();
    var rows = FIELDS.map(function (f) {
      var options = BJ.storage.OPTIONS[f.key];
      var id = 'set-' + f.key;
      var select = h('select', {
        id: id,
        on: {
          change: function (e) { store.set(f.key, options[e.target.selectedIndex]); }
        }
      }, options.map(function (v) {
        return h('option', { selected: v === settings[f.key] }, f.fmt(v));
      }));
      return h('div', { className: 'field' }, h('label', { htmlFor: id }, f.label), select);
    });

    return h('details', { className: 'settings' },
      h('summary', null, 'Ayarlar'),
      h('div', { className: 'settings-grid' }, rows),
      h('p', { className: 'hint' },
        'Deste sayısı ve penetrasyon kart flaşı ve true count modlarında, kural ayarları strateji modlarında kullanılır. ',
        'Hız, otomatik akan kartların gösterim süresidir.')
    );
  }

  BJ.settingsView = { render: render };
})(window);
