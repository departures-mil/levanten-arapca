/* Levanten Arapça — öğrenme mantığı (arayüzden bağımsız; Node testleri kullanır).
   - SRS (aralıklı tekrar, SM-2 türevi): yeniKart, puanla(kart, not 0-5, simdi) → kart
   - Soru üretici: soru(tur, D, o) — sözlük, cümle, kalıp, atasözü, deyim ve harflerden çoktan seçmeli, sıralama, eşleştirme, dikte, konuşma soruları
   - Ders yolu: dersler(D) → seviyelere ve konulara göre üniteler (kelimeler + cümleler + dilbilgisi + diyalog + alıştırma + mini sınav)
   - Seviye tespiti: tespitBaslat(), tespitCevap(durum, dogruMu) → uyarlamalı; sonunda seviye
   Rastgelelik: o.rnd (0-1 üreten işlev) verilebilir; testlerde sabit tohum kullanılır. */
(function (g) {
  'use strict';
  var SEV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  var H = g.LA_HARF || (typeof require === 'function' ? require('./harf.js') : null);

  function tohum(s) { var x = s >>> 0 || 1; return function () { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  function karistir(a, rnd) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sec(a, rnd) { return a[Math.floor(rnd() * a.length)]; }
  function sevNo(s) { var i = SEV.indexOf(s); return i < 0 ? 0 : i; }
  function seviyeyeKadar(list, sev) { var n = sevNo(sev); return list.filter(function (x) { return sevNo(x.sev) <= n; }); }
  function seviyede(list, sev) { return list.filter(function (x) { return x.sev === sev; }); }
  function anlam(x, dil) { return dil === 'en' ? (x.en || x.tr) : dil === 'ar' ? (x.fu || x.en || x.tr) : x.tr; }

  /* ---------------- SRS ---------------- */
  var GUN = 86400000;
  function yeniKart(ref, simdi) { return { ref: ref, due: simdi || Date.now(), ivl: 0, ef: 2.5, n: 0, lapse: 0 }; }
  /* not: 0 bilmedim · 3 zor · 4 iyi · 5 kolay */
  function puanla(k, not, simdi) {
    simdi = simdi || Date.now(); k = Object.assign({}, k);
    if (not < 3) { k.n = 0; k.lapse = (k.lapse || 0) + 1; k.ivl = 0; k.due = simdi + 10 * 60000; }
    else {
      k.n = (k.n || 0) + 1;
      k.ivl = k.n === 1 ? 1 : k.n === 2 ? (not === 5 ? 4 : 3) : Math.round((k.ivl || 1) * k.ef * (not === 3 ? 0.8 : not === 5 ? 1.3 : 1));
      k.due = simdi + k.ivl * GUN;
    }
    k.ef = Math.max(1.3, k.ef + (0.1 - (5 - not) * (0.08 + (5 - not) * 0.02)));
    k.son = simdi;
    return k;
  }
  function vadesiGelen(kartlar, simdi) { simdi = simdi || Date.now(); return kartlar.filter(function (k) { return k.due <= simdi; }).sort(function (a, b) { return a.due - b.due; }); }
  /* unutmaya yakın: vadesi 1 gün içinde dolacak ya da çok kez unutulmuş */
  function unutmayaYakin(kartlar, simdi) { simdi = simdi || Date.now(); return kartlar.filter(function (k) { return k.due <= simdi + GUN || (k.lapse || 0) >= 2; }); }

  /* ---------------- soru üretici ---------------- */
  /* Her soru: {tur, ar?, ses?, soru, secenek:[...], dogru: indeks | dizi | metin, ref, aciklama?} */
  function yanlislar(dogru, havuz, alan, n, rnd) {
    var gor = {}; gor[dogru[alan]] = 1;
    var aday = karistir(havuz, rnd).filter(function (x) { if (!x[alan] || gor[x[alan]]) return false; gor[x[alan]] = 1; return true; });
    // aynı kategoriden olanlar önce (daha zor ve öğretici)
    aday.sort(function (a, b) { return (a.kat === dogru.kat ? 0 : 1) - (b.kat === dogru.kat ? 0 : 1); });
    return aday.slice(0, n);
  }
  function coktan(dogru, havuz, gosterAlan, n, rnd) {
    var y = yanlislar(dogru, havuz, gosterAlan, n, rnd);
    var hep = karistir([dogru].concat(y), rnd);
    return { secenek: hep.map(function (x) { return x[gosterAlan]; }), dogru: hep.indexOf(dogru) };
  }
  function kelimeSoru(tur, x, havuz, o) {
    var rnd = o.rnd, dil = o.dil || 'tr';
    var h = havuz.map(function (y) { return Object.assign({ _an: anlam(y, dil), _ok: H ? H.okunus(y.ar) : '' }, y); });
    var xx = Object.assign({ _an: anlam(x, dil), _ok: H ? H.okunus(x.ar) : '' }, x);
    var c;
    if (tur === 'anlam') { c = coktan(xx, h, '_an', 3, rnd); return { tur: tur, ar: x.ar, ses: x.ar, soru: 'q.anlam', secenek: c.secenek, dogru: c.dogru, ref: x.id }; }
    if (tur === 'arapca') { c = coktan(xx, h, 'ar', 3, rnd); return { tur: tur, metin: xx._an, soru: 'q.arapca', secenek: c.secenek, secenekAr: true, dogru: c.dogru, ref: x.id }; }
    if (tur === 'dinle') { c = coktan(xx, h, '_an', 3, rnd); return { tur: tur, ses: x.ar, soru: 'q.dinle', secenek: c.secenek, dogru: c.dogru, ref: x.id, gizliAr: x.ar }; }
    if (tur === 'okunus') { c = coktan(xx, h, '_ok', 3, rnd); return { tur: tur, ar: x.ar, soru: 'q.okunus', secenek: c.secenek, dogru: c.dogru, ref: x.id, ltr: true }; }
    if (tur === 'fusha' && x.fu && H.harekesiz(x.fu) !== H.harekesiz(x.ar)) { var f = h.filter(function (y) { return y.fu; }); c = coktan(xx, f, 'fu', 3, rnd); return { tur: tur, ar: x.ar, ses: x.ar, soru: 'q.fusha', secenek: c.secenek, secenekAr: true, dogru: c.dogru, ref: x.id }; }
    if (tur === 'dikte') return { tur: tur, ses: x.ar, soru: 'q.dikte', dogru: x.ar, ref: x.id, ipucu: xx._an };
    if (tur === 'konus') return { tur: tur, ar: x.ar, ses: x.ar, soru: 'q.konus', dogru: x.ar, ref: x.id, ipucu: xx._an };
    if (tur === 'yaz') return { tur: tur, metin: xx._an, soru: 'q.yaz', dogru: x.ar, ref: x.id, ipucu: xx._ok };
    return null;
  }
  function cumleSoru(tur, x, havuz, o) {
    var rnd = o.rnd, dil = o.dil || 'tr', c;
    var h = havuz.map(function (y) { return Object.assign({ _an: anlam(y, dil) }, y); });
    var xx = Object.assign({ _an: anlam(x, dil) }, x);
    if (tur === 'cumle') { c = coktan(xx, h, '_an', 3, rnd); return { tur: tur, ar: x.ar, ses: x.ar, soru: 'q.cumle', secenek: c.secenek, dogru: c.dogru, ref: x.id }; }
    if (tur === 'cumleDinle') { c = coktan(xx, h, '_an', 3, rnd); return { tur: tur, ses: x.ar, soru: 'q.dinle', secenek: c.secenek, dogru: c.dogru, ref: x.id, gizliAr: x.ar }; }
    var kel = x.ar.replace(/[؟?!.،,]/g, ' ').split(/\s+/).filter(Boolean);
    if (tur === 'sirala' && kel.length >= 3 && kel.length <= 10) {
      var k = karistir(kel, rnd); if (k.join(' ') === kel.join(' ')) k = k.reverse();
      return { tur: tur, metin: xx._an, soru: 'q.sirala', parcalar: k, dogru: kel.join(' '), ref: x.id, ses: x.ar };
    }
    if (tur === 'bosluk' && kel.length >= 3) {
      var adaylar = kel.map(function (w, i) { return i; }).filter(function (i) { return H.harekesiz(kel[i]).length >= 3; });
      if (!adaylar.length) return null;
      var bi = sec(adaylar, rnd), dogruK = kel[bi];
      var tum = {}; havuz.forEach(function (y) { y.ar.split(/\s+/).forEach(function (w) { w = w.replace(/[؟?!.،,]/g, ''); if (H.harekesiz(w).length >= 3 && H.harekesiz(w) !== H.harekesiz(dogruK)) tum[w] = 1; }); });
      var yan = karistir(Object.keys(tum), rnd).slice(0, 3);
      var s = karistir([dogruK].concat(yan), rnd);
      var gos = kel.slice(); gos[bi] = '_____';
      return { tur: tur, ar: gos.join(' '), metin: xx._an, soru: 'q.bosluk', secenek: s, secenekAr: true, dogru: s.indexOf(dogruK), ref: x.id, ses: x.ar };
    }
    if (tur === 'konus') return { tur: tur, ar: x.ar, ses: x.ar, soru: 'q.konus', dogru: x.ar, ref: x.id, ipucu: xx._an };
    if (tur === 'dikte') return { tur: tur, ses: x.ar, soru: 'q.dikte', dogru: x.ar, ref: x.id, ipucu: xx._an };
    return null;
  }
  function eslestir(list, o) {
    var rnd = o.rnd, dil = o.dil || 'tr';
    var x = karistir(list, rnd).slice(0, 5);
    return { tur: 'eslestir', soru: 'q.eslestir', sol: x.map(function (y) { return y.ar; }), sag: karistir(x.map(function (y) { return anlam(y, dil); }), rnd), cift: x.map(function (y) { return [y.ar, anlam(y, dil)]; }), ref: x.map(function (y) { return y.id; }).join(',') };
  }
  function atasozuSoru(x, havuz, o) {
    var rnd = o.rnd, dil = o.dil || 'tr';
    var alan = dil === 'en' ? (x.acEn ? 'acEn' : 'en') : (x.acTr ? 'acTr' : 'tr');
    var c = coktan(x, havuz.filter(function (y) { return y[alan]; }), alan, 3, rnd);
    return { tur: 'atasozu', ar: x.ar, ses: x.ar, soru: 'q.atasozu', secenek: c.secenek, dogru: c.dogru, ref: x.id };
  }
  /* bir alıştırma seti: o = {sev, tur:[...], n, kat?, rnd, dil, sadeceSeviye} */
  function alistirma(D, o) {
    o = Object.assign({ n: 10, sev: 'A1', dil: (g.FC && g.FC.i18n && g.FC.i18n.lang && g.FC.i18n.lang()) || 'tr' }, o || {}); o.rnd = o.rnd || Math.random;
    var filt = o.sadeceSeviye ? seviyede : seviyeyeKadar;
    var kel = filt(D.sozluk, o.sev).filter(function (x) { return !o.kat || x.kat === o.kat; });
    if (kel.length < 8) kel = seviyeyeKadar(D.sozluk, 'C2').filter(function (x) { return !o.kat || x.kat === o.kat; });
    var kalipT = (D.kalip || []).filter(function (x) { return x.ar.indexOf('...') < 0; });
    var cum = filt(D.cumle.concat(kalipT), o.sev); if (cum.length < 8) cum = D.cumle.concat(kalipT);
    var ata = D.atasozu.concat(D.deyim);
    var turler = o.tur || ['anlam', 'arapca', 'dinle', 'okunus', 'fusha', 'cumle', 'cumleDinle', 'sirala', 'bosluk', 'eslestir', 'dikte', 'atasozu'];
    var out = [], deneme = 0, kullan = {};
    var hedefler = o.hedef ? o.hedef.slice() : null;   // belirli öğeler (ders, tekrar, hata defteri)
    while (out.length < o.n && deneme++ < o.n * 12) {
      var tur = sec(turler, o.rnd), q = null;
      if (/^(anlam|arapca|dinle|okunus|fusha|yaz)$/.test(tur) || (tur === 'dikte' && !cum.length) || (tur === 'konus' && o.rnd() < 0.5)) {
        var x = hedefler && hedefler.length ? hedefler.shift() : sec(kel, o.rnd);
        if (!x || !x.tr || kullan[tur + x.id]) continue;
        q = kelimeSoru(tur === 'konus' || tur === 'dikte' ? tur : tur, x, kel.length > 10 ? kel : D.sozluk, o);
      } else if (/^(cumle|cumleDinle|sirala|bosluk|dikte|konus)$/.test(tur)) {
        var c = sec(cum, o.rnd); if (!c || kullan[tur + c.id]) continue;
        q = cumleSoru(tur, c, cum, o);
      } else if (tur === 'eslestir') { q = eslestir(kel, o); }
      else if (tur === 'atasozu' && ata.length >= 4) { var a = sec(filt(ata, o.sev).length >= 4 ? filt(ata, o.sev) : ata, o.rnd); q = atasozuSoru(a, ata, o); }
      if (!q) continue;
      kullan[q.tur + q.ref] = 1;
      q.sev = o.sev; out.push(q);
    }
    return out;
  }
  /* cevap denetimi: secim → indeks; sirala/dikte/yaz/konus → metin (harf karşılaştırması, %85 ve üstü doğru sayılır) */
  function denetle(q, cevap) {
    if (q.tur === 'eslestir') { return { dogru: !!cevap && cevap.every(function (c) { return q.cift.some(function (p) { return p[0] === c[0] && p[1] === c[1]; }); }), puan: 0 }; }
    if (typeof q.dogru === 'number') return { dogru: cevap === q.dogru };
    var f = H.fark(q.dogru, String(cevap || ''));
    var esik = q.tur === 'konus' ? 70 : q.tur === 'sirala' ? 100 : 85;
    return { dogru: f.puan >= esik, puan: f.puan, fark: f };
  }

  /* ---------------- ders yolu ---------------- */
  /* Her seviye için kategoriler ünitelere bölünür (12 kelime). Ünitenin cümleleri, aynı seviyedeki cümle havuzundan kelime eşleşmesiyle seçilir. */
  function dersler(D) {
    var out = [];
    SEV.forEach(function (sev) {
      var kel = seviyede(D.sozluk, sev);
      var katSira = []; var grup = {};
      kel.forEach(function (x) { if (!grup[x.kat]) { grup[x.kat] = []; katSira.push(x.kat); } grup[x.kat].push(x); });
      var dil = seviyede(D.dilbilgisi, sev), dya = seviyede(D.diyalog, sev), oku = seviyede(D.okuma, sev), cum = seviyede(D.cumle, sev), kal = seviyede(D.kalip, sev);
      var no = 0;
      katSira.forEach(function (k) {
        var list = grup[k];
        for (var i = 0; i < list.length; i += 12) {
          var parca = list.slice(i, i + 12); var onceki = out[out.length - 1]; if (parca.length < 4 && onceki && onceki.sev === sev) { onceki.kelime = onceki.kelime.concat(parca); continue; }
          var anah = parca.map(function (x) { return H.normal(x.ar.split(' / ')[0]); });
          var cs = cum.concat(kal).filter(function (c) { var n = H.normal(c.ar); return anah.some(function (a) { return a.length >= 2 && n.indexOf(a) >= 0; }); }).slice(0, 6);
          out.push({ id: sev + '-' + k + '-' + (i / 12 + 1), sev: sev, kat: k, sira: i / 12 + 1, kelime: parca, cumle: cs.map(function (c) { return c.id; }), dil: dil.length ? dil[no % dil.length].id : null, diyalog: dya.length ? dya[no % dya.length].id : null, okuma: oku.length ? oku[no % oku.length].id : null });
          no++;
        }
      });
    });
    return out;
  }

  /* ---------------- seviye tespiti (uyarlamalı) ---------------- */
  function tespitBaslat() { return { sev: 1, blok: [], gecmis: [], bitti: false, sonuc: null, soruSay: 0 }; }
  /* her 5 soruluk blokta 4+ doğru → seviye yukarı; 2- doğru → aşağı ya da bitir; 30 soruda biter */
  function tespitCevap(d, dogru) {
    d = JSON.parse(JSON.stringify(d)); d.blok.push(!!dogru); d.soruSay++;
    if (d.blok.length === 5) {
      var n = d.blok.filter(Boolean).length; d.gecmis.push({ sev: d.sev, n: n }); d.blok = [];
      var gecti = d.gecmis.filter(function (x) { return x.n >= 4; }).map(function (x) { return x.sev; });
      var enIyi = gecti.length ? Math.max.apply(null, gecti) : -1;
      if (n >= 4 && d.sev < 5) d.sev++;
      else if (n <= 2) {
        if (d.sev === 0 || d.gecmis.some(function (x) { return x.sev === d.sev - 1 && x.n >= 4; })) { d.bitti = true; d.sonuc = SEV[Math.max(0, enIyi)]; }
        else d.sev--;
      } else { d.bitti = d.gecmis.filter(function (x) { return x.sev === d.sev; }).length >= 2; if (d.bitti) d.sonuc = SEV[Math.max(0, n >= 3 ? d.sev : enIyi)]; }
      if (!d.bitti && n >= 4 && d.sev === 5 && d.gecmis.filter(function (x) { return x.sev === 5 && x.n >= 4; }).length) { d.bitti = true; d.sonuc = 'C2'; }
      if (!d.bitti && d.soruSay >= 30) { d.bitti = true; d.sonuc = SEV[Math.max(0, enIyi)]; }
    }
    return d;
  }

  /* Arabizi (Suriyelilerin Latin harfle yazışması): okunuştan türetilir */
  function arabizi(ar) {
    var s = H.okunus(ar);
    var M = { 'ʿ': '3', 'ḥ': '7', 'ʔ': '2', 'ḫ': '5', 'ṭ': '6', 'ṣ': '9', 'ġ': "3'", 'š': 'sh', 'ḍ': 'd', 'ẓ': 'z', 'ā': 'a', 'ī': 'i', 'ū': 'ou', 'ē': 'e', 'ō': 'o', 'j': 'j' };
    return Array.from(s).map(function (c) { return M[c] != null ? M[c] : c; }).join('').replace(/-/g, ' ');
  }

  var api = { SEV: SEV, tohum: tohum, karistir: karistir, seviyeyeKadar: seviyeyeKadar, seviyede: seviyede, anlam: anlam,
    yeniKart: yeniKart, puanla: puanla, vadesiGelen: vadesiGelen, unutmayaYakin: unutmayaYakin,
    alistirma: alistirma, kelimeSoru: kelimeSoru, cumleSoru: cumleSoru, eslestir: eslestir, denetle: denetle,
    dersler: dersler, tespitBaslat: tespitBaslat, tespitCevap: tespitCevap, arabizi: arabizi };
  g.LA_OGREN = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
