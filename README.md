# Levanten Arapça — اللهجة الشامية

Levanten Arapçası (esas: **İdlib / kuzey Suriye ağzı**) için kapsamlı Windows masaüstü öğrenme programı. Türkçe, İngilizce ve Arapça arayüz. Kurulumlu.

- **Sözlük** — harekeli yazım, Latin harfli okunuş (bilimsel ya da kolay Türkçe), her kelime ve cümle sesli; Türkçe, İngilizce ve Fasih karşılığı,
  bölge farkları (Halep, Şam…), kök ailesi, örnek cümleler; kendi kelimenizi ekleme.
- **Ders yolu A1 → C2** — kelimeler, örnek cümleler, dilbilgisi, diyalog, alıştırma, mini sınav; "Bugün ne öğrendim?" PDF özeti.
- **Kalıplar, atasözleri, deyimler, Türkçe kökenli kelimeler, Arabizi.**
- **Dinle ve oku** — diyaloglar, okuma metinleri, bölüm bölüm hikâye ("Murat İdlib'de"), uzun dinleme dersleri; okunan satır vurgulanır.
- **Dilbilgisi** Türkçe mantığıyla, **kök ağacı**, **kültür notları**, sık yapılan hatalar.
- **Alıştırmalar** — 14 tür, aralıklı tekrar, hata defteri, "Neden?" açıklaması.
- **Sınavlar** — uyarlamalı seviye tespiti, seviye sınavları, PDF sertifika.
- **Konuşma** — yapay zekâ ile İdlib ağzında sesli sohbet (senaryolar), gölge okuma, telaffuz kliniği (ağız çizimi), rol değiştirme.
- **Yazma** — ekran klavyesi, harf biçimleri, el yazısı puanı, WhatsApp tarzı mesaj yazma ve düzeltme, çevirmen.
- **Ses** — çevrim içi Suriye sesi (kendi Azure anahtarınız), çevrimdışı Levanten sesi ve konuşma tanıma paketleri; üretilen sesler internetsiz çalar.
- **Eşitleme** — kendi özel GitHub deponuz ve internetsiz Wi-Fi. **Güncelleme** — uygulama içinden tek tuşla, yalnızca değişen kısımlar.

## Kurulum
[Releases](https://github.com/departures-mil/levanten-arapca/releases/latest) sayfasından `LevantenArapca-Setup-<sürüm>.exe` dosyasını indirip açın.

## Geliştirme
```
npm ci && npm start
node tools/derle.js     # icerik/ → www/veri/icerik.js
npm test
```
