/*
 * lesson-content.js – Derslerin anlatım metinleri (Türkçe). Her fonksiyon DOM düğümleri döndürür.
 */
(function (root) {
  'use strict';
  var BJ = root.BJ;
  var h = BJ.dom.h;
  var fmtSigned = BJ.dom.fmtSigned;

  function card(rank, suit, size) {
    return BJ.cardview.render({ rank: rank, suit: suit || '♠' }, { size: size || 'sm' });
  }

  var SUITS = ['♠', '♥', '♦', '♣'];
  function cards(ranks) {
    return h('span', { className: 'card-inline' }, ranks.map(function (r, i) { return card(r, SUITS[i % 4]); }));
  }

  function tip(text) { return h('p', { className: 'tip' }, text); }
  function formula(text) { return h('p', { className: 'formula' }, text); }

  /** Kart dizisi + altında değerler ve running count satırı. */
  function countExample(ranks) {
    var rc = 0;
    return h('table', { className: 'count-example' },
      h('tr', null, h('th', null, 'Kart'), ranks.map(function (r, i) { return h('td', null, card(r, SUITS[i % 4])); })),
      h('tr', null, h('th', null, 'Değer'), ranks.map(function (r) { return h('td', null, fmtSigned(BJ.count.hiLoValue(r))); })),
      h('tr', null, h('th', null, 'Running count'), ranks.map(function (r) { rc += BJ.count.hiLoValue(r); return h('td', { className: 'rc' }, fmtSigned(rc)); })));
  }

  var CONTENT = {
    '1': function () {
      return [
        h('p', null, 'Kart saymanın amacı, ayakkabıda kalan kartların oyuncunun lehine mi aleyhine mi olduğunu takip etmektir.'),
        h('p', null,
          h('strong', null, 'Yüksek kartlar (10’lar ve aslar) oyuncunun işine yarar: '),
          'blackjack daha sık gelir (3:2 öder), double’lar daha sık kazanır ve krupiye 12–16 ile kart çekmek zorunda olduğu için daha sık batar. ',
          h('strong', null, 'Düşük kartlar (2–6) ise krupiyenin işine yarar.')),
        h('p', null, 'Hi-Lo sisteminde gördüğün her karta bir değer verirsin:'),
        h('table', { className: 'hilo-table' },
          h('tr', null, h('th', { className: 'v plus' }, '+1'), h('td', null, cards(['2', '3', '4', '5', '6'])),
            h('td', { className: 'hint' }, 'Düşük kart çıktı → kalan ayakkabı oyuncu için iyileşti')),
          h('tr', null, h('th', { className: 'v zero' }, '0'), h('td', null, cards(['7', '8', '9'])),
            h('td', { className: 'hint' }, 'Nötr kartlar sayılmaz')),
          h('tr', null, h('th', { className: 'v minus' }, '\u22121'), h('td', null, cards(['10', 'J', 'Q', 'K', 'A'])),
            h('td', { className: 'hint' }, 'Yüksek kart çıktı → kalan ayakkabı kötüleşti'))),
        h('p', null, 'Bir destede 20 düşük (+1), 12 nötr (0) ve 20 yüksek (−1) kart vardır; toplamları 0’dır. Bu yüzden Hi-Lo “dengeli” bir sistemdir: tam bir desteyi sayınca sonuç hep 0 çıkar.'),
        tip('Değerleri düşünmeden, refleks gibi söyleyebilmelisin. Alıştırmada her kart için en fazla 2 saniyen var. Klavyede 1 = +1, 2 = 0, 3 = −1.')
      ];
    },

    '2': function () {
      return [
        h('p', null, h('strong', null, 'Running count'), ', o ana kadar görülen bütün kartların Hi-Lo değerlerinin toplamıdır. Yeni karıştırılmış ayakkabıda 0’dan başlar ve kartlar açıldıkça güncellenir.'),
        countExample(['5', 'K', '9', '2', '3', 'A']),
        h('h4', null, 'Çift çift sayma ipucu'),
        h('p', null, 'Kartlara tek tek değil ikişer bak. Bir düşük ve bir yüksek kart birbirini götürür (net 0): ikisini birden atla. İki düşük kart +2, iki yüksek kart −2 eder. Nötr kartları (7, 8, 9) hiç sayma.'),
        h('div', { className: 'pair-examples' }, [
          [['K', '5'], 0], [['4', '6'], 2], [['Q', 'A'], -2], [['8', '3'], 1], [['10', '9'], -1]
        ].map(function (ex) {
          return h('div', { className: 'pair-ex' }, cards(ex[0]), h('span', null, '= ' + fmtSigned(ex[1])));
        })),
        h('h4', null, 'Kontrol'),
        h('p', null, 'Tam bir desteyi (ya da tam bir ayakkabıyı) sayarsan sonuç 0 olmalıdır. Pratik → Deste geri sayımı tam olarak bunu çalıştırır.'),
        tip('Alıştırma iki bölüm: önce kart çiftlerinin net değeri (arka arkaya 15 doğru), sonra 20 kartlık seriyi en fazla 15 saniyede sayman (kart başına 0,75 sn; 5 seriden en az 4’ü).')
      ];
    },

    '3': function () {
      return [
        h('p', null, 'Running count tek başına yanıltıcıdır. +6, tek destenin son yarısında çok güçlü bir sayımdır; 6 destelik ayakkabının başında ise neredeyse hiçbir şey ifade etmez. Bu yüzden running count’u kalan deste sayısına bölersin:'),
        formula('True count = Running count ÷ kalan deste'),
        h('h4', null, 'Kalan desteyi bulmak'),
        h('p', null, 'Kalan kartları tek tek saymazsın. Masadaki atılan kart yığınına (discard tray) bakıp kaç deste atıldığını tahmin edersin: ',
          h('strong', null, 'kalan = toplam deste − atılan deste'), '. Yarım deste hassasiyeti yeterlidir.'),
        h('div', { className: 'tray-example' },
          BJ.trayView.render({ decks: 6, dealt: 208, height: 200 }),
          h('p', null, '6 destelik ayakkabı, yığında 4 deste var.', h('br'), 'Kalan: 6 − 4 = ', h('strong', null, '2 deste'), '.')),
        h('h4', null, 'Yuvarlama'),
        h('p', null, 'Bu uygulamada true count ', h('strong', null, 'her zaman aşağı yuvarlanır'), ' (floor). Negatif sayılarda “aşağı” daha negatif demektir:'),
        h('ul', null,
          h('li', null, '+2,8 → +2'),
          h('li', null, '+0,5 → 0'),
          h('li', null, '−0,5 → −1'),
          h('li', null, '−1,5 → −2')),
        h('h4', null, 'Örnek'),
        h('p', null, 'Running count +9, 6 destelik ayakkabıda 3,5 deste atılmış → kalan 2,5 deste → 9 ÷ 2,5 = 3,6 → ', h('strong', null, 'TC +3'), '.'),
        tip('Alıştırma iki bölüm: önce yığından kalan desteyi tahmin et (±0,5 deste tolerans), sonra running count ve kalan desteden true count’u hesapla. Her bölümde 10 sorudan en az 8 doğru.')
      ];
    },

    '4': function () {
      return [
        h('p', null, 'True count oyuncunun avantajını gösterir. Kabaca her +1 true count, oyuncunun beklentisini yaklaşık %0,5 artırır. Kasa avantajı da %0,5 civarında olduğundan TC +1 civarında oyun yaklaşık başa baştır; TC +2’den itibaren avantaj oyuncuya geçer.'),
        h('p', null, 'Bu yüzden bahsi true count ile büyütürsün:'),
        formula('Bahis = TC − 1 birim (en az 1 birim)'),
        h('table', { className: 'bet-table' },
          h('tr', null, h('th', null, 'True count'), ['≤ +1', '+2', '+3', '+4', '+5', '+6'].map(function (t) { return h('td', null, t); })),
          h('tr', null, h('th', null, 'Bahis (birim)'), ['1', '1', '2', '3', '4', '5'].map(function (t) { return h('td', null, t); }))),
        h('p', null, 'Sıra hep aynı: önce true count’u bul ve aşağı yuvarla, sonra 1 çıkar. Sonuç 1’den küçükse 1 birim oyna.'),
        h('p', { className: 'hint' }, 'Not: Gerçek oyunda bahis aralığı masa limitleri ve bankroll ile sınırlanır; burada formülün kendisini çalışıyoruz.'),
        tip('Alıştırma: bazı sorularda true count hazır verilir, bazılarında running count ve kalan deste verilir (önce TC’yi kendin bulursun). Arka arkaya 10 doğru.')
      ];
    },

    '5': function (ctx) {
      var rules = ctx.rules;
      return [
        h('p', null, 'Kart saymanın getirdiği avantaj küçüktür; ancak eller ', h('strong', null, 'basic strategy'),
          ' ile hatasız oynanırsa işe yarar. Basic strategy, her el ve krupiyenin açık kartı için matematiksel olarak en iyi hamledir.'),
        h('p', null, 'Bu dersteki kurallar (Ayarlar’dan değiştirilebilir): ', h('strong', null, BJ.strategyTable.rulesText(rules)), '.'),
        h('h4', null, 'Tablo nasıl okunur'),
        h('ol', null,
          h('li', null, h('strong', null, 'Çift mi? '), 'İki kartın puanı aynıysa önce Çiftler tablosuna bak: P yazıyorsa böl. Bölmüyorsan eli toplamına göre oynarsın (ör. 5,5 = sert 10).'),
          h('li', null, h('strong', null, 'Yumuşak mı? '), 'Elinde 11 sayılabilen bir as varsa (ör. A,6 = yumuşak 17) Yumuşak eller tablosu.'),
          h('li', null, h('strong', null, 'Değilse sert el: '), 'Sert eller tablosu.'),
          h('li', null, 'Satır = senin elin, sütun = krupiyenin açık kartı (10, J, Q, K hepsi “10” sütunu).')),
        h('p', null, 'Kodlar: H = çek, S = dur, D = double (olmazsa çek), Ds = double (olmazsa dur), P = böl',
          rules.surrender ? ', Rh/Rs/Rp = teslim (olmazsa çek / dur / böl)' : '',
          '. “Olmazsa”: üç veya daha fazla kartlı elde double ve teslim yoktur.'),
        h('details', { className: 'lesson-chart' },
          h('summary', null, 'Tam tabloyu göster'),
          BJ.strategyTable.render(rules)),
        h('h4', null, 'Akılda tutma ipuçları'),
        h('ul', null,
          h('li', null, 'Krupiye 2–6 gösteriyorsa “zayıf”tır (batma ihtimali yüksek): sert 12–16 ile dur (12’de yalnızca 4–6’ya karşı).'),
          h('li', null, 'Krupiye 7–A gösteriyorsa sert 12–16 ile çek.'),
          h('li', null, 'A,A ve 8,8 her zaman böl; 10,10 ve 5,5 asla bölme.'),
          h('li', null, 'Yumuşak 18 (A,7): 2–6’ya double (olmazsa dur), 7–8’e dur, 9–A’ya çek.')),
        tip('Alıştırma üç bölüm: sert eller, yumuşak eller, çiftler. Her bölümde 20 sorudan en az 18 doğru. Yanlış cevapta tablonun ilgili satırı vurgulanır. Klavye: H, S, D, P' + (rules.surrender ? ', R.' : '.'))
      ];
    },

    '6': function (ctx) {
      var rules = ctx.rules;
      function row(no, sit, basic, dev, cond) {
        return h('tr', null, h('td', null, no), h('td', null, sit), h('td', null, basic), h('td', null, h('strong', null, dev)), h('td', null, cond));
      }
      return [
        h('p', null, 'Basic strategy, ayakkabının “ortalama” olduğunu varsayar. True count yükseldiğinde kalan kartlar 10’larla doludur ve bazı ellerde en iyi hamle değişir. Bu değişikliklere ',
          h('strong', null, 'sapma'), ' (deviation) denir. Illustrious 18, en değerli 18 sapmanın listesidir; burada ilk 5’ini öğreniyorsun.'),
        h('table', { className: 'dev-table' },
          h('thead', null, h('tr', null, ['#', 'Durum', 'Basic strategy', 'Sapma', 'Koşul'].map(function (t) { return h('th', null, t); }))),
          h('tbody', null,
            row('1', 'Sigorta (krupiye A)', 'Alma', 'Al', 'TC ≥ +3'),
            row('2', 'Sert 16 vs 10', 'Çek', 'Dur', 'TC ≥ 0'),
            row('3', 'Sert 15 vs 10', 'Çek', 'Dur', 'TC ≥ +4'),
            row('4', '10,10 vs 5', 'Dur', 'Böl', 'TC ≥ +5'),
            row('5', '10,10 vs 6', 'Dur', 'Böl', 'TC ≥ +4'))),
        h('p', null, 'Eşikler aşağı yuvarlanmış (floor) true count ile karşılaştırılır: TC +3,9 → +3 olduğu için 15 vs 10’da hâlâ çekersin. H17 ve S17’de bu eşikler aynıdır.'),
        h('h4', null, 'Sigorta'),
        h('p', null, 'Krupiye A gösterdiğinde sunulan sigorta, krupiyenin blackjack yapmasına 2:1 ödeyen yan bahistir. Kalan kartların üçte birinden fazlası 10 değerliyse kârlıdır; Hi-Lo’da bu yaklaşık TC +3’e denk gelir. TC +3’ün altında sigorta kaybettiren bir bahistir. Bu derste krupiye A gösterdiğinde önce sigorta sorulur (klavye: E = evet, H = hayır), sonra elin hamlesi.'),
        h('h4', null, 'Dikkat: 8,8 vs 10'),
        h('p', null, '8,8 de 16 eder ama çift olarak oynanır: 10’a karşı her true count’ta ', h('strong', null, 'böl'),
          '. 16 vs 10 sapması 8,8’e uygulanmaz (yalnızca bölünemediği durumda sert 16 sayılır).'),
        rules.surrender ? [
          h('h4', null, 'Late surrender açıkken'),
          h('p', null, 'İki kartlı, bölünmemiş 15 ve 16 vs 10’da teslim mümkünse önce teslim edersin; sapma uygulanmaz. #2 ve #3 yalnızca teslim mümkün değilken (3+ kartlı el veya bölünmüş el) geçerlidir. Bu yüzden derste bu eller 3 kartlı ya da “bölünmüş el” olarak gelir.')
        ] : null,
        h('p', { className: 'warn' }, h('strong', null, 'Masada dikkat: '),
          '20’yi (10,10) bölmek, sıradan oyuncuların neredeyse hiç yapmadığı bir hamledir. Kumarhane personeli bunu kart saymanın işareti olarak görebilir; gerçek masada bu sapmanın dikkat çekeceğini bil.'),
        tip('Alıştırma: el, krupiyenin açık kartı ve true count gösterilir. Sapma durumları ile eşiğin hemen altı ve üstü karışık gelir. 15 sorudan en az 14 doğru (sigorta yanlışsa soru yanlış sayılır).')
      ];
    }
  };

  BJ.lessonContent = CONTENT;
})(window);
