/*
 * Beklenen basic strategy tabloları (4–8 deste, DAS) – testler için BAĞIMSIZ kopya.
 * Motorun aksine fark listesi kullanılmaz: dört kombinasyonun her biri tam olarak yazılmıştır.
 * Sütunlar: krupiye 2 3 4 5 6 7 8 9 10 A
 * Çift satırları ekranda görünen kodu verir (bölünmüyorsa toplam tablosundaki kod).
 */
(function (root) {
  'use strict';

  var H17 = {
    hard: {
      5: 'H H H H H H H H H H',
      6: 'H H H H H H H H H H',
      7: 'H H H H H H H H H H',
      8: 'H H H H H H H H H H',
      9: 'H D D D D H H H H H',
      10: 'D D D D D D D D H H',
      11: 'D D D D D D D D D D',
      12: 'H H S S S H H H H H',
      13: 'S S S S S H H H H H',
      14: 'S S S S S H H H H H',
      15: 'S S S S S H H H H H',
      16: 'S S S S S H H H H H',
      17: 'S S S S S S S S S S',
      18: 'S S S S S S S S S S',
      19: 'S S S S S S S S S S',
      20: 'S S S S S S S S S S',
      21: 'S S S S S S S S S S'
    },
    soft: {
      13: 'H H H D D H H H H H',
      14: 'H H H D D H H H H H',
      15: 'H H D D D H H H H H',
      16: 'H H D D D H H H H H',
      17: 'H D D D D H H H H H',
      18: 'Ds Ds Ds Ds Ds S S H H H',
      19: 'S S S S Ds S S S S S',
      20: 'S S S S S S S S S S'
    },
    pair: {
      '2': 'P P P P P P H H H H',
      '3': 'P P P P P P H H H H',
      '4': 'H H H P P H H H H H',
      '5': 'D D D D D D D D H H',
      '6': 'P P P P P H H H H H',
      '7': 'P P P P P P H H H H',
      '8': 'P P P P P P P P P P',
      '9': 'P P P P P S P P S S',
      '10': 'S S S S S S S S S S',
      'A': 'P P P P P P P P P P'
    }
  };

  var H17_LS = {
    hard: {
      5: 'H H H H H H H H H H',
      6: 'H H H H H H H H H H',
      7: 'H H H H H H H H H H',
      8: 'H H H H H H H H H H',
      9: 'H D D D D H H H H H',
      10: 'D D D D D D D D H H',
      11: 'D D D D D D D D D D',
      12: 'H H S S S H H H H H',
      13: 'S S S S S H H H H H',
      14: 'S S S S S H H H H H',
      15: 'S S S S S H H H Rh Rh',
      16: 'S S S S S H H Rh Rh Rh',
      17: 'S S S S S S S S S Rs',
      18: 'S S S S S S S S S S',
      19: 'S S S S S S S S S S',
      20: 'S S S S S S S S S S',
      21: 'S S S S S S S S S S'
    },
    soft: H17.soft,
    pair: {
      '2': 'P P P P P P H H H H',
      '3': 'P P P P P P H H H H',
      '4': 'H H H P P H H H H H',
      '5': 'D D D D D D D D H H',
      '6': 'P P P P P H H H H H',
      '7': 'P P P P P P H H H H',
      '8': 'P P P P P P P P P Rp',
      '9': 'P P P P P S P P S S',
      '10': 'S S S S S S S S S S',
      'A': 'P P P P P P P P P P'
    }
  };

  var S17 = {
    hard: {
      5: 'H H H H H H H H H H',
      6: 'H H H H H H H H H H',
      7: 'H H H H H H H H H H',
      8: 'H H H H H H H H H H',
      9: 'H D D D D H H H H H',
      10: 'D D D D D D D D H H',
      11: 'D D D D D D D D D H',
      12: 'H H S S S H H H H H',
      13: 'S S S S S H H H H H',
      14: 'S S S S S H H H H H',
      15: 'S S S S S H H H H H',
      16: 'S S S S S H H H H H',
      17: 'S S S S S S S S S S',
      18: 'S S S S S S S S S S',
      19: 'S S S S S S S S S S',
      20: 'S S S S S S S S S S',
      21: 'S S S S S S S S S S'
    },
    soft: {
      13: 'H H H D D H H H H H',
      14: 'H H H D D H H H H H',
      15: 'H H D D D H H H H H',
      16: 'H H D D D H H H H H',
      17: 'H D D D D H H H H H',
      18: 'S Ds Ds Ds Ds S S H H H',
      19: 'S S S S S S S S S S',
      20: 'S S S S S S S S S S'
    },
    pair: {
      '2': 'P P P P P P H H H H',
      '3': 'P P P P P P H H H H',
      '4': 'H H H P P H H H H H',
      '5': 'D D D D D D D D H H',
      '6': 'P P P P P H H H H H',
      '7': 'P P P P P P H H H H',
      '8': 'P P P P P P P P P P',
      '9': 'P P P P P S P P S S',
      '10': 'S S S S S S S S S S',
      'A': 'P P P P P P P P P P'
    }
  };

  var S17_LS = {
    hard: {
      5: 'H H H H H H H H H H',
      6: 'H H H H H H H H H H',
      7: 'H H H H H H H H H H',
      8: 'H H H H H H H H H H',
      9: 'H D D D D H H H H H',
      10: 'D D D D D D D D H H',
      11: 'D D D D D D D D D H',
      12: 'H H S S S H H H H H',
      13: 'S S S S S H H H H H',
      14: 'S S S S S H H H H H',
      15: 'S S S S S H H H Rh H',
      16: 'S S S S S H H Rh Rh Rh',
      17: 'S S S S S S S S S S',
      18: 'S S S S S S S S S S',
      19: 'S S S S S S S S S S',
      20: 'S S S S S S S S S S',
      21: 'S S S S S S S S S S'
    },
    soft: S17.soft,
    pair: S17.pair
  };

  var api = {
    'H17': { rules: { h17: true, surrender: false }, table: H17 },
    'H17-LS': { rules: { h17: true, surrender: true }, table: H17_LS },
    'S17': { rules: { h17: false, surrender: false }, table: S17 },
    'S17-LS': { rules: { h17: false, surrender: true }, table: S17_LS }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BJFixtures = Object.assign(root.BJFixtures || {}, { strategyTables: api });
})(typeof window !== 'undefined' ? window : this);
