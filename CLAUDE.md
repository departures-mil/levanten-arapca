# Levanten Arapça — çalışma notları

- Amaç: Levanten Arapçası (esas: İdlib / kuzey Suriye ağzı, sonra Suriye'nin diğer illeri) öğrenme programı. Türkçe konuşan öğrenci hedeflenir;
  arayüz tr / en / ar. Sözlük, A1–C2 ders yolu, kalıp/atasözü/deyim, diyalog/okuma/hikâye, dilbilgisi, kültür, 14 alıştırma türü, aralıklı tekrar,
  hata defteri, seviye tespiti, seviye sınavı + sertifika, konuşma (yapay zekâ sohbet, gölge okuma, telaffuz kliniği, rol), yazma (klavye, el yazısı,
  mesaj, Arabizi, çevirmen), PDF (ders kitabı, günlük özet, sertifika).
- Yapı: Electron (`main.js`, `preload.js`, `lan.js`, `ses.js`) + düz JS arayüz (`www/`). `cekirdek/` ve `www/cekirdek/` ortak çekirdeğin kopyasıdır
  (değiştirmeyin; ortak-cekirdek'ten kopyalanır). Arayüzden bağımsız mantık: `www/harf.js` (okunuş, sadeleştirme, harf farkı), `www/ogrenme.js`
  (SRS, soru üretici, ders yolu, seviye tespiti, Arabizi) — Node testleri kullanır.
- İÇERİK: `icerik/**/*.txt` insan eliyle yazılır (biçim `tools/derle.js` başında). `node tools/derle.js` → `www/veri/icerik.js` (test güncelliği denetler).
  Her Arapça metin harekeli yazılır; okunuş otomatik üretilir (harf.js; ق = ʔ varsayılan, kapalı hecede َيْ → ē). Bölge farkları sözlükte 7. alanda
  ("şam: …; halep: …"). Emin olunmayan İdlib'e özgü kullanım "doğrulanmadı" notuyla yazılır. Yeni içerik eklemek = yeni sürüm.
- Ses: gerçek kayıt paketi (varsa) → çevrim içi Azure ar-SY (kullanıcının kendi anahtarı) → Piper ar_JO-kareem (çevrimdışı paket) → Windows sesi.
  Her üretilen ses `%APPDATA%\LevantenArapca\ses-onbellek`'e yazılır. Paketler `ses-paketleri-v1` ön sürümündedir (`.github/workflows/ses-paketleri.yml`).
  Konuşma tanıma: kullanıcının OpenAI/Groq/Gemini anahtarı, yoksa çevrimdışı whisper.cpp + large-v3-turbo.
- Veri: `%APPDATA%\LevantenArapca\ilerleme.json` (+ `.bak`) ve localStorage `fc.la.durum`. Kayıt kimlikleri: k: tekrar kartı, h: hata, g: günlük,
  d: ders, s: sınav, o: okundu, n: kendi kelimesi, p: profil. Eşitleme FC.lanMerge (silme/üstüne yazma yok); GitHub (kullanıcının özel deposu) + Wi-Fi.
- Kurallar: masaüstü yalnız kurulumlu (NSIS), taşınabilir yok; her açılış tam ekran; Ayarlar'ın sonunda "Admin ile iletişim"; yapay zekâ/ses
  kullanıcının kendi anahtarıyla; Firebase yok; güncelleme GitHub Releases + yama.
- Test: `npm test`. Yayın: `node tools/surum.js X.Y.Z` + release-notes.json, main'e gönder → CI yayınlar.
