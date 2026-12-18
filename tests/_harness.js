/*
 * Node test ortamı. Test dosyaları aynı arayüzü tarayıcıda (tests.html → window.BJTest) da kullanır:
 *   { test(name, fn), assert: { equal, deepEqual, notDeepEqual, ok, throws }, BJ }
 * Dosya adı *.test.js olmadığı için node --test bunu test dosyası olarak çalıştırmaz.
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

module.exports = {
  test,
  assert,
  BJ: {
    cards: require('../js/cards.js'),
    count: require('../js/count.js'),
    storage: require('../js/storage.js'),
    countdown: require('../js/countdown.js'),
    flash: require('../js/flash.js'),
    truecount: require('../js/truecount.js'),
    strategy: require('../js/strategy.js'),
    drill: require('../js/strategy-drill.js'),
    deviations: require('../js/deviations.js'),
    lessons: require('../js/lessons.js')
  },
  fixtures: {
    strategyTables: require('./fixtures/strategy-tables.js')
  }
};
