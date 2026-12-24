# Led Dansı
IR kumandalı RGB LED için Android uygulaması (Liquid Glass arayüz).

## APK
`main` dalına her gönderimde GitHub Actions APK'yı derler ve Releases sayfasına `LedDansi.apk` olarak koyar.
Telefonda Releases sayfasından indirip kur; "bilinmeyen kaynak" iznini ver.
Her derleme farklı imzalanır; yeni sürümü kurarken eskisini kaldır.

## İlk açılış
1. Ayarlar → Kumanda türü: tuş sayına göre seç. Kırmızı çalışmazsa 24 tuşlunun diğer seçeneğini dene.
2. Kumanda sekmesinde renkleri dene. Yanlış tuşu Ayarlar → Kumanda testi'nden düzelt.
3. Ayarlar → Parlaklığı şimdi eşitle.

## Mimari
- `assets/www/engine.js`: kumanda kodları, 28 mod, adımları IR kod listesine derleme
- `assets/www/analyze.js`: MP3 vuruş haritası ve zaman çizelgesi
- `IrSender.java`: ConsumerIrManager, NEC 38 kHz, komutlar arası bekleme
- `LedService.java`: ekran kapalıyken döngü / canlı ses (ön plan servisi)
- `AudioReactor.java`: Visualizer veya mikrofon → ışık
- `Scheduler.java` + alıcılar: zamanlayıcı, günlük kapatma, alarm
- Testler: `node test/test.js`, `python3 test/ui.py`

## Donanım ve Android sınırları
- Bir IR komutu yaklaşık 70 ms sürer; varsayılan aralık 110 ms, yani saniyede en çok ~9 komut.
- Kumandada "parlaklık %50" komutu yoktur, yalnız artır/azalt vardır. Uygulama kademe sayar; komut kaçarsa "eşitle".
- Parlaklık tuşları bazı kontrolcülerde yalnız sabit renkte çalışır.
- "Sıfır gecikme" fiziksel olarak mümkün değil. MP3 modunda komut önceden gönderilir; kalan farkı senkron ayarıyla düzelt (özellikle Bluetooth hoparlörde).
- MP3 modu uygulama açık ve ekran açıkken çalışır.
- Spotify: "Telefonun sesi" Android'in Visualizer'ını kullanır. Her telefonda/sürümde ses vermeyebilir; o zaman mikrofona geçer (kulaklıkla mikrofon duyamaz).
- Alarm ve zamanlayıcı için telefon, IR ucu LED alıcısını görecek şekilde durmalı.
- Xiaomi, Huawei, Oppo vb.: uygulama için pil kısıtlamasını kapat.
- 44 tuşlu kumandada güç tuşu aç/kapa olduğundan kapatma, LED'in açık olduğunu varsayar.
- Yanıp sönen modlar ışığa duyarlı epilepside tehlikelidir.
