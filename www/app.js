/* Levanten Arapça — arayüz çekirdeği: durum, saklama, menü, ortak bileşenler ve içerik sayfaları
   (Ana sayfa, Ders yolu, Sözlük, İfadeler, Dinle ve oku, Dilbilgisi ve kültür).
   Veri: S.kayit (ilerleme kayıtları: k: tekrar kartı · h: hata defteri · g: günlük · d: ders · s: sınav · n: kendi kelimen · p: profil),
   S.ayar (yalnız bu bilgisayar), S.cakisma (eşitleme çakışma yedekleri). localStorage (fc.la.durum) + diskte ilerleme.json.
   Birleştirme her kaynakta aynıdır (GitHub, Wi-Fi, yedek): FC.lanMerge — hiçbir kayıt silinmez, üstüne yazılmaz.
   Diğer modüller (ses-ui.js, calis.js, konusma.js, yazma.js, belge.js, esitle.js, wifi.js, kabuk.js) window.AC (= window.LA) üzerinden bağlanır. */
(function () {
  'use strict';
  var D = window.LA_ICERIK, H = window.LA_HARF, O = window.LA_OGREN, ui = FC.ui, el = ui.el, esc = ui.esc, icon = ui.icon;
  function t(k, v) { return FC.t(k, v); }
  var host = window.electronAPI || null;
  var KEY = 'la.durum';
  var S = { v: 1, kayit: [], cakisma: [], ayar: {} };
  var page = 'ana', alt = null, param = null, subs = [], gecmis = [];
  var $ = function (id) { return document.getElementById(id); };

  Object.assign(ui.icons, {
    yol: '<path d="M4 19h4l3-7 3 7h6"/><circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><path d="M6 7v4M18 7v4"/>',
    sozluk: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M9 7h7M9 11h5"/>',
    sohbet: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    kulak: '<path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0"/><path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4"/>',
    kalem: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    hedef: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    grafik: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    hoparlor: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    mikrofon: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
    dur: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
    oynat: '<path d="m6 3 14 9-14 9z"/>',
    dongu: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    yildiz: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    ates: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.4 1-3.5.3 1.5 1.2 2.6 2.5 3z"/>',
    defter: '<path d="M2 6h4M2 10h4M2 14h4M2 18h4"/><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M16 2v20"/>',
    sertifika: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/>',
    kok: '<path d="M12 22V12M12 12 6 6M12 12l6-6M6 6V2M18 6V2M6 6H2M18 6h4"/>',
    sinav: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    arti: '<path d="M12 5v14M5 12h14"/>',
    geri: '<path d="m12 19-7-7 7-7M19 12H5"/>',
    ileri: '<path d="m12 5 7 7-7 7M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    kalp: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
    resim: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    pdf: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M9 15h6M9 11h6"/>',
    bayrak: '<path d="M4 22V4a1 1 0 0 1 1-1h12l-2 4 2 4H5"/>',
    kultur: '<path d="M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6"/>',
    uyari: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>'
  });

  /* ---------------- yardımcılar ---------------- */
  function lang() { return FC.i18n.lang(); }
  function now() { return new Date().toISOString(); }
  function bugun(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function tarih(iso) { try { return new Date(iso).toLocaleString(FC.i18n.locale ? FC.i18n.locale() : undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return String(iso || ''); } }
  function cihaz() { return (S.ayar.cihaz || (host && host.computer) || 'bilgisayar'); }
  function ayar() { return S.ayar; }
  function ayarYaz(patch) { Object.keys(patch).forEach(function (k) { if (patch[k] === null) delete S.ayar[k]; else S.ayar[k] = patch[k]; }); persist(); }
  function anlam(x) { return O.anlam(x, lang()); }
  var IDX = {};
  ['sozluk', 'cumle', 'kalip', 'atasozu', 'deyim', 'koken', 'diyalog', 'okuma', 'hikaye', 'dilbilgisi', 'kultur'].forEach(function (k) { (D[k] || []).forEach(function (x) { IDX[x.id] = x; }); });
  function oge(id) { return IDX[id] || null; }
  function sevRenk(s) { return 'sev-' + String(s || 'A1').toLowerCase(); }

  /* ---------------- saklama ---------------- */
  var saveT = null;
  function persist() {
    FC.storage.set(KEY, S);
    if (host && host.saveData) { clearTimeout(saveT); saveT = setTimeout(function () { try { host.saveData(JSON.stringify(S)); } catch (e) { } }, 250); }
  }
  function changed(kind) { persist(); subs.forEach(function (f) { try { f(kind); } catch (e) { } }); }
  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    return {
      v: 1,
      kayit: Array.isArray(o.kayit) ? o.kayit.filter(function (r) { return r && typeof r.id === 'string'; }) : [],
      cakisma: Array.isArray(o.cakisma) ? o.cakisma.slice(-50) : [],
      ayar: o.ayar && typeof o.ayar === 'object' ? o.ayar : {}
    };
  }
  async function load() {
    var mem = FC.storage.get(KEY, null), disk = null;
    if (host && host.loadData) { try { var s = await host.loadData(); if (s) disk = JSON.parse(s); } catch (e) { disk = null; } }
    S = normalize(disk || mem);
    if (!disk && mem) persist();
    reindex();
  }
  var RX = {};
  function reindex() { RX = {}; S.kayit.forEach(function (r) { RX[r.id] = r; }); }
  function kayit(id) { var r = RX[id]; return r && !r.deleted ? r : null; }
  function kayitlar(on) { return S.kayit.filter(function (r) { return !r.deleted && (!on || r.id.indexOf(on) === 0); }); }
  function yaz(r, sessiz) {
    r.updatedAt = now();
    if (!RX[r.id]) { S.kayit.push(r); RX[r.id] = r; }
    else if (RX[r.id] !== r) { var i = S.kayit.indexOf(RX[r.id]); S.kayit[i] = r; RX[r.id] = r; }
    if (!sessiz) changed('kayit'); else persist();
    return r;
  }
  function liste() { return S.kayit; }
  function birlestir(uzak, kaynak) {
    var res = { added: 0, updated: 0, conflicts: 0 };
    if (!Array.isArray(uzak)) return res;
    uzak = uzak.filter(function (r) { return r && typeof r.id === 'string'; });
    if (!uzak.length) return res;
    var yerel = liste(), lm = {}; yerel.forEach(function (r) { lm[r.id] = r; });
    var r = FC.lanMerge.merge(yerel, uzak);
    r.records.forEach(function (x) { var cur = lm[x.id]; if (!cur) res.added++; else if (FC.lanMerge.canon(cur) !== FC.lanMerge.canon(x)) res.updated++; });
    r.conflicts.forEach(function (c) { S.cakisma.push({ id: c.id, zaman: now(), kaynak: kaynak, kayip: c.lost, kalan: c.keptFrom }); res.conflicts++; });
    var out = r.records.slice(), have = {}; out.forEach(function (x) { have[x.id] = 1; });
    yerel.concat(uzak).forEach(function (x) { if (x.deleted && !have[x.id]) { out.push(x); have[x.id] = 1; } });
    S.kayit = out; S.cakisma = S.cakisma.slice(-50); reindex();
    if (res.added || res.updated || res.conflicts) { changed('birlesim'); render(); }
    return res;
  }

  /* ---------------- profil, günlük, seri ---------------- */
  function profil() { return kayit('p') || { id: 'p', seviye: null, hedef: 50 }; }
  function profilYaz(p) { yaz(Object.assign({}, profil(), p, { id: 'p' })); }
  function gunluk(gun) { return kayit('g:' + (gun || bugun())) || { id: 'g:' + (gun || bugun()), xp: 0, soru: 0, dogru: 0, yeni: 0, dk: 0 }; }
  function gunlukEkle(d) {
    var g = Object.assign({}, gunluk());
    Object.keys(d).forEach(function (k) { g[k] = (g[k] || 0) + d[k]; });
    if (d.ogrenilen) { g.ogren = (g.ogren || []).concat(d.ogrenilen).slice(-60); delete g.ogrenilen; }
    yaz(g, true);
    var hedef = profil().hedef || 50;
    if (g.xp >= hedef && !g.hedefTamam) { g.hedefTamam = true; yaz(g, true); ui.toast(t('la.hedefTamam'), 'ok'); bildir(t('la.hedefTamam'), t('la.seriN', { n: seri() })); }
    seriCiz();
  }
  function seri() {
    var n = 0, d = new Date(), hedef = profil().hedef || 50;
    if ((gunluk(bugun(d)).xp || 0) < hedef) d.setDate(d.getDate() - 1);
    for (var i = 0; i < 3650; i++) { if ((gunluk(bugun(d)).xp || 0) >= hedef) { n++; d.setDate(d.getDate() - 1); } else break; }
    return n;
  }
  function seriCiz() { var e = $('laSeri'); if (e) e.innerHTML = icon('ates') + '<b>' + seri() + '</b>'; }
  function bildir(baslik, metin) { try { if (host && host.bildir && S.ayar.bildirim !== false) host.bildir({ baslik: baslik, metin: metin }); } catch (e) { } }

  /* ---------------- SRS kartları ---------------- */
  function kartEkle(ref, sessiz) { if (!ref || kayit('k:' + ref)) return false; yaz(Object.assign({ id: 'k:' + ref }, O.yeniKart(ref, Date.now())), true); if (!sessiz) ui.toast(t('la.tekrarEklendi')); return true; }
  function kartlar() { return kayitlar('k:'); }
  function kartPuanla(ref, not) { var k = kayit('k:' + ref) || Object.assign({ id: 'k:' + ref }, O.yeniKart(ref)); yaz(Object.assign({ id: 'k:' + ref }, O.puanla(k, not, Date.now())), true); }

  /* ---------------- hata defteri ---------------- */
  function hataEkle(q, verilen) {
    if (!q || !q.ref) return;
    var id = 'h:' + q.ref + ':' + q.tur, h = kayit(id) || { id: id, ref: q.ref, tur: q.tur, sayi: 0, seri: 0 };
    h = Object.assign({}, h, { sayi: (h.sayi || 0) + 1, seri: 0, cozuldu: false, verilen: String(verilen == null ? '' : verilen).slice(0, 200), son: now() });
    yaz(h, true);
  }
  function hataDogru(q) {
    var id = 'h:' + q.ref + ':' + q.tur, h = kayit(id); if (!h || h.cozuldu) return;
    h = Object.assign({}, h, { seri: (h.seri || 0) + 1 }); if (h.seri >= 2) h.cozuldu = true; yaz(h, true);
  }

  /* ---------------- ortak bileşenler ---------------- */
  function arMetin(ar) { return S.ayar.hareke === false ? H.harekesiz(ar) : ar; }
  function okunus(ar) { return H.okunus(ar, { kip: S.ayar.okunusKip || 'bilimsel', q: S.ayar.q || 'ʔ' }); }
  /* Arapça satır: harekeli metin + okunuş (+ ses düğmesi) */
  function arSatir(ar, o) {
    o = o || {};
    var kutu = el('div.la-ar-satir' + (o.buyuk ? '.buyuk' : '') + (o.kucuk ? '.kucuk' : ''));
    var a = el('span.la-ar', { lang: 'ar', dir: 'rtl', text: arMetin(ar) });
    if (o.cozumle !== false) a.addEventListener('click', function (e) { if (e.detail === 2 || o.cozumleTek) cumleCozumle(ar); });
    var bas = el('div.la-ar-bas', null, [a]);
    if (o.ses !== false && AC.ses) bas.appendChild(AC.ses.dugme(ar, { dongu: o.dongu }));
    kutu.appendChild(bas);
    if (S.ayar.okunus !== false && o.okunus !== false) kutu.appendChild(el('div.la-okunus', { dir: 'ltr', text: okunus(ar) }));
    return kutu;
  }
  function anlamSatir(x) {
    var l = lang(), parca = [];
    if (l === 'ar') { if (x.fu) parca.push(el('span.la-fu', { lang: 'ar', dir: 'rtl', text: x.fu })); parca.push(el('span.muted', { dir: 'ltr', text: x.tr + (x.en ? ' · ' + x.en : '') })); }
    else { parca.push(el('span', { text: l === 'en' ? (x.en || x.tr) : x.tr })); if (l === 'tr' && x.en && S.ayar.ingGoster) parca.push(el('span.muted', { text: ' · ' + x.en })); }
    return el('div.la-anlam', null, parca);
  }
  function rozet(s) { return el('span.la-sev.' + sevRenk(s), { text: s }); }
  function bos(msg) { return el('div.la-bos', null, [el('p', { text: msg })]); }
  function sekmeler(list, secili, onSec) {
    var bar = el('div.la-sekmeler', { role: 'tablist' });
    list.forEach(function (s) {
      bar.appendChild(el('button.la-sekme' + (s.id === secili ? '.aktif' : ''), { type: 'button', role: 'tab', html: (s.icon ? icon(s.icon) : '') + esc(s.ad), onclick: function () { onSec(s.id); } }));
    });
    return bar;
  }
  function seviyeSec(deger, onSec, hepsi) {
    var s = el('select.la-sev-sec');
    if (hepsi) s.appendChild(el('option', { value: '', text: t('la.tumSeviyeler') }));
    O.SEV.forEach(function (v) { var op = el('option', { value: v, text: v + ' — ' + t('la.sev.' + v) }); if (v === deger) op.selected = true; s.appendChild(op); });
    s.addEventListener('change', function () { onSec(s.value); });
    return s;
  }
  function geriDugme(f) { return el('button.btn.small.ghost', { type: 'button', html: icon('geri') + esc(t('la.geri')), onclick: f }); }

  /* kelime ayrıntı penceresi: anlam, fusha, bölge farkları, örnek cümleler, kök ailesi, tekrar ekle */
  function bolgeDinle(x, ornekler) {
    if (!x.bol) return null;
    var ana = x.ar.split(' / ')[0];
    var varyantlar = { idlib: [ana] };
    x.bol.split(';').forEach(function (metin) {
      var es = /^\s*(halep|şam|sam)\s*:\s*(.+)$/iu.exec(metin);
      if (!es) return;
      var bolge = es[1].toLowerCase() === 'halep' ? 'halep' : 'sam';
      varyantlar[bolge] = es[2].split('/').map(function (v) { return v.trim(); }).filter(Boolean);
    });
    if (!varyantlar.halep && !varyantlar.sam) return null;
    var soz = H.normal(ana);
    var ornek = ornekler.find(function (c) {
      return c.ar.split(/\s+/).some(function (w) { return H.normal(w.replace(/[؟?!.،,:;]+$/u, '')) === soz; });
    });
    var bolum = el('section', null, [el('h4', { text: t('la.k.bolgeDinle') }), el('p.muted', { text: t('la.k.bolgeSesNot') })]);
    Object.keys(varyantlar).forEach(function (bolge) {
      var satir = el('div.la-ornek', null, [el('b', { text: t('la.lehce.' + bolge) })]);
      varyantlar[bolge].forEach(function (v) {
        var ifade = !ornek ? v : ornek.ar.split(/(\s+)/).map(function (w) {
          var temiz = w.replace(/[؟?!.،,:;]+$/u, '');
          return H.normal(temiz) === soz ? v + w.slice(temiz.length) : w;
        }).join('');
        satir.appendChild(arSatir(ifade, { kucuk: true }));
      });
      bolum.appendChild(satir);
    });
    return bolum;
  }
  function kelimeAc(x) {
    var body = el('div.la-kelime-detay');
    if (x.em) body.appendChild(el('div.la-emoji-buyuk', { text: x.em }));
    body.appendChild(arSatir(x.ar, { buyuk: true, dongu: true }));
    body.appendChild(anlamSatir(x));
    var tablo = el('div.la-bilgi-tablo');
    function satir(k, v, ar) { if (!v) return; tablo.appendChild(el('div.la-bilgi-k', { text: t(k) })); tablo.appendChild(el('div.la-bilgi-v' + (ar ? '.ar' : ''), ar ? { lang: 'ar', dir: 'rtl', text: v } : { text: v })); }
    satir('la.k.fusha', x.fu, true);
    satir('la.k.okunusKolay', H.okunus(x.ar, { kip: 'kolay', q: S.ayar.q || 'ʔ' }));
    satir('la.k.arabizi', O.arabizi(x.ar));
    satir('la.k.seviye', x.sev);
    satir('la.k.konu', D.kat[x.kat] ? (lang() === 'en' ? D.kat[x.kat].en : lang() === 'ar' ? D.kat[x.kat].ar : D.kat[x.kat].tr) : x.kat);
    if (x.not) satir('la.k.not', x.not);
    if (x.bol) satir('la.k.bolge', x.bol.replace(/;/g, ' · '));
    body.appendChild(tablo);
    var n = H.normal(x.ar.split(' / ')[0]);
    var ornek = D.cumle.concat(D.kalip).filter(function (c) { return n.length >= 2 && (' ' + H.normal(c.ar) + ' ').indexOf(' ' + n) >= 0; }).slice(0, 6);
    var dinle = bolgeDinle(x, ornek);
    if (dinle) body.appendChild(dinle);
    if (ornek.length) {
      body.appendChild(el('h4', { text: t('la.k.ornekler') }));
      ornek.forEach(function (c) { body.appendChild(el('div.la-ornek', null, [arSatir(c.ar, { kucuk: true }), anlamSatir(c)])); });
    }
    var aile = kokAilesi(x);
    if (aile.length) {
      body.appendChild(el('h4', { text: t('la.k.kokAile') }));
      body.appendChild(el('div.la-kok-liste', null, aile.map(function (y) { return el('button.la-cip', { type: 'button', lang: 'ar', dir: 'rtl', text: arMetin(y.ar.split(' / ')[0]) + ' — ' + anlam(y), onclick: function () { m.close(); kelimeAc(y); } }); })));
    }
    var m = ui.modal({ title: H.harekesiz(x.ar.split(' / ')[0]), icon: 'sozluk', body: body, cls: 'la-genis',
      buttons: [
        { label: kayit('k:' + x.id) ? t('la.tekrarda') : t('la.tekrarEkle'), cls: 'ghost', icon: 'arti', onClick: function () { kartEkle(x.id); return true; } },
        { label: t('la.cozumle'), cls: 'ghost', onClick: function () { cumleCozumle(x.ar); return true; } },
        { label: t('la.hataBildir'), cls: 'ghost', icon: 'uyari', onClick: function () { hataBildir(x); return true; } },
        { label: t('fc.close'), cls: 'primary' }
      ] });
    gunlukEkle({ xp: 1 });
  }
  /* içerik hatası bildirimi: admin gelen kutusuna gider (FC.contact), internet yoksa sıraya alınır */
  function hataBildir(x, baglam) {
    var ta = el('textarea', { rows: 4, dir: 'auto', placeholder: t('la.hb.ph') });
    var body = el('div', null, [el('p.muted', { text: t('la.hb.ac') }), x && x.ar ? arSatir(x.ar, { ses: false }) : null, x ? el('p', { text: (x.tr || '') + (x.en ? ' · ' + x.en : '') }) : null, ta]);
    ui.modal({ title: t('la.hataBildir'), icon: 'uyari', body: body, buttons: [{ label: t('la.vazgec'), cls: 'ghost' }, { label: t('la.gonder'), cls: 'primary', onClick: function () {
      if (!ta.value.trim()) { ui.toast(t('la.eksik'), 'warn'); return false; }
      var m = '[Levanten Arapça içerik] ' + (x ? (x.id || '') + ' | ' + (x.ar || '') + ' | ' + (x.tr || '') : '') + (baglam ? ' | ' + baglam : '') + '\n' + ta.value.trim();
      try { Promise.resolve(FC.contact.send({ tur: 'hata', mesaj: m })).then(function (r) { ui.toast(t(r === 'queued' ? 'la.hb.sira' : 'la.hb.gitti'), 'ok'); }); } catch (e) { ui.toast(String(e.message), 'error'); }
    } }] });
  }
  /* üç harfli kök (yaklaşık): harekesiz kelimeden ek ve zayıf harfler atılır; aynı köke sahip sözlük maddeleri */
  function kok(ar) {
    var s = H.harekesiz(String(ar || '').split(' / ')[0].split(' ')[0]).replace(/^ال/, '').replace(/[ةى]$/, '').replace(/^[بيت](?=[^اوي]{3})/, '');
    var c = Array.from(s).filter(function (h) { return 'اويءأإآئؤ'.indexOf(h) < 0; });
    if (c.length === 2) c.push(c[1]);   // ikiz kökler (حبّ → ح ب ب)
    return c.length === 3 ? c.join('') : (c.length === 4 && /^[مت]/.test(c[0]) ? c.slice(1).join('') : null);
  }
  var KOK = null;
  function kokTablo() {
    if (KOK) return KOK; KOK = {};
    D.sozluk.forEach(function (x) { var k = kok(x.ar); if (k) (KOK[k] = KOK[k] || []).push(x); });
    return KOK;
  }
  function kokAilesi(x) { var k = kok(x.ar); return k ? (kokTablo()[k] || []).filter(function (y) { return y !== x; }).slice(0, 12) : []; }

  /* cümle çözümleme: her kelimeye tıklanınca anlamı, okunuşu ve kökü */
  function cumleCozumle(ar) {
    var body = el('div.la-cozumle');
    body.appendChild(arSatir(ar, { buyuk: true, cozumle: false }));
    var kel = ar.split(/\s+/).filter(function (w) { return Array.from(w).some(H.harfMi); });
    var tablo = el('div.la-cozum-liste');
    kel.forEach(function (w) {
      var sade = H.normal(w.replace(/[؟?!.،,]/g, '')), on = sade.replace(/^(و|ب|ل|ع|ف|ال|بال|وال|لل)/, '');
      var es = D.sozluk.filter(function (x) { var n = H.normal(x.ar.split(' / ')[0]); return n === sade || n === on || n === 'ال' + on || ('ال' + n) === sade; })[0];
      var satir = el('div.la-cozum-satir', null, [
        el('span.la-ar', { lang: 'ar', dir: 'rtl', text: arMetin(w) }),
        el('span.la-okunus', { dir: 'ltr', text: okunus(w) }),
        el('span', { text: es ? anlam(es) : (on !== sade ? t('la.cz.ek', { k: on }) : '—') }),
        el('span.muted', { lang: 'ar', dir: 'rtl', text: kok(w) ? t('la.cz.kok') + ' ' + Array.from(kok(w)).join('-') : '' })
      ]);
      if (es) { satir.classList.add('tiklanir'); satir.addEventListener('click', function () { kelimeAc(es); }); }
      tablo.appendChild(satir);
    });
    body.appendChild(tablo);
    if (AC.konusma && AC.konusma.aiVar()) body.appendChild(el('button.btn.small', { type: 'button', html: icon('sparkles') + esc(t('la.cz.ai')), onclick: function (e) { AC.konusma.acikla(ar, e.currentTarget); } }));
    ui.modal({ title: t('la.cozumle'), icon: 'search', body: body, cls: 'la-genis' });
  }

  /* ---------------- menü ve yönlendirme ---------------- */
  var NAV = [
    { id: 'ana', icon: 'home' }, { id: 'ders', icon: 'yol' }, { id: 'sozluk', icon: 'sozluk' }, { id: 'ifade', icon: 'sohbet' },
    { id: 'dinle', icon: 'kulak' }, { id: 'dilbilgisi', icon: 'kok' }, { id: 'alistirma', icon: 'hedef' }, { id: 'konusma', icon: 'mikrofon' },
    { id: 'yazma', icon: 'kalem' }, { id: 'sinav', icon: 'sinav' }, { id: 'ilerleme', icon: 'grafik' }, { id: 'ayarlar', icon: 'settings' }
  ];
  function renderNav() {
    var n = $('nav'); if (!n) return; n.innerHTML = '';
    NAV.forEach(function (x) {
      var b = el('button.nav-item' + (page === x.id ? '.active' : ''), { type: 'button', 'data-page': x.id, html: icon(x.icon) + '<span>' + esc(t('la.nav.' + x.id)) + '</span>' });
      if (x.id === 'alistirma') { var v = O.vadesiGelen(kartlar()).length; if (v) b.appendChild(el('span.nav-badge', { text: v > 99 ? '99+' : String(v) })); }
      b.addEventListener('click', function () { go(x.id); });
      n.appendChild(b);
    });
    var bn = $('brandTag'); if (bn) bn.textContent = t('la.tag');
  }
  function go(p, a, prm) {
    if (AC.ses) AC.ses.durdur();
    gecmis.push([page, alt, param]); if (gecmis.length > 30) gecmis.shift();
    page = p; alt = a || null; param = prm || null;
    renderNav(); render();
    var c = $('content'); if (c) c.scrollTop = 0;
  }
  function render() {
    var c = $('content'); if (!c) return;
    c.innerHTML = '';
    $('pageTitle').textContent = t('la.nav.' + page);
    $('pageSub').textContent = t('la.navAlt.' + page);
    var f = SAYFA[page] || (AC.sayfa && AC.sayfa[page]);
    try { if (f) f(c); else c.appendChild(bos('…')); } catch (e) { console.error(e); window.__laErrors && window.__laErrors.push(String(e && e.message)); c.appendChild(bos(String(e && e.message || e))); }
  }

  /* ---------------- sayfalar ---------------- */
  var SAYFA = {};

  SAYFA.ana = function (c) {
    var p = profil(), g = gunluk(), hedef = p.hedef || 50;
    var w = el('div.la-ana');
    if (FC.host.kind === 'electron') AC.calis.onDakikaKart(w);
    var ust = el('div.la-ana-ust');
    var hk = el('section.card.la-hedef-kart');
    var yuzde = Math.min(100, Math.round((g.xp || 0) / hedef * 100));
    hk.appendChild(el('h3.card-title', { html: icon('hedef') + '<span>' + esc(t('la.gunlukHedef')) + '</span>' }));
    hk.appendChild(el('div.la-halka', { style: '--p:' + yuzde }, [el('b', { text: (g.xp || 0) + ' / ' + hedef }), el('span', { text: 'XP' })]));
    hk.appendChild(el('p.muted', { text: yuzde >= 100 ? t('la.hedefTamam') : t('la.hedefKalan', { n: hedef - (g.xp || 0) }) }));
    ust.appendChild(hk);
    var sk = el('section.card');
    sk.appendChild(el('h3.card-title', { html: icon('ates') + '<span>' + esc(t('la.seri')) + '</span>' }));
    sk.appendChild(el('div.la-buyuk-sayi', { text: String(seri()) }));
    sk.appendChild(el('p.muted', { text: t('la.seriAc') }));
    ust.appendChild(sk);
    var vk = el('section.card');
    var vade = O.vadesiGelen(kartlar()).length, hata = kayitlar('h:').filter(function (h) { return !h.cozuldu; }).length;
    vk.appendChild(el('h3.card-title', { html: icon('dongu') + '<span>' + esc(t('la.bugunTekrar')) + '</span>' }));
    vk.appendChild(el('div.la-buyuk-sayi', { text: String(vade) }));
    vk.appendChild(el('p.muted', { text: t('la.hataBekleyen', { n: hata }) }));
    vk.appendChild(el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.tekrarBasla')), onclick: function () { go('alistirma', 'tekrar'); }, disabled: !vade }));
    ust.appendChild(vk);
    w.appendChild(ust);

    if (!p.seviye) {
      var tk = el('section.card.la-vurgu');
      tk.appendChild(el('h3.card-title', { html: icon('sinav') + '<span>' + esc(t('la.tespitBaslik')) + '</span>' }));
      tk.appendChild(el('p', { text: t('la.tespitAc') }));
      tk.appendChild(el('div.fc-row', null, [
        el('button.btn.primary', { type: 'button', text: t('la.tespitBasla'), onclick: function () { go('sinav', 'tespit'); } }),
        el('button.btn.ghost', { type: 'button', text: t('la.sifirdan'), onclick: function () { profilYaz({ seviye: 'A1' }); render(); } })
      ]));
      w.appendChild(tk);
    }
    // devam et: ders yolunda sıradaki ünite
    var L = AC.dersListesi(), sira = L.filter(function (d) { return !kayit('d:' + d.id); })[0];
    if (sira) {
      var dk = el('section.card');
      dk.appendChild(el('h3.card-title', { html: icon('yol') + '<span>' + esc(t('la.devamEt')) + '</span>' }));
      dk.appendChild(el('p', null, [rozet(sira.sev), ' ', el('b', { text: katAd(sira.kat) + ' ' + sira.sira })]));
      dk.appendChild(el('div.la-cipler', null, sira.kelime.slice(0, 8).map(function (x) { return el('span.la-cip', { lang: 'ar', dir: 'rtl', text: arMetin(x.ar.split(' / ')[0]) }); })));
      dk.appendChild(el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.dersBasla')), onclick: function () { AC.calis.ders(sira); } }));
      w.appendChild(dk);
    }
    // günün sözü + günün kelimesi
    var gun = Math.floor(Date.now() / 86400000);
    var ata = D.atasozu.concat(D.deyim); var gs = ata[gun % Math.max(1, ata.length)];
    var gk = D.sozluk[(gun * 7) % D.sozluk.length];
    var alt2 = el('div.la-ana-ust');
    if (gs) { var ak = el('section.card'); ak.appendChild(el('h3.card-title', { html: icon('yildiz') + '<span>' + esc(t('la.gununSozu')) + '</span>' })); ak.appendChild(arSatir(gs.ar)); ak.appendChild(el('p', { text: lang() === 'en' ? gs.en : gs.tr })); if (gs.acTr) ak.appendChild(el('p.muted', { text: lang() === 'en' ? (gs.acEn || gs.acTr) : gs.acTr })); alt2.appendChild(ak); }
    var kk = el('section.card'); kk.appendChild(el('h3.card-title', { html: icon('sozluk') + '<span>' + esc(t('la.gununKelimesi')) + '</span>' }));
    kk.appendChild(el('div.la-emoji-buyuk', { text: gk.em || '' })); kk.appendChild(arSatir(gk.ar, { buyuk: true })); kk.appendChild(anlamSatir(gk));
    kk.appendChild(el('button.btn.small.ghost', { type: 'button', text: t('la.ayrinti'), onclick: function () { kelimeAc(gk); } }));
    alt2.appendChild(kk);
    // hızlı başlangıç
    var hk2 = el('section.card'); hk2.appendChild(el('h3.card-title', { html: icon('zap') + '<span>' + esc(t('la.hizli')) + '</span>' }));
    [['alistirma', 'hedef', 'la.h.alistirma'], ['konusma', 'mikrofon', 'la.h.konus'], ['dinle', 'kulak', 'la.h.dinle'], ['yazma', 'kalem', 'la.h.yaz']].forEach(function (b) {
      hk2.appendChild(el('button.btn.la-blok', { type: 'button', html: icon(b[1]) + esc(t(b[2])), onclick: function () { go(b[0]); } }));
    });
    alt2.appendChild(hk2);
    w.appendChild(alt2);
    var say = el('p.muted.la-say', { text: t('la.arsivSay', { k: D.sayi.sozluk, c: D.sayi.cumle + D.sayi.kalip, a: D.sayi.atasozu + D.sayi.deyim, d: D.sayi.diyalog, o: D.sayi.okuma + D.sayi.hikaye }) });
    w.appendChild(say);
    c.appendChild(w);
  };

  function katAd(k) { var x = D.kat[k]; return x ? (lang() === 'en' ? x.en : lang() === 'ar' ? (x.ar || x.en) : x.tr) : k; }

  /* ders yolu */
  var DERSLER = null;
  function dersListesi() { if (!DERSLER) DERSLER = O.dersler(D); return DERSLER; }
  SAYFA.ders = function (c) {
    var L = dersListesi(), p = profil();
    var sev = alt || p.seviye || 'A1';
    var bar = el('div.la-arac', null, [el('span', { text: t('la.seviye') }), seviyeSec(sev, function (v) { alt = v; render(); })]);
    c.appendChild(bar);
    var list = L.filter(function (d) { return d.sev === sev; });
    var tamam = list.filter(function (d) { return kayit('d:' + d.id); }).length;
    c.appendChild(el('div.la-ilerleme-cubuk', null, [el('span', { style: 'width:' + (list.length ? Math.round(tamam / list.length * 100) : 0) + '%' })]));
    c.appendChild(el('p.muted', { text: t('la.dersOzet', { a: tamam, b: list.length }) }));
    var yol = el('div.la-yol');
    var acik = true;
    list.forEach(function (d, i) {
      var r = kayit('d:' + d.id), simdi = !r && acik;
      var k = el('button.la-unite' + (r ? '.tamam' : simdi ? '.simdi' : ''), { type: 'button' }, [
        el('span.la-unite-no', { text: String(i + 1) }),
        el('span.la-unite-ad', null, [el('b', { text: katAd(d.kat) + (d.sira > 1 ? ' ' + d.sira : '') }), el('small', { lang: 'ar', dir: 'rtl', text: d.kelime.slice(0, 4).map(function (x) { return H.harekesiz(x.ar.split(' / ')[0]); }).join('، ') })]),
        el('span.la-unite-puan', { html: r ? icon('check') + ' ' + (r.puan != null ? r.puan + '%' : '') : '' })
      ]);
      k.addEventListener('click', function () { AC.calis.ders(d); });
      yol.appendChild(k);
      if (!r) acik = false;
    });
    c.appendChild(yol);
  };

  /* sözlük */
  var sozArama = '', sozKat = '', sozSev = '', sozSayfa = 0;
  SAYFA.sozluk = function (c) {
    var ara = el('input.la-ara', { type: 'search', placeholder: t('la.ara'), value: sozArama, dir: 'auto' });
    var kat = el('select', null, [el('option', { value: '', text: t('la.tumKonular') })].concat(Object.keys(D.kat).map(function (k) { var o = el('option', { value: k, text: (D.kat[k].emoji ? D.kat[k].emoji + ' ' : '') + katAd(k) }); if (k === sozKat) o.selected = true; return o; })));
    var bar = el('div.la-arac', null, [el('span.la-ara-kutu', { html: icon('search') }, [ara]), kat, seviyeSec(sozSev, function (v) { sozSev = v; sozSayfa = 0; ciz(); }, true),
      el('button.btn.small.ghost', { type: 'button', html: icon('arti') + esc(t('la.kendiKelime')), onclick: kendiKelime })]);
    if (AC.yazma) bar.appendChild(AC.yazma.klavyeDugme(ara));
    c.appendChild(bar);
    var sonuc = el('div.la-kelime-grid'), alt3 = el('div.la-sayfala');
    c.appendChild(sonuc); c.appendChild(alt3);
    var tm = null;
    ara.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { sozArama = ara.value; sozSayfa = 0; ciz(); }, 180); });
    kat.addEventListener('change', function () { sozKat = kat.value; sozSayfa = 0; ciz(); });
    function eslesir(x, q) {
      if (!q) return true;
      var qa = H.normal(q);
      if (qa && /[؀-ۿ]/.test(q)) return H.normal(x.ar).indexOf(qa) >= 0 || H.normal(x.fu || '').indexOf(qa) >= 0;
      var ql = q.toLocaleLowerCase(lang() === 'tr' ? 'tr' : undefined);
      return (x.tr || '').toLocaleLowerCase('tr').indexOf(ql) >= 0 || (x.en || '').toLowerCase().indexOf(ql) >= 0 || okunus(x.ar).toLowerCase().indexOf(ql) >= 0 || H.okunus(x.ar, { kip: 'kolay' }).toLowerCase().indexOf(ql) >= 0;
    }
    function ciz() {
      var kendi = kayitlar('n:').map(function (n) { return Object.assign({ kendi: true, sev: 'A1', kat: 'kendi' }, n); });
      var L = kendi.concat(D.sozluk).filter(function (x) { return (!sozKat || x.kat === sozKat) && (!sozSev || x.sev === sozSev) && eslesir(x, sozArama.trim()); });
      sonuc.innerHTML = ''; alt3.innerHTML = '';
      var PS = 60, bas = sozSayfa * PS;
      L.slice(bas, bas + PS).forEach(function (x) {
        var k = el('button.la-kelime-kart', { type: 'button' }, [
          el('span.la-emoji', { text: x.em || '' }),
          el('span.la-ar', { lang: 'ar', dir: 'rtl', text: arMetin(x.ar) }),
          S.ayar.okunus !== false ? el('span.la-okunus', { dir: 'ltr', text: okunus(x.ar) }) : null,
          el('span.la-anlam', { text: anlam(x) }),
          rozet(x.sev)
        ]);
        k.addEventListener('click', function () { kelimeAc(x); });
        sonuc.appendChild(k);
      });
      if (!L.length) sonuc.appendChild(bos(t('la.bulunamadi')));
      var sayf = Math.ceil(L.length / PS);
      alt3.appendChild(el('span.muted', { text: t('la.sonucSay', { n: L.length }) }));
      if (sayf > 1) {
        alt3.appendChild(el('button.btn.small.ghost', { type: 'button', text: '‹', disabled: sozSayfa === 0, onclick: function () { sozSayfa--; ciz(); } }));
        alt3.appendChild(el('span', { text: (sozSayfa + 1) + ' / ' + sayf }));
        alt3.appendChild(el('button.btn.small.ghost', { type: 'button', text: '›', disabled: sozSayfa >= sayf - 1, onclick: function () { sozSayfa++; ciz(); } }));
      }
      if (sozArama.trim() && !L.length && AC.konusma && AC.konusma.aiVar()) {
        alt3.appendChild(el('button.btn.small', { type: 'button', html: icon('sparkles') + esc(t('la.aiSor')), onclick: function (e) { AC.konusma.kelimeSor(sozArama.trim(), e.currentTarget); } }));
      }
    }
    ciz();
  };
  function kendiKelime() {
    var ar = el('input', { dir: 'rtl', lang: 'ar', placeholder: 'مَثَلاً: شُو' }), tr = el('input', { placeholder: t('la.anlami') }), not = el('input', { placeholder: t('la.k.not') });
    var body = el('div.ac-form', null, [el('label.field', null, [el('span.field-label', { text: t('la.arapca') }), ar]), el('label.field', null, [el('span.field-label', { text: t('la.anlami') }), tr]), el('label.field', null, [el('span.field-label', { text: t('la.k.not') }), not])]);
    if (AC.yazma) body.appendChild(AC.yazma.klavyeDugme(ar));
    ui.modal({ title: t('la.kendiKelime'), icon: 'arti', body: body, buttons: [{ label: t('la.vazgec'), cls: 'ghost' }, { label: t('la.kaydet'), cls: 'primary', onClick: function () {
      if (!ar.value.trim() || !tr.value.trim()) { ui.toast(t('la.eksik'), 'warn'); return false; }
      var id = 'n:' + Date.now().toString(36);
      yaz({ id: id, ar: ar.value.trim(), tr: tr.value.trim(), en: tr.value.trim(), not: not.value.trim() });
      IDX[id] = kayit(id); kartEkle(id, true); render();
    } }] });
  }

  /* İfadeler: kalıplar, atasözleri, deyimler, Türkçe kökenli, günlük ifadeler */
  SAYFA.ifade = function (c) {
    var sek = alt || 'kalip';
    c.appendChild(sekmeler([{ id: 'kalip', ad: t('la.s.kalip') }, { id: 'atasozu', ad: t('la.s.atasozu') }, { id: 'deyim', ad: t('la.s.deyim') }, { id: 'koken', ad: t('la.s.koken') }, { id: 'arabizi', ad: t('la.s.arabizi') }], sek, function (s) { alt = s; render(); }));
    if (sek === 'arabizi') { if (AC.yazma) AC.yazma.arabiziSayfa(c); return; }
    var L = D[sek] || [];
    var sev = param || '';
    var bar = el('div.la-arac', null, [seviyeSec(sev, function (v) { param = v; render(); }, true), el('button.btn.small', { type: 'button', html: icon('hedef') + esc(t('la.buBolumdenSoru')), onclick: function () {
      var src = L.filter(function (x) { return !sev || x.sev === sev; });
      AC.calis.baslat({ baslik: t('la.s.' + sek), sorular: sek === 'koken' ? O.alistirma({ sozluk: src.map(function (x) { return Object.assign({ fu: '' }, x); }), cumle: [], kalip: [], atasozu: [], deyim: [] }, { n: 10, tur: ['anlam', 'arapca', 'dinle'], sev: 'C2' }) : sek === 'kalip' ? O.alistirma({ sozluk: [], cumle: src, kalip: [], atasozu: [], deyim: [] }, { n: 10, tur: ['cumle', 'cumleDinle', 'sirala', 'bosluk'], sev: 'C2' }) : O.alistirma({ sozluk: [], cumle: [], kalip: [], atasozu: src, deyim: [] }, { n: 10, tur: ['atasozu'], sev: 'C2' }) });
    } }), AC.ses ? AC.ses.surekliDugme(function () { return L.filter(function (x) { return !sev || x.sev === sev; }); }) : null]);
    c.appendChild(bar);
    var list = el('div.la-ifade-liste');
    L.filter(function (x) { return !sev || x.sev === sev; }).forEach(function (x) {
      var k = el('div.la-ifade');
      k.appendChild(el('div.la-ifade-ust', null, [rozet(x.sev), x.kat && D.kat[x.kat] ? el('span.muted', { text: katAd(x.kat) }) : null]));
      k.appendChild(arSatir(x.ar));
      if (sek === 'koken') { k.appendChild(el('div.la-anlam', null, [el('b', { text: x.tk }), ' → ', el('span', { text: lang() === 'en' ? (x.en || x.tr) : x.tr })])); }
      else {
        k.appendChild(el('div.la-anlam', { text: lang() === 'en' ? x.en : x.tr }));
        var ac = lang() === 'en' ? (x.acEn || x.acTr) : x.acTr; if (ac) k.appendChild(el('p.la-aciklama', { text: ac }));
      }
      k.appendChild(el('div.la-ifade-alt', null, [el('button.btn.small.ghost', { type: 'button', html: icon('arti') + esc(kayit('k:' + x.id) ? t('la.tekrarda') : t('la.tekrarEkle')), onclick: function (e) { kartEkle(x.id); e.currentTarget.textContent = t('la.tekrarda'); } }),
        el('button.btn.small.ghost', { type: 'button', html: icon('mikrofon') + esc(t('la.soyle')), onclick: function () { if (AC.konusma) AC.konusma.telaffuz(x.ar); } }),
        el('button.btn.small.ghost', { type: 'button', html: icon('uyari'), title: t('la.hataBildir'), onclick: function () { hataBildir(x); } })]));
      list.appendChild(k);
    });
    if (!list.childNodes.length) list.appendChild(bos(t('la.bulunamadi')));
    c.appendChild(list);
  };

  /* Dinle ve oku: diyaloglar, okuma metinleri, hikâyeler, sürekli dinleme */
  SAYFA.dinle = function (c) {
    var sek = alt || 'diyalog';
    c.appendChild(sekmeler([{ id: 'diyalog', ad: t('la.s.diyalog'), icon: 'sohbet' }, { id: 'okuma', ad: t('la.s.okuma'), icon: 'book' }, { id: 'hikaye', ad: t('la.s.hikaye'), icon: 'yildiz' }, { id: 'ders', ad: t('la.s.uzunDinleme'), icon: 'kulak' }], sek, function (s) { alt = s; param = null; render(); }));
    if (sek === 'ders') { if (AC.ses) AC.ses.uzunDinlemeSayfa(c); return; }
    if (param) { metinAc(c, oge(param)); return; }
    var L = D[sek] || [];
    var grid = el('div.la-blok-grid');
    L.forEach(function (b) {
      var r = kayit('o:' + b.id);
      grid.appendChild(el('button.la-blok-kart' + (r ? '.okundu' : ''), { type: 'button', onclick: function () { param = b.id; render(); } }, [
        el('div.la-ifade-ust', null, [rozet(b.sev), r ? el('span.badge', { html: icon('check') }) : null]),
        el('b', { text: lang() === 'en' ? b.en : lang() === 'ar' ? (b.ar || b.en) : b.tr }),
        el('small.la-ar', { lang: 'ar', dir: 'rtl', text: b.sat[0] ? H.harekesiz(b.sat[0].ar).slice(0, 60) : '' })
      ]));
    });
    if (!L.length) grid.appendChild(bos(t('la.yakinda')));
    c.appendChild(grid);
  };
  /* tek metin: satır satır sesli, okunan satır vurgulanır; rol değiştirme; yeni kelimeler; anlama soruları */
  function metinAc(c, b) {
    if (!b) return;
    c.appendChild(el('div.la-arac', null, [geriDugme(function () { param = null; render(); }), rozet(b.sev), el('h2.la-metin-baslik', { text: lang() === 'en' ? b.en : lang() === 'ar' ? (b.ar || b.en) : b.tr })]));
    var ac = b.ac && (b.ac[lang()] || b.ac.tr); if (ac) c.appendChild(el('p.la-aciklama', { text: ac }));
    var ceviriGoster = S.ayar.ceviriGoster !== false;
    var kontrol = el('div.la-arac');
    var satirlar = el('div.la-metin' + (b.id.indexOf('diyalog') === 0 ? '.diyalog' : ''));
    var dugumler = [];
    b.sat.forEach(function (s, i) {
      var d = el('div.la-metin-satir' + (s.k ? '.k-' + s.k.toLowerCase() : ''), { 'data-i': i }, [
        s.k ? el('span.la-konusan', { text: s.k }) : null,
        el('div.la-metin-ic', null, [arSatir(s.ar, { cozumleTek: true }), el('div.la-ceviri' + (ceviriGoster ? '' : '.gizli'), { text: lang() === 'en' ? (s.en || s.tr) : s.tr })])
      ]);
      dugumler.push(d); satirlar.appendChild(d);
    });
    kontrol.appendChild(el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.hepsiniDinle')), onclick: function () { AC.ses.sirali(b.sat.map(function (s) { return s.ar; }), function (i) { dugumler.forEach(function (d, j) { d.classList.toggle('caliyor', i === j); }); if (i >= 0 && dugumler[i]) dugumler[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }); } }));
    kontrol.appendChild(el('button.btn.ghost', { type: 'button', html: icon('dur') + esc(t('la.durdur')), onclick: function () { AC.ses.durdur(); dugumler.forEach(function (d) { d.classList.remove('caliyor'); }); } }));
    kontrol.appendChild(el('button.btn.ghost', { type: 'button', text: t('la.ceviriAcKapa'), onclick: function () { ayarYaz({ ceviriGoster: S.ayar.ceviriGoster === false ? null : false }); satirlar.querySelectorAll('.la-ceviri').forEach(function (x) { x.classList.toggle('gizli'); }); } }));
    if (b.id.indexOf('diyalog') === 0 && AC.konusma) {
      var konusanlar = b.sat.map(function (s) { return s.k; }).filter(function (k, i, a) { return k && a.indexOf(k) === i; });
      konusanlar.forEach(function (k) { kontrol.appendChild(el('button.btn.ghost', { type: 'button', html: icon('mikrofon') + esc(t('la.rolOyna', { k: k })), onclick: function () { AC.konusma.rol(b, k); } })); });
    }
    kontrol.appendChild(el('button.btn.ghost', { type: 'button', html: icon('kalem') + esc(t('la.golge')), onclick: function () { if (AC.konusma) AC.konusma.golge(b.sat.map(function (s) { return s.ar; })); } }));
    c.appendChild(kontrol);
    c.appendChild(satirlar);
    if (b.kel && b.kel.length) {
      c.appendChild(el('h3', { text: t('la.yeniKelimeler') }));
      var kl = el('div.la-kelime-grid');
      b.kel.forEach(function (x) { kl.appendChild(el('div.la-kelime-kart', null, [el('span.la-ar', { lang: 'ar', dir: 'rtl', text: arMetin(x.ar) }), el('span.la-okunus', { dir: 'ltr', text: okunus(x.ar) }), el('span.la-anlam', { text: lang() === 'en' ? (x.en || x.tr) : x.tr }), AC.ses.dugme(x.ar)])); });
      c.appendChild(kl);
    }
    if (b.tablo && b.tablo.length) b.tablo.forEach(function (tb) { c.appendChild(tabloCiz(tb)); });
    var bitir = el('div.fc-row');
    if (b.soru && b.soru.length) bitir.appendChild(el('button.btn.primary', { type: 'button', html: icon('sinav') + esc(t('la.anlamaSorulari')), onclick: function () { AC.calis.anlama(b); } }));
    bitir.appendChild(el('button.btn.ghost', { type: 'button', html: icon('uyari') + esc(t('la.hataBildir')), onclick: function () { hataBildir({ id: b.id, ar: '', tr: b.tr }); } }));
    bitir.appendChild(el('button.btn', { type: 'button', html: icon('check') + esc(t('la.okudum')), onclick: function () { yaz({ id: 'o:' + b.id, at: now() }); gunlukEkle({ xp: 5 }); ui.toast(t('la.aferin'), 'ok'); } }));
    c.appendChild(bitir);
  }
  function tabloCiz(tb) {
    var tablo = el('table.la-tablo');
    tablo.appendChild(el('thead', null, [el('tr', null, tb.bas.map(function (h) { return el('th', { text: h }); }))]));
    var gov = el('tbody');
    tb.sat.forEach(function (r) {
      gov.appendChild(el('tr', null, r.map(function (h) {
        var ar = /[؀-ۿ]/.test(h);
        var td = el('td' + (ar ? '.ar' : ''), ar ? { lang: 'ar', dir: 'rtl' } : null);
        if (ar) { td.appendChild(el('span', { text: arMetin(h) })); if (S.ayar.okunus !== false) td.appendChild(el('small.la-okunus', { dir: 'ltr', text: okunus(h) })); td.classList.add('tiklanir'); td.addEventListener('click', function () { AC.ses.cal(h); }); }
        else td.textContent = h;
        return td;
      })));
    });
    tablo.appendChild(gov);
    return el('div.la-tablo-kutu', null, [tablo]);
  }

  /* Dilbilgisi, kök ağacı, kültür notları, sık hatalar */
  SAYFA.dilbilgisi = function (c) {
    var sek = alt || 'dilbilgisi';
    c.appendChild(sekmeler([{ id: 'dilbilgisi', ad: t('la.s.dilbilgisi'), icon: 'kok' }, { id: 'kok', ad: t('la.s.kok'), icon: 'kok' }, { id: 'kultur', ad: t('la.s.kultur'), icon: 'kultur' }], sek, function (s) { alt = s; param = null; render(); }));
    if (sek === 'kok') { kokSayfa(c); return; }
    if (param) { metinAc(c, oge(param)); return; }
    var L = D[sek] || [];
    var sev = '';
    O.SEV.forEach(function (s) {
      var bu = L.filter(function (b) { return b.sev === s; }); if (!bu.length) return;
      c.appendChild(el('h3.la-sev-baslik', null, [rozet(s), ' ', t('la.sev.' + s)]));
      var grid = el('div.la-blok-grid');
      bu.forEach(function (b) {
        var r = kayit('o:' + b.id);
        grid.appendChild(el('button.la-blok-kart' + (r ? '.okundu' : ''), { type: 'button', onclick: function () { param = b.id; render(); } }, [
          el('b', { text: lang() === 'en' ? b.en : lang() === 'ar' ? (b.ar || b.en) : b.tr }),
          el('small.muted', { text: String((b.ac[lang()] || b.ac.tr || '')).slice(0, 110) })
        ]));
      });
      c.appendChild(grid);
    });
    if (!L.length) c.appendChild(bos(t('la.yakinda')));
  };
  var kokAra = '';
  function kokSayfa(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.kokAc') }));
    var T = kokTablo();
    var ara = el('input.la-ara', { type: 'search', dir: 'auto', placeholder: t('la.kokAra'), value: kokAra });
    c.appendChild(el('div.la-arac', null, [ara]));
    var grid = el('div.la-kok-grid'); c.appendChild(grid);
    function ciz() {
      grid.innerHTML = '';
      var q = H.normal(kokAra);
      Object.keys(T).filter(function (k) { return T[k].length >= 2 && (!q || k.indexOf(q.replace(/\s/g, '')) >= 0 || T[k].some(function (x) { return (x.tr || '').indexOf(kokAra) >= 0; })); }).sort(function (a, b) { return T[b].length - T[a].length; }).slice(0, 120).forEach(function (k) {
        var agac = el('div.la-kok-agac');
        agac.appendChild(el('div.la-kok-govde', { lang: 'ar', dir: 'rtl', text: Array.from(k).join(' - ') }));
        agac.appendChild(el('div.la-kok-dallar', null, T[k].slice(0, 10).map(function (x) { return el('button.la-cip', { type: 'button', onclick: function () { kelimeAc(x); } }, [el('span', { lang: 'ar', dir: 'rtl', text: arMetin(x.ar.split(' / ')[0]) }), el('small', { text: ' ' + anlam(x) })]); })));
        grid.appendChild(agac);
      });
    }
    var tm; ara.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { kokAra = ara.value; ciz(); }, 200); });
    ciz();
  }

  SAYFA.ayarlar = function (c) {
    var grid = el('div.settings-grid'); c.appendChild(grid);
    AC.kabuk.buildSettings(grid, [ogrenmeKart(), AC.ses ? AC.ses.kart() : null, AC.konusma ? AC.konusma.kart() : null, AC.esitle ? AC.esitle.card() : null, AC.wifi ? AC.wifi.card() : null, veriKart()].filter(Boolean));
  };
  function ogrenmeKart() {
    var k = ui.card({ key: 'la-ogrenme', title: t('la.ay.ogrenme'), icon: 'hedef' });
    function chk(key, label, tersi) {
      var i = el('input', { type: 'checkbox' }); i.checked = tersi ? S.ayar[key] === true : S.ayar[key] !== false;
      i.addEventListener('change', function () { var p = {}; p[key] = tersi ? (i.checked ? true : null) : (i.checked ? null : false); ayarYaz(p); render(); });
      return el('label.check', null, [i, el('span', { text: t(label) })]);
    }
    var hedef = el('select', null, [20, 30, 50, 80, 120, 200].map(function (n) { var o = el('option', { value: n, text: n + ' XP' }); if ((profil().hedef || 50) === n) o.selected = true; return o; }));
    hedef.addEventListener('change', function () { profilYaz({ hedef: +hedef.value }); });
    var sev = seviyeSec(profil().seviye || 'A1', function (v) { profilYaz({ seviye: v }); });
    var kip = el('select', null, [['bilimsel', 'la.ay.kipB'], ['kolay', 'la.ay.kipK']].map(function (x) { var o = el('option', { value: x[0], text: t(x[1]) }); if ((S.ayar.okunusKip || 'bilimsel') === x[0]) o.selected = true; return o; }));
    kip.addEventListener('change', function () { ayarYaz({ okunusKip: kip.value }); });
    var q = el('select', null, [['ʔ', 'la.ay.qHemze'], ['q', 'la.ay.qKaf'], ['g', 'la.ay.qGaf']].map(function (x) { var o = el('option', { value: x[0], text: t(x[1]) }); if ((S.ayar.q || 'ʔ') === x[0]) o.selected = true; return o; }));
    q.addEventListener('change', function () { ayarYaz({ q: q.value }); });
    var lehce = el('select', null, ['idlib', 'halep', 'sam', 'humus', 'sahil', 'havran'].map(function (x) { var o = el('option', { value: x, text: t('la.lehce.' + x) }); if ((S.ayar.lehce || 'idlib') === x) o.selected = true; return o; }));
    lehce.addEventListener('change', function () { ayarYaz({ lehce: lehce.value }); });
    k.appendChild(el('div.ac-form', null, [
      el('label.field', null, [el('span.field-label', { text: t('la.ay.seviye') }), sev]),
      el('label.field', null, [el('span.field-label', { text: t('la.gunlukHedef') }), hedef]),
      el('label.field', null, [el('span.field-label', { text: t('la.ay.lehce') }), lehce, el('span.field-hint', { text: t('la.ay.lehceM') })]),
      el('label.field', null, [el('span.field-label', { text: t('la.ay.okunusKip') }), kip]),
      el('label.field', null, [el('span.field-label', { text: t('la.ay.q') }), q, el('span.field-hint', { text: t('la.ay.qM') })]),
      chk('hareke', 'la.ay.hareke'), chk('okunus', 'la.ay.okunus'), chk('ingGoster', 'la.ay.ing', true), chk('bildirim', 'la.ay.bildirim')
    ]));
    return k;
  }
  function veriKart() {
    var k = ui.card({ key: 'la-veri', title: t('la.ay.veri'), icon: 'box', desc: t('la.ay.veriM') });
    var row = el('div.ac-row');
    row.appendChild(el('button.btn.small', { type: 'button', html: icon('download') + esc(t('la.ay.yedekAl')), onclick: async function () {
      var json = JSON.stringify({ app: 'levanten-arapca', zaman: now(), kayit: S.kayit }, null, 1);
      if (host && host.saveFile) { var p = await host.saveFile({ name: 'levanten-arapca-yedek-' + bugun() + '.json', text: json }); if (p) ui.toast(t('ac.kaydedildi'), 'ok'); }
    } }));
    row.appendChild(el('button.btn.small', { type: 'button', text: t('la.ay.yedekYukle'), onclick: async function () {
      if (!host || !host.openFile) return; var f = await host.openFile(); if (!f || !f.text) return;
      try { var j = JSON.parse(f.text); var r = birlestir(j.kayit || j, 'yedek'); ui.toast(t('ac.sy.done', { a: r.added, u: r.updated, c: r.conflicts }), 'ok'); } catch (e) { ui.toast(String(e.message), 'error'); }
    } }));
    k.appendChild(row);
    if (S.cakisma.length) k.appendChild(el('p.muted', { text: t('ac.sy.cakisma', { n: S.cakisma.length }) }));
    return k;
  }

  FC.i18n.onChange(function () { renderNav(); render(); });

  window.AC = window.LA = {
    D: D, H: H, O: O, t: t, lang: lang, now: now, bugun: bugun, tarih: tarih, cihaz: cihaz, host: host,
    liste: liste, kayit: kayit, kayitlar: kayitlar, yaz: yaz, birlestir: birlestir, ayar: ayar, ayarYaz: ayarYaz,
    profil: profil, profilYaz: profilYaz, gunluk: gunluk, gunlukEkle: gunlukEkle, seri: seri, bildir: bildir,
    kartEkle: kartEkle, kartlar: kartlar, kartPuanla: kartPuanla, hataEkle: hataEkle, hataDogru: hataDogru,
    oge: oge, anlam: anlam, katAd: katAd, arMetin: arMetin, okunus: okunus, arSatir: arSatir, anlamSatir: anlamSatir, rozet: rozet, bos: bos,
    sekmeler: sekmeler, seviyeSec: seviyeSec, hataBildir: hataBildir, geriDugme: geriDugme, kelimeAc: kelimeAc, cumleCozumle: cumleCozumle, tabloCiz: tabloCiz, kok: kok, kokTablo: kokTablo,
    dersListesi: dersListesi, metinAc: metinAc,
    onChange: function (f) { subs.push(f); }, load: load, render: render, renderNav: renderNav, go: go,
    sayfaAdi: function () { return page; }, alt: function () { return alt; }, sayfa: {}
  };
})();
