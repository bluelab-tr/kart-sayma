# Blackjack Kart Sayma – Öğrenme ve Antrenman Aracı: PLAN

Tarayıcıda çalışan, tek sayfalık bir öğrenme/antrenman aracı. Oyun değil.
HTML + saf JavaScript, framework yok, build adımı yok. Arayüz Türkçe.

---

## 1. Teknik kararlar

| Konu | Karar | Gerekçe |
|---|---|---|
| Çalıştırma | `index.html` dosyasına çift tıklayınca açılır (`file://`) | Sunucu gerekmesin |
| Modüller | ES module **değil**; klasik `<script>` dosyaları, tek bir global ad alanı `BJ` altında | `file://` üzerinden ES module'ler CORS yüzünden yüklenmez |
| Node uyumu | Saf mantık dosyalarının sonunda `if (typeof module !== 'undefined') module.exports = …` | Aynı dosyalar Node'da test edilebilsin |
| Testler | Node'un yerleşik test koşucusu: `node --test tests/` (bağımlılık yok, `npm install` yok) | Framework yok kuralına uygun |
| Tarayıcı testleri | Ek olarak `tests.html`: aynı testleri tarayıcıda çalıştırıp sonucu listeler | Node kurulu değilse de doğrulanabilsin |
| Kalıcılık | `localStorage`, tek anahtar `bjc.v1`, sürüm alanı ile | İleride şema değişirse taşıma yapılabilsin |
| Rastgelelik | Karıştırma Fisher–Yates; RNG dışarıdan verilebilir (testlerde tohumlu RNG) | Testler deterministik olsun |
| Kart görseli | CSS ile çizilen kartlar (Unicode ♠♥♦♣), resim dosyası yok | Tek sayfa, bağımlılık yok |

### Dosya yapısı

```
index.html            – iskelet, sekmeler (Öğren / Pratik / İstatistik)
css/style.css
js/cards.js           – kart, deste, ayakkabı (shoe), karıştırma          [saf mantık]
js/count.js           – Hi-Lo değerleri, running/true count, bahis         [saf mantık]
js/strategy.js        – basic strategy tabloları + karar fonksiyonu        [saf mantık]
js/deviations.js      – Illustrious 18'in ilk 5'i                          [saf mantık]
js/storage.js         – localStorage okuma/yazma, varsayılanlar, sürüm
js/ui/cardview.js     – kart çizimi, atılan kart yığını (discard tray) görseli
js/ui/learn.js        – ders motoru + 6 ders
js/ui/practice.js     – 4 pratik modu + ayarlar
js/ui/stats.js        – istatistik ekranı
js/app.js             – sekme yönetimi, başlatma
tests/*.test.js       – Node testleri
tests.html            – tarayıcıda test koşucusu
```

"Saf mantık" dosyaları DOM'a dokunmaz; testlerin hedefi bunlar.

---

## 2. Sayım ve strateji kuralları (tek doğruluk kaynağı)

### Hi-Lo
- 2–6 → **+1**, 7–9 → **0**, 10/J/Q/K/A → **−1**
- Tam bir (veya N) desteyi saymak → **0**

### True count
- `kalanDeste = (toplamKart − atılanKart) / 52`
- `trueCount = runningCount / kalanDeste`
- **Yuvarlama (KARAR):** her yerde **aşağı yuvarlama (floor)** — ör. +2.8 → +2, −0.5 → −1, −1.5 → −2.
  Sorularda cevap tam sayı olarak istenir. Kayan nokta hatası olmasın diye hesap
  `floor(rc × 52 / kalanKart)` şeklinde tam sayılarla yapılır.
- **Kalan deste tahmini:** Arayüzde atılan kart yığını görsel olarak gösterilir; kullanıcı
  yarım deste hassasiyetinde tahmin eder. Sorularda "kalan deste" yarım desteye yuvarlanmış
  değerle verilir/hesaplanır (gerçek kasadaki pratiğe uygun).

### Bahis
- `bahis = max(1, trueCount − 1)` birim (trueCount floor'lanmış haliyle)

### Kural ayarları (KARAR)
- **H17 / S17:** ayar, varsayılan **H17**
- **Late surrender:** ayar, varsayılan **KAPALI**
- DAS her zaman açık. Deste sayısı ayarı (1/2/6/8) sayım pratiği içindir; strateji tablosu
  her zaman 6 deste tablosudur (1–2 deste farkları kapsam dışı, arayüzde not olarak belirtilir).
- Dersler ve pratik, o anki kural ayarlarını kullanır; tablo başlığında etkin kurallar yazar.

### Basic strategy – 6 deste, DAS (temel tablo: H17, surrender yok)
Kısaltmalar: H = kart çek, S = dur, D = double (olmazsa çek), Ds = double (olmazsa dur), P = böl,
Rh = teslim (olmazsa çek), Rs = teslim (olmazsa dur), Rp = teslim (olmazsa böl).
"Olmazsa": 3+ kartlı elde double/teslim yok; bölünmüş elde teslim yok.

**Sert eller**
| El | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| 17+ | S | S | S | S | S | S | S | S | S | S |
| 13–16 | S | S | S | S | S | H | H | H | H | H |
| 12 | H | H | S | S | S | H | H | H | H | H |
| 11 | D | D | D | D | D | D | D | D | D | D |
| 10 | D | D | D | D | D | D | D | D | H | H |
| 9 | H | D | D | D | D | H | H | H | H | H |
| 5–8 | H | H | H | H | H | H | H | H | H | H |

**Yumuşak eller**
| El | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| A,9 | S | S | S | S | S | S | S | S | S | S |
| A,8 | S | S | S | S | Ds | S | S | S | S | S |
| A,7 | Ds | Ds | Ds | Ds | Ds | S | S | H | H | H |
| A,6 | H | D | D | D | D | H | H | H | H | H |
| A,4–A,5 | H | H | D | D | D | H | H | H | H | H |
| A,2–A,3 | H | H | H | D | D | H | H | H | H | H |

**Çiftler (DAS)**
| El | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| A,A | P | P | P | P | P | P | P | P | P | P |
| 10,10 | S | S | S | S | S | S | S | S | S | S |
| 9,9 | P | P | P | P | P | S | P | P | S | S |
| 8,8 | P | P | P | P | P | P | P | P | P | P |
| 7,7 | P | P | P | P | P | P | H | H | H | H |
| 6,6 | P | P | P | P | P | H | H | H | H | H |
| 5,5 | (10 gibi oyna) |
| 4,4 | H | H | H | P | P | H | H | H | H | H |
| 2,2 / 3,3 | P | P | P | P | P | P | H | H | H | H |

### S17 farkları (H17 tablosuna göre değişen hücreler)
| El | Krupiye | H17 | S17 |
|---|---|---|---|
| 11 | A | D | H |
| A,8 | 6 | Ds | S |
| A,7 | 2 | Ds | S |

### Late surrender açıkken değişen hücreler
| El | Krupiye | H17 + LS | S17 + LS |
|---|---|---|---|
| Sert 15 | 10 | Rh | Rh |
| Sert 15 | A | Rh | H (değişmez) |
| Sert 16 (8,8 hariç) | 9, 10, A | Rh | Rh |
| Sert 17 | A | Rs | S (değişmez) |
| 8,8 | A | Rp | P (değişmez) |

Testler dört kombinasyonun (H17/S17 × LS kapalı/açık) her biri için tam tabloyu (350 hücre: 17 sert × 10, 8 yumuşak × 10, 10 çift × 10) kontrol eder. Beklenen değerler `tests/fixtures/strategy-tables.js` içinde, motorun fark listesinden bağımsız olarak dört tablo halinde tam yazılıdır.

**Tablo verisinin kaynağı:** Yaygın yayımlanan 4–8 deste DAS basic strategy tabloları (ör. Wizard of Odds "4 to 8 decks"). Veri bir sayfadan kopyalanmadı, bilinen standart tablodan yazıldı. Kullanıcı tabloyu ayrı bir Claude sohbetinde standart 4–8 deste H17 DAS tablosuyla hücre hücre karşılaştırdı ve doğru buldu (3. aşama sonu); S17 farkları (11 vs A, A,7 vs 2, A,8 vs 6) ve late surrender hücreleri de kontrol edildi. Wizard of Odds sayfasıyla doğrudan karşılaştırma yapılmadı.

### Illustrious 18 – ilk 5 (Hi-Lo, true count eşikleri)
| # | Durum | Basic strategy | Sapma | Koşul |
|---|---|---|---|---|
| 1 | Sigorta (krupiyede A) | Alma | Al | TC ≥ +3 |
| 2 | 16 vs 10 | Çek | Dur | TC ≥ 0 |
| 3 | 15 vs 10 | Çek | Dur | TC ≥ +4 |
| 4 | 10,10 vs 5 | Dur | Böl | TC ≥ +5 |
| 5 | 10,10 vs 6 | Dur | Böl | TC ≥ +4 |

- H17 ve S17'de bu 5 eşik aynıdır.
- 16 vs 10 için 3+ kartlı 16'da da "dur" geçerli; sorular buna göre üretilir.
- **Late surrender açıkken:** teslim mümkünse (ilk iki kart, bölünmemiş el) tablodaki teslim
  önceliklidir; #2 ve #3 sapmaları yalnızca teslim mümkün olmadığında (3+ kart veya bölünmüş el)
  uygulanır. Sigorta ve 10,10 sapmaları değişmez. (Fab 4 teslim sapmaları kapsam dışı.)
- **8,8 vs 10 (KARAR):** çift olarak ele alınır, bölünebiliyorsa her true count'ta **böl**; 16 vs 10 sapması
  8,8'e uygulanmaz. Yalnızca bölünemediğinde (ör. tekrar bölme sınırı) sert 16 sayılır ve sapma uygulanır.
- 10/J/Q/K'nin her ikilisi 10,10 çifti sayılır (#4, #5 bunlarda da geçerli).
- Eşik, aşağı yuvarlanmış TC ile karşılaştırılır (ör. ham +0,4 → 0 → 16 vs 10'da dur; ham −0,2 → −1 → çek).

### Ders 6 ve Pratik'te sapma soruları
- Krupiye A gösterdiğinde önce sigorta sorulur (Evet/Hayır, klavye E/H), sonra elin hamlesi.
  Sigorta yanlışsa soru yanlış sayılır.
- Ders 6 senaryoları bir "torba"dan çekilir: sigorta ×2, her sapma ×2, 8,8 vs 10 ×1 (11 soru),
  torba bitince yeniden karıştırılır → 15 soruluk turda hepsi en az bir kez gelir.
  TC, eşiğin −3…+3 civarından gelir (en sık eşiğin hemen altı ve tam eşik).
- Late surrender açıkken 15/16 vs 10 elleri 3 kartlı ya da "bölünmüş el (teslim yok)" olarak gelir.
- Pratik → Basic strategy testi → "Sapmalar: Dahil et": her soruda TC gösterilir (−3…+6), soruların
  ~%35'i sapma senaryosudur, krupiye A'da sigorta sorulur.

---

## 3. Bölüm 1 – ÖĞREN (tutorial)

Her ders: **kısa anlatım** (1 ekran) → **alıştırma** → geçme koşulu sağlanınca sonraki ders açılır.
Kilitli dersler listede kilit ikonuyla görünür, tıklanamaz. Geçilmiş ders tekrar açılabilir.

| Ders | Anlatım | Alıştırma | Geçme koşulu |
|---|---|---|---|
| 1. Hi-Lo değerleri | Üç grup, neden yüksek kartların oyuncu lehine olduğu | Tek kart gösterilir, +1 / 0 / −1 butonlarından biri seçilir (klavye: 1 / 2 / 3) | Arka arkaya 20 doğru; **her kart en fazla 2 sn** (süre aşımı = yanlış, seri sıfırlanır) |
| 2. Running count | Kartları tek tek toplama; **çift çift sayma ipucu** (ör. K+5 = 0 → birbirini götürür); tam deste = 0 | a) Kart çiftleri: çiftin net değeri (−2..+2). b) **20 kartlık seri** (kullanıcı kendi hızında ilerler), sonda running count | a) 15/15 doğru, b) 5 seriden 4'ü doğru **ve her seri en fazla 15 sn** (süre aşan seri başarısız sayılır) |
| 3. True count | Running ÷ kalan deste; atılan kart yığınına bakarak kalan desteyi tahmin etme; floor kuralı | a) Yığın görseli → "kaç deste kaldı?" (±0.5 tolerans). b) Running + kalan deste → true count | a) 8/10, b) 8/10 |
| 4. Bahis | bahis = TC − 1 birim, minimum 1 | True count verilir (ve sonra running + kalan deste verilir) → kaç birim? | Arka arkaya 10 doğru |
| 5. Basic strategy | Kurallar (6D, DAS, etkin H17/S17 ve LS ayarı), tablo okuma; 3 alt bölüm: sert / yumuşak / çiftler | Her alt bölüm için el + krupiye kartı → H / S / D / P (LS açıkken + R) | Her alt bölümde 20 sorudan en az 18 doğru |
| 6. Illustrious 18 (ilk 5) | Sapma nedir, 5 sapma ve eşikleri | El + krupiye kartı + true count → doğru hamle (sapmalar ve eşik altı durumlar karışık) | 15 sorudan en az 14 doğru |

- Bir dersin bölümleri sırayla açılır (ör. Ders 2b, 2a geçilmeden başlatılamaz).
- "En az 8/10" türü koşullar tur olarak işler: tur kurtarılamaz hale gelince (ör. 3. yanlış) yeni tur başlar.
- Ders 1'de 2 sn içinde cevap verilmezse yanlış sayılır ve seri sıfırlanır.
- Ders 2b'de 15 sn, ilk kartın gösterilmesinden son karttan sonraki basışa kadar ölçülür; cevabı yazma süresi dahil değildir.
- Kayıtta yalnızca geçilen bölümler tutulur; dersin "geçildi" durumu bölümlerden hesaplanır (localStorage'a elle yazılan "passed" bayrağı kabul edilmez).
- Hatalı cevapta doğru cevap ve kısa açıklama gösterilir (ör. "K = −1, 5 = +1 → çift 0").
- Basic strategy derslerinde yanlış cevap sonrası ilgili tablo satırı vurgulanır.

---

## 4. Bölüm 2 – PRATİK

### Ortak ayarlar (localStorage'da saklanır)
- **Deste sayısı:** 1 / 2 / 6 / 8
- **Penetrasyon:** %66 / %75 / %83 (ayakkabının bu kadarı dağıtılınca kesme kartı → yeni ayakkabı)
- **Hız:** kart başı gösterim süresi, ör. Yavaş 1.5 sn / Orta 1.0 sn / Hızlı 0.6 sn / Çok hızlı 0.35 sn
- **Krupiye kuralı:** H17 (varsayılan) / S17
- **Late surrender:** Kapalı (varsayılan) / Açık

### Modlar
1. **Deste geri sayımı** – Bu modda varsayılan 1 deste (ayardan değiştirilebilir) karıştırılır.
   Kullanıcı kendi hızında "sonraki" (boşluk tuşu) ile ilerler ya da otomatik hızda akar.
   Opsiyonel zor mod: 1 kart gizlice ayrılır; sondaki sayım 0 yerine +1 / 0 / −1 olur ve kullanıcı
   gizli kartın grubunu (düşük / nötr / yüksek) söyler.
   Sonuç: süre + kullanıcının girdiği son sayı. Doğru cevap 0. En iyi süre kaydedilir.
2. **Kart flaşı** – Kartlar seçilen hızda akar; rastgele anlarda (5–20 kartta bir) durur ve
   "Running count kaç?" sorulur. Ayakkabı penetrasyona gelince yeni ayakkabı.
   Doğruluk ve tepki süresi tutulur.
3. **True count sorusu** – Running count ve atılan kart yığını görseli gösterilir;
   kullanıcı true count'u girer. (Opsiyonel: ardından bahis birimi de sorulur.)
4. **Basic strategy testi** – Rastgele el + krupiye kartı; H / S / D / P (LS açıkken + R; sigorta sorusunda Evet/Hayır).
   Filtre: sert / yumuşak / çift / hepsi. Opsiyonel: "sapmaları dahil et" (TC gösterilir, I18-5 uygulanır).
   Yanlışlar "zayıf eller" listesine eklenir, sonraki sorularda daha sık gelir.

---

## 5. İstatistik ve ilerleme (localStorage)

```js
{
  version: 1,
  settings: { decks: 6, penetration: 0.75, speed: "orta", h17: true, surrender: false,
              countdownDecks: 1, countdownAuto: false, countdownHidden: false,
              flashGroup: 1 /* 1|2 kart */, tcMode: "estimate" /* |"show" */, tcAskBet: false },
  lessons:  { "1": { passed: true, best: 20 }, "2": {...}, ... },
  stats: {
    // best: deste sayısına göre en iyi süre; zor mod ayrı ("1", "1z", "2" …).
    // Rekor yalnızca doğru ve elle ilerlenen denemelerden sayılır (otomatikte süreyi hız belirler).
    deckCountdown: { runs, correct, best: { "1": ms, "1z": ms }, history: [{date, decks, timeMs, ok, hidden, auto}] /* son 50 */ },
    cardFlash:     { asked, correct, totalResponseMs },   // ortalama = total / asked
    trueCount:     { asked, correct, deckAsked, deckCorrect, betAsked, betCorrect },
    strategy:      { asked, correct, byHand: { "H16v10": {asked, correct}, ... } }
  }
}
```
- İstatistik sekmesi: mod başına doğruluk %, deste geri sayımı en iyi/son süreler, en çok hata yapılan 10 el.
- "İlerlemeyi sıfırla" butonu (onaylı).
- localStorage bozuk/eksikse varsayılanlarla başlanır, uygulama çökmez.

---

## 6. Testler

`node --test` ile çalışır; `tests.html` aynı test dosyalarını tarayıcıda koşturur.
Test dosyaları küçük bir ortak arayüz (`tests/_harness.js`) üzerinden yazılır: Node'da `node:test` +
`node:assert`'e, tarayıcıda `tests.html` içindeki mini koşucuya bağlanır.

**cards / count**
- Her kartın Hi-Lo değeri (13 rank × 4 renk)
- 1, 2, 6, 8 destenin running count toplamı = 0 (karıştırma sonrası da)
- Ayakkabı kart sayısı = 52 × deste; her kart doğru adette
- Penetrasyon: %75'te kesme kartı doğru noktada
- True count: örnek tablo (RC +6, 3 deste kalan → +2; RC +5, 2 deste → +2; RC −3, 2 deste → −2 [floor]; RC 0 → 0)
- Bahis: TC ≤ 1 → 1, TC 2 → 1, TC 3 → 2, TC 6 → 5
- Tohumlu RNG ile karıştırma deterministik

**strategy / deviations**
- Tablonun tamamı: her (el, krupiye) hücresi beklenen değerle karşılaştırılır (yukarıdaki tabloların birebir kopyası, ayrı bir fixture'dan)
- Kenar durumlar: 5,5 → 10 gibi; A,A; 3+ kartlı yumuşak el (A,2,3 = yumuşak 16); 3+ kartlı elde D → H, Ds → S'ye düşme
- 4 kural kombinasyonunun (H17/S17 × LS kapalı/açık) her biri için tam tablo
- H17/S17 farkları: 11 vs A, A,8 vs 6, A,7 vs 2
- LS: Rh/Rs/Rp hücreleri; 3+ kartlı veya bölünmüş elde teslimin yedeğe düşmesi
- Sapmalar: eşiğin hemen altı/üstü (16v10 @ TC −1 → H, @ 0 → S; 10,10v5 @ +4 → S, @ +5 → P; sigorta @ +2 hayır, @ +3 evet)
- LS açıkken: 2 kartlı 16v10 her TC'de teslim; 3 kartlı 16v10 @ 0 → dur

---

## 7. Aşamalar (her biri sonunda çalışır bir şey)

| Aşama | İçerik | Sonunda çalışan |
|---|---|---|
| **0. İskelet + motor** | Dosya yapısı, `cards.js`, `count.js`, tohumlu RNG, Node testleri, `tests.html` | `node --test` yeşil; `index.html` sekmeleri açılır (boş) |
| **1. İlk pratik modu** | `storage.js`, ayarlar paneli, kart görseli, **Deste geri sayımı** | Deste sayılabiliyor, süre ve sonuç kaydediliyor, sayfa yenilense de kalıyor |
| **2. Sayım pratikleri** | **Kart flaşı**, atılan kart yığını görseli, **True count sorusu**, penetrasyon | 3 sayım pratik modu çalışır, ayarlar etkili |
| **3. Strateji motoru** | `strategy.js` + tam tablo testleri, **Basic strategy testi** | 4 pratik modu tamam; strateji testleri yeşil |
| **4. Öğren: Ders 1–4** | Ders motoru (anlatım → alıştırma → kilit açma), ders 1–4 | Sıralı dersler, kilit mekanizması, ilerleme kalıcı |
| **5. Öğren: Ders 5–6** | Ders 5 (3 alt bölüm, tablo vurgusu), `deviations.js` + testleri, Ders 6, pratikte "sapmaları dahil et" | Tüm öğretim içeriği tamam |
| **6. İstatistik + cila** | İstatistik ekranı, zayıf eller, sıfırlama, klavye kısayolları (boşluk, H/S/D/P), mobil düzen | Bitmiş ürün |
| **7. (sonra) Tam masa modu** | Birden fazla oyuncu; sayım + bahis + strateji birlikte; el sonunda hata raporu | — *henüz kodlanmadı, yalnızca not* |

**Aşama 7 (sonra): tam masa modu** — birden fazla oyuncu, sayım + bahis + strateji birlikte, el sonunda hata raporu.
Şimdilik kapsam dışı; 1–6 tamamlandıktan sonra ayrıca planlanacak.

### Aşama 6 notları
- İstatistik sekmesi: ders ilerlemesi (geçilme tarihleriyle), deste geri sayımı (deneme, doğruluk, deste başına en iyi
  süreler normal/zor, son 10 deneme), kart flaşı ve true count doğrulukları, basic strategy doğruluğu ve en çok hata
  yapılan 10 el (hata oranına göre).
- Sıfırlama iki seçenekli ve onaylı: "İstatistikleri sıfırla" (dersler ve ayarlar korunur) / "Tüm ilerlemeyi sıfırla"
  (istatistik + dersler; ayarlar korunur). Sıfırlamadan sonra diğer sekmeler yeniden çizilir.
- Klavye kısayolları sayfa altında listelenir; sekmeler ← / → ile gezilebilir.
- Mobil: dokunmatik cihazda tuş ipuçları gizlenir, butonlar en az 44 px, hızlı dokunuşta yakınlaştırma kapalı.
- Yayınlama: GitHub Pages (README.md'de adım adım). `.nojekyll` eklendi; tüm yollar göreli.

---

## 8. Alınan kararlar

1. **True count:** her zaman aşağı yuvarlama (floor).
2. **Late surrender:** ayar, varsayılan kapalı; açıkken tablo ve sapmalar buna göre değişir.
3. **H17 / S17:** ayar, varsayılan H17; tablo ve testler iki kural için de doğru.
4. **Dosya yapısı:** tek HTML sayfası + ayrı JS/CSS dosyaları.
5. **Testler:** `node --test`; tarayıcıdaki `tests.html` de kalır.
6. **Geçme koşulları:** tablodaki gibi; ek olarak Ders 1'de kart başı ≤ 2 sn, Ders 2'de 20 kartlık seri ≤ 15 sn.
7. **Çalışma şekli:** her aşama sonunda testler çalıştırılır, sonuç gösterilir, onayla sonraki aşamaya geçilir.
