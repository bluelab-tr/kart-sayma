/*
 * strategy-table.js – Basic strategy tablosunun ekranda gösterimi.
 * Hücreler doğrudan strateji motorundan (BJ.strategy.tableCode) okunur; ayrı bir kopya yoktur.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var ST = BJ.strategy;

  var TITLES = { hard: 'Sert eller', soft: 'Yumuşak eller', pair: 'Çiftler' };

  function rowLabel(kind, row) {
    if (kind === 'hard') return String(row);
    if (kind === 'soft') return 'A,' + (row - 11) + ' (' + row + ')';
    return row + ',' + row;
  }

  function rulesText(rules) {
    return '4–8 deste · DAS · ' + (rules.h17 ? "H17 (krupiye yumuşak 17'de çeker)" : "S17 (krupiye 17'de durur)") +
      ' · Late surrender ' + (rules.surrender ? 'açık' : 'yok');
  }

  function cell(code, hl) {
    return h('td', { className: 'c c-' + code + (hl ? ' hl' : ''), title: ST.CODE_LABELS[code] }, code);
  }

  function headRow() {
    return h('tr', null, h('th', { className: 'corner-th' }, 'El \\ Krupiye'),
      ST.UPS.map(function (u) { return h('th', null, u); }));
  }

  /** opts.highlight: { kind, row, up } */
  function renderTable(kind, rules, opts) {
    var hl = opts && opts.highlight;
    return h('table', { className: 'chart' },
      h('caption', null, TITLES[kind]),
      h('thead', null, headRow()),
      h('tbody', null, ST.ROWS[kind].map(function (row) {
        var rowHl = hl && hl.kind === kind && String(hl.row) === String(row);
        return h('tr', { className: rowHl ? 'hl-row' : '' },
          h('th', null, rowLabel(kind, row)),
          ST.UPS.map(function (up) { return cell(ST.tableCode(kind, row, up, rules), rowHl && hl.up === up); }));
      })));
  }

  function legend(rules) {
    var codes = ['H', 'S', 'D', 'Ds', 'P'].concat(rules.surrender ? ['Rh', 'Rs', 'Rp'] : []);
    return h('dl', { className: 'chart-legend' }, codes.map(function (c) {
      return [h('dt', null, h('span', { className: 'c c-' + c }, c)), h('dd', null, ST.CODE_LABELS[c])];
    }));
  }

  /** Üç tablonun tamamı. */
  function render(rules, opts) {
    return h('div', { className: 'chart-wrap' },
      h('p', { className: 'chart-rules' }, rulesText(rules)),
      legend(rules),
      h('div', { className: 'chart-grid' },
        renderTable('hard', rules, opts),
        h('div', null, renderTable('soft', rules, opts), renderTable('pair', rules, opts))),
      h('p', { className: 'hint' },
        '“Olmazsa”: üç veya daha fazla kartlı elde double/teslim yoktur; bölünmüş elde teslim yoktur. ',
        'Çift satırlarında P dışındaki hücreler elin toplamına göre oynanır (ör. 5,5 = sert 10).'));
  }

  /** Tek satır (geri bildirimde): ilgili hücre vurgulu. */
  function renderRow(kind, row, rules, up) {
    return h('table', { className: 'chart chart-row' },
      h('thead', null, headRow()),
      h('tbody', null, h('tr', { className: 'hl-row' },
        h('th', null, rowLabel(kind, row)),
        ST.UPS.map(function (u) { return cell(ST.tableCode(kind, row, u, rules), u === up); }))));
  }

  BJ.strategyTable = { render: render, renderRow: renderRow, rowLabel: rowLabel, rulesText: rulesText };
})(window);
