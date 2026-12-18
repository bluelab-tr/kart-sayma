# Kart Sayma Antrenörü

Blackjack kart sayma (Hi-Lo) öğrenme ve antrenman aracı. Tek sayfa, HTML + JavaScript, framework ve build adımı yok.

- **Öğren:** 6 sıralı ders (Hi-Lo değerleri, running count, true count, bahis, basic strategy, Illustrious 18'in ilk 5 sapması). Alıştırmayı geçmeden sonraki ders açılmaz.
- **Pratik:** deste geri sayımı, kart flaşı, true count sorusu, basic strategy testi (isteğe bağlı sapmalarla).
- **İstatistik:** ders ilerlemesi, mod başına doğruluk, rekorlar, en çok hata yapılan eller.

İlerleme ve istatistikler tarayıcının `localStorage`'ında tutulur (cihaz ve tarayıcı başına ayrı, senkronize edilmez).

## Çalıştırma

`index.html` dosyasını tarayıcıda açmak yeterli (sunucu gerekmez).

## Testler

```
node --test
```

Node 18+ gerekir, bağımlılık yoktur. Aynı testler `tests.html` açılarak tarayıcıda da çalıştırılabilir.

## Yayınlama (GitHub Pages)

Depo kökündeki dosyalar olduğu gibi yayınlanır; tüm yollar görelidir. `.nojekyll` dosyası GitHub'ın dosyaları işlemeden sunmasını sağlar.

1. GitHub'da yeni bir **public** depo oluştur (ör. `kart-sayma`). Ücretsiz hesapta Pages için depo public olmalı.
2. Dosyaları yükle: depo sayfasında **Add file → Upload files**, proje klasörünün *içindekileri* (index.html, css/, js/, tests/, tests.html, .nojekyll, README.md, PLAN.md) sürükle → **Commit changes**. Git kullanıyorsan `git push` da olur.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch**, Branch: `main`, klasör: `/ (root)` → **Save**.
4. 1–2 dakika sonra adres aynı sayfada görünür: `https://<kullanıcı-adı>.github.io/<depo-adı>/`.
5. Telefonda bu adresi aç; tarayıcı menüsünden **Ana ekrana ekle** ile uygulama gibi açılır.

Güncelleme: değişen dosyaları aynı şekilde yükle; Pages birkaç dakika içinde yeniden yayınlar.

Plan, kurallar ve kararlar: [PLAN.md](PLAN.md)
