/* Levanten Arapça — ses: dinletme, kayıt, konuşma tanıma, ses paketleri, sürekli ve uzun dinleme.
   Seslendirme sırası (Ayarlar → Ses): 1) gerçek insan kaydı (paket varsa) 2) çevrim içi Suriye sesi (Azure, kullanıcının kendi anahtarı:
   ar-SY-AmanyNeural kadın / ar-SY-LaithNeural erkek) 3) çevrimdışı Piper (Levanten erkek sesi, paket) 4) Windows'un Arapça sesi.
   Üretilen her ses önbelleğe yazılır: bir kez üretilen ses internetsiz de çalar. "Bütün sesleri hazırla" bütün arşivi önbelleğe alır.
   Konuşma tanıma: önce çevrim içi (kendi anahtarınız: OpenAI / Groq Whisper ya da Gemini), yoksa çevrimdışı Whisper large-v3-turbo (paket). */
(function () {
  'use strict';
  var K = window.AC, ui = FC.ui, el = ui.el, esc = ui.esc, icon = ui.icon, t = K.t, H = K.H;
  var api = K.host && K.host.ses || null;
  var audio = null, simdiki = null, iptalNo = 0, durum = null;

  function cfg() { return K.ayar().ses || {}; }
  function azure() { var a = FC.storage.get('la.azure', null); return a && a.key && a.region ? a : null; }
  function cevrimici() { return navigator.onLine !== false; }
  function motorlar() {
    var c = cfg(), sira = [];
    if (durum && durum.gercek && c.gercek !== false) sira.push('gercek');
    if (azure() && cevrimici() && c.azure !== false) sira.push('azure');
    if (durum && durum.piper) sira.push('piper');
    sira.push('tarayici');
    if (c.oncelik === 'piper') sira.sort(function (a, b) { return (a === 'piper' ? -1 : 0) - (b === 'piper' ? -1 : 0); });
    return sira;
  }
  function anahtar(motor, ar, hiz) { var c = cfg(); return [motor, motor === 'azure' ? (c.ses || 'ar-SY-AmanyNeural') : motor === 'piper' ? 'kareem' : '', hiz, ar].join('|'); }
  function ssml(ar, hiz) {
    var c = cfg(), v = c.ses || 'ar-SY-AmanyNeural';
    var x = String(ar).replace(/[<>&]/g, ' ');
    return "<speak version='1.0' xml:lang='ar-SY'><voice name='" + v + "'><prosody rate='" + (hiz < 1 ? '-30%' : '0%') + "'>" + x + '</prosody></voice></speak>';
  }
  async function azureUret(ar, hiz) {
    var a = azure();
    var r = await fetch('https://' + encodeURIComponent(a.region) + '.tts.speech.microsoft.com/cognitiveservices/v1', {
      method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': a.key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'levanten-arapca' }, body: ssml(ar, hiz)
    });
    if (!r.ok) throw new Error('AZURE_' + r.status);
    if (FC.usage) FC.usage.count('tts.azure');
    return new Uint8Array(await r.arrayBuffer());
  }
  /* bir metnin sesi: {veri:Uint8Array, tur} ya da {tarayici:true} */
  async function sesAl(ar, hiz, yalniz, yerel) {
    var list = yalniz ? [yalniz] : motorlar(), son = null;
    if (yerel) {
      list = list.filter(function (m) { return m !== 'azure'; });
      // Azure ile daha önce üretilen dosyalar da çevrimdışı arşivden çalınabilir.
      if (api) {
        var kayit = await api.onbellekOku(anahtar('azure', ar, hiz)).catch(function () { return null; });
        if (kayit) return { veri: kayit.veri, tur: kayit.tur };
      }
    }
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      try {
        if (m === 'tarayici') return { tarayici: true };
        if (m === 'gercek') { var g = await api.gercek(H.normal(ar)); if (g) return { veri: g.veri, tur: g.tur, gercek: true }; continue; }
        var k = anahtar(m, ar, hiz);
        if (api) { var c = await api.onbellekOku(k); if (c) return { veri: c.veri, tur: c.tur, motor: m }; }
        var v = m === 'azure' ? await azureUret(ar, hiz) : await api.piper({ metin: ar, hiz: hiz });
        var tur = m === 'azure' ? 'mp3' : 'wav';
        if (api) api.onbellekYaz(k, v, tur);
        return { veri: v, tur: tur, motor: m };
      } catch (e) { son = e; }
    }
    if (son) throw son;
    return { tarayici: true };
  }
  function tarayiciKonus(metin, dil, hiz, yerel) {
    return new Promise(function (res) {
      try {
        var s = window.speechSynthesis; if (!s) return res(false);
        var u = new SpeechSynthesisUtterance(metin); u.lang = dil || 'ar-SY'; u.rate = hiz || 1;
        var v = s.getVoices().filter(function (x) { return (!yerel || x.localService) && x.lang && x.lang.toLowerCase().indexOf((dil || 'ar').slice(0, 2)) === 0; });
        var tercih = v.filter(function (x) { return /SY|LB|JO/i.test(x.lang); })[0] || v[0];
        if (tercih) u.voice = tercih; else if (yerel || (dil && dil.indexOf('ar') !== 0)) return res(false);
        u.onend = function () { res(true); }; u.onerror = function () { res(false); };
        s.speak(u);
      } catch (e) { res(false); }
    });
  }
  function durdur() {
    iptalNo++;
    try { if (audio) { audio.pause(); audio.src = ''; } } catch (e) { }
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { }
    if (simdiki) { simdiki.classList.remove('caliyor'); simdiki = null; }
  }
  /* bir metni çal; biter bitmez çözülen söz */
  async function cal(ar, o) {
    o = o || {}; var no = ++iptalNo;
    try { if (audio) audio.pause(); } catch (e) { }
    var hiz = o.hiz || (cfg().yavas ? 0.7 : 1);
    var s;
    try { s = await sesAl(ar, hiz, null, o.yerel); } catch (e) { s = { tarayici: true, hata: e }; }
    if (no !== iptalNo) return false;
    if (s.tarayici) { var ok = await tarayiciKonus(ar, 'ar-SY', hiz, o.yerel); if (!ok && !o.sessiz) sesYokUyar(); return ok; }
    return new Promise(function (res) {
      var url = URL.createObjectURL(new Blob([s.veri], { type: s.tur === 'mp3' ? 'audio/mpeg' : 'audio/wav' }));
      audio = audio || new Audio();
      audio.src = url; audio.playbackRate = s.tur === 'mp3' || s.gercek ? (s.gercek ? hiz : 1) : 1;
      audio.onended = function () { URL.revokeObjectURL(url); res(true); };
      audio.onerror = function () { URL.revokeObjectURL(url); res(false); };
      audio.play().catch(function () { res(false); });
    });
  }
  var uyarildi = false;
  function sesYokUyar() {
    if (uyarildi) return; uyarildi = true;
    ui.toast(t('la.ses.yok'), 'warn', 8000);
  }
  /* 🔊 düğmesi: tık → normal, sağ tık / ikinci tık → yavaş; isteğe bağlı döngü düğmesi */
  function dugme(ar, o) {
    o = o || {};
    var b = el('button.la-ses-btn', { type: 'button', title: t('la.ses.dinle'), 'aria-label': t('la.ses.dinle'), html: icon('hoparlor') });
    var yavas = false;
    b.addEventListener('click', async function (e) {
      e.stopPropagation();
      if (simdiki === b) { durdur(); return; }
      durdur(); simdiki = b; b.classList.add('caliyor');
      await cal(ar, { hiz: yavas ? 0.7 : undefined });
      yavas = !yavas;   // ikinci basış yavaş çalar
      if (simdiki === b) { b.classList.remove('caliyor'); simdiki = null; }
    });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); durdur(); cal(ar, { hiz: 0.7 }); });
    if (!o.dongu) return b;
    var d = el('button.la-ses-btn', { type: 'button', title: t('la.ses.dongu'), html: icon('dongu') });
    var dongu = false;
    d.addEventListener('click', async function (e) {
      e.stopPropagation();
      if (dongu) { dongu = false; d.classList.remove('caliyor'); durdur(); return; }
      dongu = true; d.classList.add('caliyor');
      var no = iptalNo + 1;
      while (dongu) { await cal(ar); if (iptalNo > no) break; await bekle(900); }
      dongu = false; d.classList.remove('caliyor');
    });
    return el('span.la-ses-grup', null, [b, el('button.la-ses-btn.yavas', { type: 'button', title: t('la.ses.yavas'), text: '½', onclick: function (e) { e.stopPropagation(); durdur(); cal(ar, { hiz: 0.7 }); } }), d]);
  }
  function bekle(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  /* sıralı çalma (diyalog, okuma): onIndex(i) çalan satır; bitince -1 */
  async function sirali(list, onIndex, o) {
    o = o || {}; durdur(); var no = iptalNo;
    for (var i = 0; i < list.length; i++) {
      if (iptalNo !== no) return;
      onIndex && onIndex(i);
      await cal(list[i], { sessiz: true }); if (iptalNo !== no) return;
      await bekle(o.ara || 600);
    }
    onIndex && onIndex(-1);
  }
  /* sürekli dinleme: Arapça → Türkçe anlam (bilgisayarın Türkçe sesi varsa) → Arapça yavaş → tekrar için sessizlik */
  async function surekli(list, onIndex) {
    durdur(); var no = iptalNo, dil = K.lang() === 'en' ? 'en-US' : 'tr-TR';
    for (var i = 0; i < list.length; i++) {
      if (iptalNo !== no) return;
      var x = list[i]; onIndex && onIndex(i, x);
      await cal(x.ar, { sessiz: true }); if (iptalNo !== no) return;
      await bekle(500);
      var an = K.lang() === 'en' ? (x.en || x.tr) : x.tr;
      if (an) await tarayiciKonus(an, dil, 1); if (iptalNo !== no) return;
      await bekle(400);
      await cal(x.ar, { hiz: 0.7, sessiz: true }); if (iptalNo !== no) return;
      await bekle(Math.min(4000, 1200 + H.harekesiz(x.ar).length * 60));   // tekrar etme süresi
    }
    onIndex && onIndex(-1);
  }
  function surekliDugme(getList) {
    var b = el('button.btn.small', { type: 'button', html: icon('kulak') + esc(t('la.ses.surekli')) });
    var acik = false;
    b.addEventListener('click', async function () {
      if (acik) { acik = false; durdur(); b.innerHTML = icon('kulak') + esc(t('la.ses.surekli')); return; }
      acik = true; b.innerHTML = icon('dur') + esc(t('la.durdur'));
      await surekli(getList(), function (i, x) { if (i >= 0) b.title = H.harekesiz(x.ar); });
      acik = false; b.innerHTML = icon('kulak') + esc(t('la.ses.surekli'));
    });
    return b;
  }
  /* uzun dinleme dersleri: konu + seviye seç, ekrana bakmadan dinle */
  function uzunDinlemeSayfa(c) {
    var D = K.D;
    c.appendChild(el('p.la-aciklama', { text: t('la.ses.uzunAc') }));
    var kat = el('select', null, [el('option', { value: '', text: t('la.tumKonular') })].concat(Object.keys(D.kat).map(function (k) { return el('option', { value: k, text: (D.kat[k].emoji || '') + ' ' + K.katAd(k) }); })));
    var kaynak = el('select', null, [['sozluk', 'la.s.sozluk'], ['cumle', 'la.s.cumle'], ['kalip', 'la.s.kalip'], ['atasozu', 'la.s.atasozu'], ['deyim', 'la.s.deyim'], ['tekrar', 'la.s.tekrarKart']].map(function (x) { return el('option', { value: x[0], text: t(x[1]) }); }));
    var sev = 'A1', sevSec = K.seviyeSec(sev, function (v) { sev = v; });
    var adet = el('select', null, [10, 20, 40, 80, 150].map(function (n) { return el('option', { value: n, text: t('la.ses.adet', { n: n }) }); }));
    var simdi = el('div.la-simdi-calan');
    var bas = el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.ses.basla')) });
    var dur = el('button.btn.ghost', { type: 'button', html: icon('dur') + esc(t('la.durdur')), onclick: function () { durdur(); simdi.innerHTML = ''; } });
    c.appendChild(el('div.la-arac', null, [kaynak, kat, sevSec, adet, bas, dur]));
    c.appendChild(simdi);
    bas.addEventListener('click', function () {
      var L;
      if (kaynak.value === 'tekrar') L = K.kartlar().map(function (k) { return K.oge(k.ref) || K.kayit(k.ref); }).filter(Boolean);
      else L = (D[kaynak.value] || []).filter(function (x) { return (!kat.value || x.kat === kat.value) && x.sev === sev; });
      if (!L.length) L = (D[kaynak.value] || []).filter(function (x) { return !kat.value || x.kat === kat.value; });
      L = K.O.karistir(L, Math.random).slice(0, +adet.value);
      if (!L.length) { ui.toast(t('la.bulunamadi'), 'warn'); return; }
      K.gunlukEkle({ xp: Math.round(L.length / 2) });
      surekli(L, function (i, x) {
        simdi.innerHTML = '';
        if (i < 0) { simdi.appendChild(el('p', { text: t('la.aferin') })); return; }
        simdi.appendChild(el('div.la-sayac', { text: (i + 1) + ' / ' + L.length }));
        simdi.appendChild(K.arSatir(x.ar, { buyuk: true, ses: false }));
        simdi.appendChild(K.anlamSatir(x));
      });
    });
  }

  /* ---------------- kayıt (mikrofon) ---------------- */
  /* kayitBaslat() → {durdur(): Promise<{wav, url, sure, zarf}>} ; 16 kHz tek kanal WAV */
  async function kayitBaslat() {
    var akis = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    var mr = new MediaRecorder(akis), parca = [], t0 = Date.now();
    mr.ondataavailable = function (e) { if (e.data && e.data.size) parca.push(e.data); };
    mr.start(100);
    return {
      durdur: function () {
        return new Promise(function (res, rej) {
          mr.onstop = async function () {
            akis.getTracks().forEach(function (x) { x.stop(); });
            try {
              var blob = new Blob(parca, { type: mr.mimeType || 'audio/webm' });
              var buf = await blob.arrayBuffer();
              var ctx = new (window.AudioContext || window.webkitAudioContext)();
              var dec = await ctx.decodeAudioData(buf.slice(0)); try { ctx.close(); } catch (e) { }
              var oc = new OfflineAudioContext(1, Math.max(1, Math.ceil(dec.duration * 16000)), 16000);
              var src = oc.createBufferSource(); src.buffer = dec; src.connect(oc.destination); src.start();
              var r = await oc.startRendering(); var data = r.getChannelData(0);
              res({ wav: wavYaz(data, 16000), url: URL.createObjectURL(blob), sure: dec.duration, zarf: zarf(data, 16000) });
            } catch (e) { rej(e); }
          };
          try { mr.stop(); } catch (e) { rej(e); }
        });
      },
      sure: function () { return (Date.now() - t0) / 1000; }
    };
  }
  function wavYaz(f32, sr) {
    var n = f32.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    function s(o, x) { for (var i = 0; i < x.length; i++) v.setUint8(o + i, x.charCodeAt(i)); }
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) { var x = Math.max(-1, Math.min(1, f32[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7FFF, true); }
    return new Uint8Array(b);
  }
  /* enerji zarfı (50 ms pencereler, 0-1): ritim ve sessizlik karşılaştırması için */
  function zarf(f32, sr) {
    var w = Math.round(sr * 0.05), out = [], mx = 0;
    for (var i = 0; i < f32.length; i += w) { var s = 0; for (var j = i; j < Math.min(f32.length, i + w); j++) s += f32[j] * f32[j]; var r = Math.sqrt(s / w); out.push(r); if (r > mx) mx = r; }
    return out.map(function (x) { return mx ? x / mx : 0; });
  }
  /* bir sesin (önbellekten ya da üretilip) zarfı — gölge okumada hedef ritim */
  async function hedefZarf(ar) {
    try {
      var s = await sesAl(ar, 1); if (s.tarayici) return null;
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var dec = await ctx.decodeAudioData(s.veri.buffer.slice(s.veri.byteOffset, s.veri.byteOffset + s.veri.byteLength)); try { ctx.close(); } catch (e) { }
      return { zarf: zarf(dec.getChannelData(0), dec.sampleRate), sure: dec.duration };
    } catch (e) { return null; }
  }
  /* ritim benzerliği: iki zarfın konuşma (eşik üstü) bölgeleri uzunluğa normalize edilip karşılaştırılır → 0-100 */
  function ritimPuan(a, b) {
    if (!a || !b || !a.length || !b.length) return null;
    function kirp(z) { var e = 0.12, i = 0, j = z.length - 1; while (i < z.length && z[i] < e) i++; while (j > i && z[j] < e) j--; return z.slice(i, j + 1); }
    a = kirp(a); b = kirp(b); if (!a.length || !b.length) return 0;
    var N = 40, sa = [], sb = [];
    for (var i = 0; i < N; i++) { sa.push(a[Math.floor(i / N * a.length)] > 0.12 ? 1 : 0); sb.push(b[Math.floor(i / N * b.length)] > 0.12 ? 1 : 0); }
    var es = 0; for (i = 0; i < N; i++) if (sa[i] === sb[i]) es++;
    var oran = Math.min(a.length, b.length) / Math.max(a.length, b.length);
    return Math.round((es / N) * 70 + oran * 30);
  }

  /* ---------------- konuşma tanıma ---------------- */
  function aiCfg() { var a = FC.storage.get('ai', null); return a && a.key && a.provider ? a : null; }
  function taniCevrimici() { var a = aiCfg(); return !!(a && /openai|groq|gemini/.test(a.provider) && cevrimici() && cfg().taniOnline !== false); }
  async function tani(k) {
    var a = aiCfg(), hata = null;
    if (taniCevrimici()) {
      try {
        if (a.provider === 'gemini') {
          var b64 = ''; for (var i = 0; i < k.wav.length; i += 0x8000) b64 += String.fromCharCode.apply(null, k.wav.subarray(i, i + 0x8000)); b64 = btoa(b64);
          var r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': a.key },
            body: JSON.stringify({ contents: [{ parts: [{ text: 'Transcribe this Levantine (Syrian) Arabic speech exactly as spoken, in Arabic script with no translation, no comments. If silent, return an empty string.' }, { inline_data: { mime_type: 'audio/wav', data: b64 } }] }], generationConfig: { temperature: 0 } }) });
          if (!r.ok) throw new Error('HTTP_' + r.status);
          var j = await r.json(); if (FC.usage) FC.usage.count('ai.gemini');
          return { metin: ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('').trim(), motor: 'Gemini' };
        }
        var fd = new FormData();
        fd.append('file', new Blob([k.wav], { type: 'audio/wav' }), 'ses.wav');
        fd.append('model', a.provider === 'groq' ? 'whisper-large-v3' : 'whisper-1'); fd.append('language', 'ar'); fd.append('temperature', '0');
        var r2 = await fetch(a.provider === 'groq' ? 'https://api.groq.com/openai/v1/audio/transcriptions' : 'https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + a.key }, body: fd });
        if (!r2.ok) throw new Error('HTTP_' + r2.status);
        var j2 = await r2.json(); if (FC.usage) FC.usage.count('ai.' + a.provider);
        return { metin: String(j2.text || '').trim(), motor: a.provider === 'groq' ? 'Groq Whisper' : 'OpenAI Whisper' };
      } catch (e) { hata = e; }
    }
    if (durum && durum.whisper) return { metin: await api.tani(k.wav), motor: 'Whisper (çevrimdışı)' };
    var e2 = new Error(hata ? String(hata.message) : 'TANI_YOK'); e2.kod = 'TANI_YOK'; throw e2;
  }
  function taniVar() { return taniCevrimici() || !!(durum && durum.whisper); }


  /* ---------------- Arka planda ses hazırlama ----------------
     Pencere açmadan, kullanıcıya hiçbir şey sordurmadan: program açıldıktan kısa süre sonra arşivdeki her metnin sesinin
     (normal + yavaş) önbellekte olup olmadığına TEK çağrıda bakar; yalnızca EKSİK olanları üretir. Hepsi hazırsa hiçbir şey yapmaz.
     Güncellemeyle yeni içerik gelirse yalnızca yeni cümleler üretilir. Önbellek %APPDATA%\LevantenArapca\ses-onbellek'te kalıcıdır. */
  var HZ = (function () {
    var st = { calisiyor: false, done: 0, total: 0, eksik: null, hepsi: 0, motor: null, durduruldu: false, t0: 0 };
    var dinleyen = [];
    function haber() { dinleyen = dinleyen.filter(function (f) { return f() !== false; }); }
    function metinler() {
      var D = K.D || {}, hepsi = [];
      ['sozluk', 'cumle', 'kalip', 'atasozu', 'deyim', 'koken'].forEach(function (k) { (D[k] || []).forEach(function (x) { if (x.ar) hepsi.push(x.ar); }); });
      ['diyalog', 'okuma', 'hikaye', 'dilbilgisi', 'kultur'].forEach(function (k) { (D[k] || []).forEach(function (b) { (b.sat || []).forEach(function (x) { if (x.ar) hepsi.push(x.ar); }); (b.kel || []).forEach(function (x) { if (x.ar) hepsi.push(x.ar); }); }); });
      var gor = Object.create(null); return hepsi.filter(function (x) { if (gor[x]) return false; gor[x] = 1; return true; });
    }
    function isler(m) {
      var l = metinler(), out = [];
      l.forEach(function (ar) { out.push({ ar: ar, hiz: 1 }); });
      l.forEach(function (ar) { out.push({ ar: ar, hiz: 0.7 }); });   // yavaş dinleme (½ düğmesi) de hazır olsun
      return out.map(function (x) { x.k = anahtar(m, x.ar, x.hiz); return x; });
    }
    async function baslat(o) {
      o = o || {};
      if (!api || st.calisiyor) return;
      await durumYenile();
      var m = durum && durum.piper ? 'piper' : (o.elle && azure() && cevrimici() ? 'azure' : null);   // Azure kotanızı yalnızca siz isteyince harcar
      if (!m) { if (o.elle) ui.toast(t('la.ses.hazirlaYok'), 'warn', 8000); return; }
      var is = isler(m), eksikSira;
      try { eksikSira = await api.onbellekEksik(is.map(function (x) { return x.k; })); } catch (e) { return; }
      st.motor = m; st.hepsi = is.length; st.eksik = eksikSira.length; st.total = eksikSira.length; st.done = 0; st.durduruldu = false;
      if (!eksikSira.length) { haber(); if (o.elle) ui.toast(t('la.ses.zatenHazir'), 'ok'); return; }
      st.calisiyor = true; st.t0 = Date.now(); haber();
      for (var i = 0; i < eksikSira.length && !st.durduruldu; i++) {
        var x = is[eksikSira[i]];
        try { await sesAl(x.ar, x.hiz, m); } catch (e) { if (/AZURE_(401|403|429)/.test(String(e && e.message))) break; }
        st.done = i + 1; st.eksik = eksikSira.length - i - 1;
        if (i % 5 === 0) haber();
        await bekle(document.hidden ? 0 : 15);   // arayüzü kilitlemesin
      }
      st.calisiyor = false;
      var bitti = !st.durduruldu && st.done >= st.total;
      if (bitti) { st.eksik = 0; ui.toast(t('la.ses.hazirlandi'), 'ok'); K.bildir(t('la.app'), t('la.ses.hazirlandi')); }
      haber();
    }
    function durdur() { st.durduruldu = true; }
    function sifirla() { st.eksik = null; st.done = st.total = 0; haber(); }
    function panel() {
      var dogum = Date.now(), kut = FC.progress.box(), yazi = el('p'), dugmeler = el('div.ac-row'), p = el('div.la-hazir', null, [yazi, kut.el, dugmeler]);
      function ciz2() {
        if (!p.isConnected && Date.now() - dogum > 3000) return false;   // ayarlar sayfası kapandı: dinlemeyi bırak
        dugmeler.innerHTML = ''; kut.el.hidden = true;
        if (!api) { yazi.textContent = t('la.ses.yalnizMasaustu'); return; }
        if (st.calisiyor) {
          kut.el.hidden = false;
          var sn = Math.max(1, (Date.now() - st.t0) / 1000), hz = st.done / sn;
          kut.title(t('la.ses.arkaPlanda', { m: t('la.ses.m.' + st.motor) }));
          kut.set({ done: st.done, total: st.total, pct: st.total ? st.done / st.total * 100 : 0, remaining: st.total - st.done, speed: 0 }, {});
          var d = kut.el.querySelector('.update-detail');
          if (d) d.textContent = st.done + ' / ' + st.total + ' · ' + Math.round(hz * 60) + ' ' + t('la.ses.dakikada') + (hz > 0 ? ' · ' + t('la.ses.kalanDk', { n: Math.max(1, Math.ceil((st.total - st.done) / hz / 60)) }) : '');
          yazi.textContent = t('la.ses.arkaPlandaM');
          dugmeler.appendChild(el('button.btn.small.ghost', { type: 'button', text: t('la.durdur'), onclick: function () { durdur(); } }));
        } else if (st.eksik === 0) {
          yazi.innerHTML = icon('check') + ' ' + esc(t('la.ses.hepsiHazir', { n: st.hepsi }));
        } else {
          yazi.textContent = st.eksik ? t('la.ses.eksikVar', { n: st.eksik }) : t('la.ses.denetleniyor');
          dugmeler.appendChild(el('button.btn.small', { type: 'button', html: icon('download') + esc(t(st.durduruldu ? 'la.ses.devamEt' : 'la.ses.hepsiniHazirla')), onclick: function () { baslat({ elle: true }); } }));
        }
      }
      dinleyen.push(ciz2); ciz2();
      return p;
    }
    return { baslat: baslat, durdur: durdur, sifirla: sifirla, panel: panel, durum: function () { return st; } };
  })();

  /* ---------------- Ayarlar kartı: ses motorları ve paketler ---------------- */
  async function durumYenile() { if (api) { try { durum = await api.durum(); } catch (e) { durum = null; } } return durum; }
  function kart() {
    var c = ui.card({ key: 'la-ses', title: t('la.ses.kart'), icon: 'hoparlor', desc: t('la.ses.kartM') });
    var body = el('div'); c.appendChild(body);
    var kutu = FC.progress.box(); kutu.el.hidden = true;
    var cikar = null;
    async function ciz() {
      await durumYenile();
      body.innerHTML = '';
      var c0 = cfg(), az = azure() || {};
      // çevrim içi Suriye sesi
      var sReg = el('input', { type: 'text', value: az.region || '', placeholder: 'westeurope', dir: 'ltr' });
      var sKey = el('input', { type: 'password', value: az.key || '', dir: 'ltr', autocomplete: 'off' });
      var sSes = el('select', null, [['ar-SY-AmanyNeural', 'la.ses.amany'], ['ar-SY-LaithNeural', 'la.ses.laith']].map(function (x) { var o = el('option', { value: x[0], text: t(x[1]) }); if ((c0.ses || 'ar-SY-AmanyNeural') === x[0]) o.selected = true; return o; }));
      var yv = el('input', { type: 'checkbox' }); yv.checked = !!c0.yavas;
      body.appendChild(el('h4', { text: t('la.ses.cevrimici') }));
      body.appendChild(el('p.muted', { text: t('la.ses.azureM') }));
      body.appendChild(el('div.ac-form', null, [
        el('label.field', null, [el('span.field-label', { text: t('la.ses.bolge') }), sReg]),
        el('label.field', null, [el('span.field-label', { text: t('la.ses.anahtar') }), sKey, el('span.field-hint', null, [el('a', { href: '#', text: t('la.ses.anahtarAl'), onclick: function (e) { e.preventDefault(); ui.openUrl('https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices'); } })])]),
        el('label.field', null, [el('span.field-label', { text: t('la.ses.secim') }), sSes]),
        el('label.check', null, [yv, el('span', { text: t('la.ses.varsayilanYavas') })])
      ]));
      var kaydet = el('button.btn.small.primary', { type: 'button', html: icon('check') + esc(t('la.ses.kaydetDene')) });
      kaydet.addEventListener('click', async function () {
        K.ayarYaz({ ses: Object.assign({}, cfg(), { ses: sSes.value, yavas: yv.checked }) });
        if (sKey.value.trim() && sReg.value.trim()) FC.storage.set('la.azure', { key: sKey.value.trim(), region: sReg.value.trim() }); else FC.storage.remove('la.azure');
        if (azure()) { try { await cal('مَرْحَبا، كِيفَك؟'); ui.toast(t('la.ses.calisti'), 'ok'); } catch (e) { ui.toast(String(e.message), 'error'); } } else ui.toast(t('ac.kaydedildi'));
      });
      body.appendChild(el('div.ac-row', null, [kaydet, el('button.btn.small.ghost', { type: 'button', html: icon('hoparlor') + esc(t('la.ses.dene')), onclick: function () { cal('صَباح الخَيْر، شُو أَخْبارَك اليُوم؟'); } }), el('span.badge', { text: motorlar().map(function (m) { return t('la.ses.m.' + m); }).join(' → ') })]));
      // çevrimdışı paketler
      body.appendChild(el('h4', { text: t('la.ses.paketler') }));
      body.appendChild(el('p.muted', { text: t('la.ses.paketM') }));
      var PK = [['piper', 'ses-kareem'], ['whisper', 'whisper-model']];
      var b2 = durum && durum.boyut || {};
      PK.forEach(function (p, i) {
        var kurulu = p.every(function (x) { return durum && durum.kurulu && durum.kurulu[x]; });
        var mb = p.reduce(function (a, x) { return a + (b2[x] || 0); }, 0);
        var satir = el('div.la-paket', null, [
          el('div', null, [el('b', { text: t('la.ses.pk.' + i) }), el('div.muted', { text: t('la.ses.pkM.' + i) + (mb ? ' · ' + FC.progress.mb(mb) : '') })]),
          kurulu ? el('span.badge.ok', { html: icon('check') + esc(t('la.ses.kurulu')) }) : el('button.btn.small.primary', { type: 'button', html: icon('download') + esc(t('la.ses.indir')), disabled: !api || (durum && durum.mesgul), onclick: function () { kur(p); } }),
          kurulu ? el('button.btn.small.ghost', { type: 'button', text: t('la.ses.kaldir'), onclick: async function () { for (var j = 0; j < p.length; j++) await api.sil(p[j]); ciz(); } }) : null
        ]);
        body.appendChild(satir);
      });
      if (!api) body.appendChild(el('p.muted', { text: t('la.ses.yalnizMasaustu') }));
      else if (durum && !durum.manifest) body.appendChild(el('p.muted', { text: t('la.ses.manifestYok') }));
      body.appendChild(kutu.el);
      // konuşma tanıma
      body.appendChild(el('h4', { text: t('la.ses.tani') }));
      body.appendChild(el('p.muted', { text: taniCevrimici() ? t('la.ses.taniOn', { p: (aiCfg() || {}).provider }) : durum && durum.whisper ? t('la.ses.taniOff') : t('la.ses.taniYok') }));
      // önbellek: sesler arka planda kendiliğinden hazırlanır; burada yalnızca durum görünür
      body.appendChild(el('h4', { text: t('la.ses.onbellek') }));
      var bilgi = el('p.muted'); body.appendChild(bilgi);
      var yolSatir = el('p.muted', { dir: 'ltr', style: 'word-break:break-all' }); body.appendChild(yolSatir);
      if (api) api.onbellekBilgi().then(function (b) {
        bilgi.textContent = t('la.ses.onbellekBilgi', { n: b.adet, mb: FC.progress.mb(b.bayt), p: FC.progress.mb(b.paket) }) + (b.tasima ? ' · ' + t('la.ses.tasiniyor', { d: b.tasima.done, n: b.tasima.total }) : '');
        if (b.yol) yolSatir.textContent = t('la.ses.arsivYer') + ' ' + b.yol;
      });
      body.appendChild(HZ.panel());
      body.appendChild(el('div.ac-row', null, [
        api && api.arsivAc ? el('button.btn.small.ghost', { type: 'button', html: icon('box') + esc(t('la.ses.arsivAc')), onclick: function () { api.arsivAc(); } }) : null,
        el('button.btn.small.ghost', { type: 'button', text: t('la.ses.onbellekSil'), onclick: function () { var md = ui.modal({ title: t('la.ses.onbellekSil'), icon: 'alert', body: el('p', { text: t('la.ses.onbellekSilOnay') }), buttons: [{ label: t('la.vazgec'), cls: 'ghost' }, { label: t('la.ses.onbellekSil'), cls: 'danger', onClick: async function () { HZ.durdur(); if (api) await api.onbellekTemizle(); HZ.sifirla(); ciz(); } }] }); } })
      ]));
    }
    async function kur(ids) {
      kutu.el.hidden = false; kutu.busy(t('la.ses.indiriliyor'));
      if (cikar) cikar();
      cikar = api.ilerleme(function (ev) {
        if (ev.tur === 'ilerleme') { kutu.title(t('la.ses.indiriliyor') + ' — ' + ev.paket); kutu.set(ev, {}); }
        else if (ev.tur === 'aciliyor') kutu.busy(t('la.ses.aciliyor'));
        else if (ev.tur === 'bitti') { kutu.set({ done: ev.total, total: ev.total, pct: 100, finished: true }, {}); }
      });
      var r = await api.kur(ids);
      if (cikar) { cikar(); cikar = null; }
      if (r && r.ok) { ui.toast(t('la.ses.kuruldu'), 'ok'); K.bildir(t('la.app'), t('la.ses.kuruldu')); await durumYenile(); HZ.baslat(); } else ui.toast(t('la.ses.kurulamadi', { e: r && r.error }), 'error', 9000);
      ciz();
    }
    ciz();
    return c;
  }

  K.ses = { cal: cal, dugme: dugme, durdur: durdur, sirali: sirali, surekli: surekli, surekliDugme: surekliDugme, uzunDinlemeSayfa: uzunDinlemeSayfa,
    kayitBaslat: kayitBaslat, tani: tani, taniVar: taniVar, hedefZarf: hedefZarf, ritimPuan: ritimPuan, kart: kart, durumYenile: durumYenile, hazirla: HZ, tarayiciKonus: tarayiciKonus, wavYaz: wavYaz };
  durumYenile();
  // açılıştan biraz sonra eksik sesleri sessizce tamamla (hazırsa hiçbir şey yapmaz)
  if (api && !window.LA_SMOKE_NO_BG) setTimeout(function () { HZ.baslat(); }, 6000);
})();
