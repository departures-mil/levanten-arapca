/* Levanten Arapça — PDF belgeleri: seviye sertifikası, "Bugün ne öğrendim?" özeti, seviye ders kitabı (çevrimdışı çalışmak için).
   Belge HTML olarak kurulur, ana süreç gizli pencerede A4 PDF'e basar (pdf:yap). Arapça yazılar sağdan sola, harekeli; görseller ortalanır. */
(function () {
  'use strict';
  var K = window.AC, ui = FC.ui, t = K.t, H = K.H, O = K.O, D = K.D, esc = ui.esc;
  function fontUrl(f) { try { return new URL('cekirdek/fonts/' + f, location.href).href; } catch (e) { return ''; } }
  function sayfa(govde, o) {
    o = o || {};
    var css = '@font-face{font-family:NA;src:url("' + fontUrl('noto-sans-arabic-arabic-400-normal.woff2') + '")}@font-face{font-family:NA;font-weight:700;src:url("' + fontUrl('noto-sans-arabic-arabic-700-normal.woff2') + '")}' +
      '@font-face{font-family:IN;src:url("' + fontUrl('inter-latin-ext-400-normal.woff2') + '")}@font-face{font-family:IN;font-weight:700;src:url("' + fontUrl('inter-latin-ext-700-normal.woff2') + '")}' +
      '@page{size:A4 ' + (o.yatay ? 'landscape' : 'portrait') + ';margin:16mm 14mm}body{font-family:IN,NA,sans-serif;color:#13202f;font-size:11pt;margin:0}' +
      '.ar{font-family:NA,serif;direction:rtl;font-size:15pt;line-height:1.9}.ok{color:#3b6e8f;font-size:9.5pt;font-style:italic}' +
      'h1{font-size:20pt;margin:0 0 6mm;text-align:center}h2{font-size:14pt;border-bottom:2px solid #c9a227;padding-bottom:2mm;margin:8mm 0 3mm;break-after:avoid}h3{font-size:12pt;margin:5mm 0 2mm}' +
      'table{width:100%;border-collapse:collapse;margin:2mm 0}td,th{border:1px solid #cfd8e3;padding:1.6mm 2.4mm;vertical-align:top}th{background:#eef3f8;text-align:start}' +
      'tr{break-inside:avoid}.em{text-align:center;font-size:16pt;width:10mm}.orta{text-align:center}.muted{color:#5b6b7c;font-size:9.5pt}.kutu{border:1px solid #cfd8e3;border-radius:3mm;padding:3mm 4mm;margin:2mm 0;break-inside:avoid}' +
      '.kapak{text-align:center;padding-top:60mm;break-after:page}.kapak .ar{font-size:30pt}';
    return '<!DOCTYPE html><html lang="' + K.lang() + '"><head><meta charset="utf-8"><style>' + css + (o.css || '') + '</style></head><body>' + govde + '</body></html>';
  }
  function ar(s) { return '<div class="ar">' + esc(K.arMetin(s)) + '</div><div class="ok">' + esc(K.okunus(s)) + '</div>'; }
  function an(x) { return esc(K.lang() === 'en' ? (x.en || x.tr) : x.tr); }
  async function kaydet(html, ad, yatay) {
    var h = K.host;
    if (!h || !h.pdf) { ui.toast(t('la.yalnizMasaustu'), 'warn'); return; }
    var b64 = await h.pdf({ html: html, yatay: !!yatay });
    window.__laDosyalar = window.__laDosyalar || {}; window.__laDosyalar[ad] = b64;
    if (window.__laTest) return b64;
    var p = await h.saveFile({ name: ad, base64: b64, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (p) { ui.toast(t('ac.kaydedildi'), 'ok'); try { h.showItem(p); } catch (e) { } K.bildir(t('la.app'), t('la.pdfHazir')); }
    return b64;
  }
  /* seviye sertifikası (yatay) */
  function sertifika(sev, puan, at) {
    var ad = K.ayar().ad || '';
    var html = sayfa('<div style="border:6mm double #c9a227;height:160mm;padding:12mm;text-align:center;box-sizing:border-box">' +
      '<div style="font-size:12pt;letter-spacing:3px;color:#8a6d0b">' + esc(t('la.app').toUpperCase()) + ' · اللهجة الشامية</div>' +
      '<h1 style="font-size:28pt;margin:8mm 0 4mm">' + esc(t('la.sertifika.baslik')) + '</h1>' +
      '<div class="ar" style="font-size:20pt">شَهادِة إِتْمام المُسْتَوى</div>' +
      '<p style="font-size:13pt;margin-top:8mm">' + esc(t('la.sertifika.metin', { s: sev, d: t('la.sev.' + sev) })) + '</p>' +
      (ad ? '<p style="font-size:20pt;font-weight:700;margin:6mm 0">' + esc(ad) + '</p>' : '<p style="margin:10mm 0;border-bottom:1px solid #999;width:90mm;display:inline-block">&nbsp;</p>') +
      '<div style="font-size:40pt;font-weight:700;color:#c9a227;margin:4mm 0">' + esc(sev) + '</div>' +
      '<p>' + esc(t('la.puan')) + ': <b>' + puan + '%</b> · ' + esc(K.tarih(at || K.now())) + '</p>' +
      '<p class="muted">' + esc(t('la.sertifika.not')) + '</p></div>', { yatay: true });
    return kaydet(html, 'sertifika-' + sev + '.pdf', true);
  }
  /* "Bugün ne öğrendim?" — bugünkü yeni kelimeler + (varsa) dersin kelime ve cümleleri */
  function gunlukOzet(d) {
    var g = K.gunluk(), kel = [];
    if (d) kel = d.kelime; else kel = (g.ogren || []).map(K.oge).filter(Boolean);
    if (!kel.length) kel = O.vadesiGelen(K.kartlar()).slice(0, 20).map(function (k) { return K.oge(k.ref); }).filter(Boolean);
    var cum = d ? d.cumle.map(K.oge).filter(Boolean) : [];
    var s = '<h1>' + esc(t('la.bugunOzet')) + '</h1><p class="orta muted">' + esc(K.tarih(K.now())) + ' · ' + (g.xp || 0) + ' XP · ' + esc(t('la.seriN', { n: K.seri() })) + '</p>';
    if (d) s += '<h2>' + esc(K.katAd(d.kat) + ' — ' + d.sev) + '</h2>';
    s += '<table><tr><th></th><th>' + esc(t('la.arapca')) + '</th><th>' + esc(t('la.anlami')) + '</th><th>' + esc(t('la.k.fusha')) + '</th></tr>' + kel.map(function (x) { return '<tr><td class="em">' + esc(x.em || '') + '</td><td>' + ar(x.ar) + '</td><td>' + an(x) + '</td><td class="ar" style="font-size:12pt">' + esc(x.fu || '') + '</td></tr>'; }).join('') + '</table>';
    if (cum.length) s += '<h2>' + esc(t('la.adim.cumle')) + '</h2>' + cum.map(function (x) { return '<div class="kutu">' + ar(x.ar) + '<div>' + an(x) + '</div></div>'; }).join('');
    s += '<h2>' + esc(t('la.kendiniDene')) + '</h2><table>' + kel.slice(0, 12).map(function (x) { return '<tr><td style="width:45%">' + an(x) + '</td><td style="height:11mm"></td></tr>'; }).join('') + '</table>';
    return kaydet(sayfa(s), 'bugun-ne-ogrendim-' + K.bugun() + '.pdf');
  }
  /* seviye ders kitabı: o seviyenin üniteleri (kelimeler), dilbilgisi, diyaloglar, okuma metinleri, kalıplar, atasözleri, deyimler */
  function kitap(sev) {
    var L = K.dersListesi().filter(function (d) { return d.sev === sev; });
    var s = '<div class="kapak"><div class="ar">اللهجة الشامية — إدلب</div><h1 style="font-size:30pt">' + esc(t('la.app')) + '</h1><h2 style="border:0;text-align:center">' + esc(sev + ' — ' + t('la.sev.' + sev)) + '</h2><p class="muted">' + esc(t('la.kitapKapak')) + '</p></div>';
    L.forEach(function (d, i) {
      s += '<h2>' + (i + 1) + '. ' + esc(K.katAd(d.kat) + (d.sira > 1 ? ' ' + d.sira : '')) + '</h2>';
      s += '<table>' + d.kelime.map(function (x) { return '<tr><td class="em">' + esc(x.em || '') + '</td><td>' + ar(x.ar) + '</td><td>' + an(x) + (x.not ? '<div class="muted">' + esc(x.not) + '</div>' : '') + '</td></tr>'; }).join('') + '</table>';
      d.cumle.map(K.oge).filter(Boolean).forEach(function (x) { s += '<div class="kutu">' + ar(x.ar) + '<div>' + an(x) + '</div></div>'; });
    });
    [['dilbilgisi', 'la.s.dilbilgisi'], ['diyalog', 'la.s.diyalog'], ['okuma', 'la.s.okuma'], ['hikaye', 'la.s.hikaye'], ['kultur', 'la.s.kultur']].forEach(function (k) {
      var B = O.seviyede(D[k[0]] || [], sev); if (!B.length) return;
      s += '<h2>' + esc(t(k[1])) + '</h2>';
      B.forEach(function (b) {
        s += '<h3>' + esc(K.lang() === 'en' ? b.en : b.tr) + '</h3>';
        var ac = b.ac && (b.ac[K.lang()] || b.ac.tr); if (ac) s += '<p>' + esc(ac).replace(/\n/g, '<br>') + '</p>';
        (b.tablo || []).forEach(function (tb) { s += '<table><tr>' + tb.bas.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' + tb.sat.map(function (r) { return '<tr>' + r.map(function (h) { return /[؀-ۿ]/.test(h) ? '<td>' + ar(h) + '</td>' : '<td>' + esc(h) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; });
        s += '<table>' + b.sat.map(function (x) { return '<tr>' + (x.k ? '<td class="em"><b>' + esc(x.k) + '</b></td>' : '') + '<td>' + ar(x.ar) + '</td><td>' + esc(K.lang() === 'en' ? (x.en || x.tr) : x.tr) + '</td></tr>'; }).join('') + '</table>';
      });
    });
    [['kalip', 'la.s.kalip'], ['atasozu', 'la.s.atasozu'], ['deyim', 'la.s.deyim']].forEach(function (k) {
      var B = O.seviyede(D[k[0]] || [], sev); if (!B.length) return;
      s += '<h2>' + esc(t(k[1])) + '</h2><table>' + B.map(function (x) { return '<tr><td>' + ar(x.ar) + '</td><td>' + an(x) + (x.acTr ? '<div class="muted">' + esc(K.lang() === 'en' ? (x.acEn || x.acTr) : x.acTr) + '</div>' : '') + '</td></tr>'; }).join('') + '</table>';
    });
    return kaydet(sayfa(s), 'levanten-arapca-' + sev + '-ders-kitabi.pdf');
  }
  K.belge = { sertifika: sertifika, gunlukOzet: gunlukOzet, kitap: kitap, sayfa: sayfa };
})();
