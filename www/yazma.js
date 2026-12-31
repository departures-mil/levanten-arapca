/* Levanten Arapça — yazma: ekran Arapça klavyesi, harflerin baş/orta/son biçimleri, el yazısı (çizerek) alıştırması ve puanı,
   kelime yazma, WhatsApp tarzı mesaj yazma (yapay zekâ düzeltmesi; çevrimdışı: sözlük ve kalıplarla denetim), Arabizi okuma ve çevirmen. */
(function () {
  'use strict';
  var K = window.AC, ui = FC.ui, el = ui.el, esc = ui.esc, icon = ui.icon, t = K.t, H = K.H, O = K.O, D = K.D;

  /* ---------------- ekran klavyesi ---------------- */
  var SIRA = [
    ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
    ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط', 'ذ'],
    ['ئ', 'ء', 'ؤ', 'ر', 'ى', 'ة', 'و', 'ز', 'ظ', 'أ', 'إ', 'آ'],
    ['َ', 'ِ', 'ُ', 'ْ', 'ّ', 'ً', '؟', '،', ' ', '⌫']
  ];
  function ekle(inp, s) {
    var a = inp.selectionStart != null ? inp.selectionStart : inp.value.length, b = inp.selectionEnd != null ? inp.selectionEnd : a;
    if (s === '⌫') { if (a === b && a > 0) a--; inp.value = inp.value.slice(0, a) + inp.value.slice(b); inp.setSelectionRange(a, a); }
    else { inp.value = inp.value.slice(0, a) + s + inp.value.slice(b); inp.setSelectionRange(a + s.length, a + s.length); }
    inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus();
  }
  function klavye(inp) {
    var k = el('div.la-klavye', { lang: 'ar', dir: 'rtl' });
    SIRA.forEach(function (r) {
      var s = el('div.la-klavye-sira');
      r.forEach(function (h) { s.appendChild(el('button.la-tus-k' + (h === ' ' ? '.bosluk' : '') + (/[ً-ْ]/.test(h) ? '.hareke' : ''), { type: 'button', text: /[ً-ْ]/.test(h) ? 'ـ' + h : h === ' ' ? '␣' : h, onmousedown: function (e) { e.preventDefault(); }, onclick: function () { ekle(inp, h); } })); });
      k.appendChild(s);
    });
    return k;
  }
  function klavyeDugme(inp) {
    var b = el('button.btn.small.ghost', { type: 'button', html: icon('type') + esc(t('la.klavye')), title: t('la.klavye') });
    var acik = null;
    b.addEventListener('click', function () { if (acik) { acik.remove(); acik = null; return; } acik = klavye(inp); (b.parentNode.parentNode || b.parentNode).appendChild(acik); });
    return b;
  }

  /* ---------------- el yazısı tuvali ---------------- */
  function tuval(hedef, o) {
    o = o || {};
    var W = o.w || 360, Hh = o.h || 240;
    var kutu = el('div.la-tuval-kutu');
    var cv = el('canvas.la-tuval', { width: W, height: Hh }), ctx = cv.getContext('2d');
    var sablon = document.createElement('canvas'); sablon.width = W; sablon.height = Hh; var sc = sablon.getContext('2d');
    function font(px) { return px + 'px "Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif'; }
    function sablonCiz() {
      sc.clearRect(0, 0, W, Hh); sc.fillStyle = '#000'; sc.textAlign = 'center'; sc.textBaseline = 'middle'; sc.direction = 'rtl';
      var px = Math.min(Hh * 0.62, W * 1.5 / Math.max(1, Array.from(hedef).length)); sc.font = font(px); sc.fillText(hedef, W / 2, Hh / 2);
    }
    function arka() {
      ctx.clearRect(0, 0, W, Hh);
      if (goster) { ctx.globalAlpha = 0.16; ctx.drawImage(sablon, 0, 0); ctx.globalAlpha = 1; }
      ctx.strokeStyle = 'rgba(128,128,128,.35)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(0, Hh * 0.68); ctx.lineTo(W, Hh * 0.68); ctx.stroke(); ctx.setLineDash([]);
      cizgiler.forEach(function (c) { ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--text') || '#fff'; ctx.lineWidth = 9; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); c.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); });
    }
    var cizgiler = [], cizgi = null, goster = o.sablon !== false;
    function nokta(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * Hh / r.height]; }
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); cizgi = [nokta(e)]; cizgiler.push(cizgi); arka(); });
    cv.addEventListener('pointermove', function (e) { if (!cizgi) return; cizgi.push(nokta(e)); arka(); });
    cv.addEventListener('pointerup', function () { cizgi = null; });
    sablonCiz(); arka();
    /* puan: şablonun genişletilmiş hali ile kullanıcının çizgilerinin örtüşmesi (kesinlik × kapsama) */
    function puan() {
      if (!cizgiler.length) return 0;
      var u = document.createElement('canvas'); u.width = W; u.height = Hh; var uc = u.getContext('2d');
      uc.strokeStyle = '#000'; uc.lineWidth = 9; uc.lineCap = uc.lineJoin = 'round';
      cizgiler.forEach(function (c) { uc.beginPath(); c.forEach(function (p, i) { if (i) uc.lineTo(p[0], p[1]); else uc.moveTo(p[0], p[1]); }); uc.stroke(); });
      var A = sc.getImageData(0, 0, W, Hh).data, B = uc.getImageData(0, 0, W, Hh).data;
      function genis(d, r) { var o2 = new Uint8Array(W * Hh); for (var y = 0; y < Hh; y++) for (var x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 60) for (var dy = -r; dy <= r; dy += 2) for (var dx = -r; dx <= r; dx += 2) { var yy = y + dy, xx = x + dx; if (yy >= 0 && yy < Hh && xx >= 0 && xx < W) o2[yy * W + xx] = 1; } return o2; }
      var Ag = genis(A, 10), Bg = genis(B, 8), ua = 0, ui2 = 0, ta = 0, ti = 0;
      for (var i = 0; i < W * Hh; i++) { if (B[i * 4 + 3] > 60) { ua++; if (Ag[i]) ui2++; } if (A[i * 4 + 3] > 60) { ta++; if (Bg[i]) ti++; } }
      var kes = ua ? ui2 / ua : 0, kap = ta ? ti / ta : 0;
      return Math.round(100 * Math.sqrt(kes * kap));
    }
    kutu.appendChild(cv);
    kutu.appendChild(el('div.fc-row', null, [
      el('button.btn.small.ghost', { type: 'button', text: t('la.temizle'), onclick: function () { cizgiler = []; arka(); } }),
      el('button.btn.small.ghost', { type: 'button', text: t('la.sablon'), onclick: function () { goster = !goster; arka(); } }),
      el('button.btn.small.ghost', { type: 'button', text: t('la.geriAl'), onclick: function () { cizgiler.pop(); arka(); } })
    ]));
    return { el: kutu, puan: puan, hedef: function (h) { hedef = h; cizgiler = []; sablonCiz(); arka(); } };
  }

  /* ---------------- Yazma sayfası ---------------- */
  K.sayfa.yazma = function (c) {
    var sek = K.alt() || 'harf';
    c.appendChild(K.sekmeler([{ id: 'harf', ad: t('la.s.harfler'), icon: 'type' }, { id: 'cizim', ad: t('la.s.elYazisi'), icon: 'kalem' }, { id: 'mesaj', ad: t('la.s.mesaj'), icon: 'sohbet' }, { id: 'arabizi', ad: t('la.s.arabizi'), icon: 'type' }, { id: 'ceviri', ad: t('la.s.ceviri'), icon: 'globe' }], sek, function (s) { K.go('yazma', s); }));
    if (sek === 'cizim') return cizimSayfa(c);
    if (sek === 'mesaj') return mesajSayfa(c);
    if (sek === 'arabizi') return arabiziSayfa(c);
    if (sek === 'ceviri') return ceviriSayfa(c);
    harfSayfa(c);
  };
  function harfSayfa(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.harfAc') }));
    var tablo = el('table.la-tablo.la-harf-tablo');
    tablo.appendChild(el('thead', null, [el('tr', null, ['la.h.harf', 'la.h.ad', 'la.h.ses', 'la.h.yalniz', 'la.h.bas', 'la.h.orta', 'la.h.son', ''].map(function (k) { return el('th', { text: k ? t(k) : '' }); }))]));
    var gov = el('tbody');
    H.HARFLER.forEach(function (h) {
      var b = H.bicimler(h[0], !!h[3]);
      var ornek = D.sozluk.filter(function (x) { return H.harekesiz(x.ar).indexOf(h[0]) >= 0 && H.harekesiz(x.ar).length <= 6; })[0];
      gov.appendChild(el('tr', null, [
        el('td.ar.la-harf-buyuk', { lang: 'ar', text: h[0] }), el('td', { text: h[1] }), el('td', { dir: 'ltr', text: h[2] }),
        el('td.ar', { lang: 'ar', text: b.yalniz }), el('td.ar', { lang: 'ar', text: b.bas }), el('td.ar', { lang: 'ar', text: b.orta }), el('td.ar', { lang: 'ar', text: b.son }),
        el('td', null, [ornek ? el('span.la-ar', { lang: 'ar', dir: 'rtl', text: K.arMetin(ornek.ar) + ' ' }) : null, ornek ? K.ses.dugme(ornek.ar) : null, el('button.btn.small.ghost', { type: 'button', html: icon('kalem'), title: t('la.s.elYazisi'), onclick: function () { harfCiz(h[0]); } })])
      ]));
    });
    tablo.appendChild(gov); c.appendChild(el('div.la-tablo-kutu', null, [tablo]));
    c.appendChild(el('h3', { text: t('la.birlesme') }));
    c.appendChild(el('p.muted', { text: t('la.birlesmeAc') }));
    var anim = el('div.la-birlesme', { lang: 'ar', dir: 'rtl' }); c.appendChild(anim);
    birlesmeAnim(anim, ['ك', 'ت', 'ا', 'ب'], 'كتاب');
  }
  /* harflerin tek tek gelip birleşmesi (animasyon): ayrık → birleşik */
  function birlesmeAnim(kutu, harfler, kelime) {
    var i = 0;
    function adim() {
      if (!kutu.isConnected) return;
      kutu.innerHTML = '';
      var ust = el('div.la-birlesme-ayri'); harfler.slice(0, i).forEach(function (h) { ust.appendChild(el('span', { text: h })); });
      kutu.appendChild(ust);
      if (i >= harfler.length) { kutu.appendChild(el('div.la-birlesme-son', { text: kelime })); kutu.appendChild(el('div.la-okunus', { dir: 'ltr', text: K.okunus('كِتاب') })); i = 0; setTimeout(adim, 2600); return; }
      i++; setTimeout(adim, 700);
    }
    adim();
  }
  function harfCiz(h) {
    var tv = tuval(h, { w: 300, h: 220 }), sonuc = el('p');
    ui.modal({ title: t('la.s.elYazisi') + ' — ' + h, icon: 'kalem', body: el('div', null, [tv.el, sonuc]), buttons: [{ label: t('la.kontrol'), cls: 'primary', onClick: function () { var p = tv.puan(); sonuc.textContent = t('la.puan') + ': ' + p + '% — ' + (p >= 70 ? t('la.aferin') : t('la.tekrarDene')); if (p >= 70) K.gunlukEkle({ xp: 1 }); return false; } }, { label: t('fc.close'), cls: 'ghost' }] });
  }
  function cizimSayfa(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.cizimAc') }));
    var sev = K.profil().seviye || 'A1';
    var L = O.seviyeyeKadar(D.sozluk, sev).filter(function (x) { var n = H.harekesiz(x.ar); return n.length >= 2 && n.length <= 6 && n.indexOf(' ') < 0 && n.indexOf('/') < 0; });
    var i = Math.floor(Math.random() * L.length);
    var bilgi = el('div'), tv = tuval(H.harekesiz(L[i].ar)), sonuc = el('div.la-geri-bildirim');
    function ciz() { var x = L[i]; bilgi.innerHTML = ''; bilgi.appendChild(el('p.la-soru-ana', null, [x.em ? x.em + ' ' : '', K.anlam(x)])); bilgi.appendChild(el('p.la-okunus', { text: K.okunus(x.ar) })); bilgi.appendChild(K.ses.dugme(x.ar)); tv.hedef(H.harekesiz(x.ar)); sonuc.innerHTML = ''; }
    c.appendChild(bilgi); c.appendChild(tv.el); c.appendChild(sonuc);
    c.appendChild(el('div.fc-row', null, [
      el('button.btn.primary', { type: 'button', text: t('la.kontrol'), onclick: function () { var p = tv.puan(); sonuc.className = 'la-geri-bildirim ' + (p >= 65 ? 'ok' : 'hata'); sonuc.textContent = t('la.puan') + ': ' + p + '%'; K.gunlukEkle({ xp: p >= 65 ? 2 : 0, soru: 1, dogru: p >= 65 ? 1 : 0 }); } }),
      el('button.btn', { type: 'button', html: esc(t('la.sonraki')) + icon('ileri'), onclick: function () { i = Math.floor(Math.random() * L.length); ciz(); } })
    ]));
    ciz();
  }
  /* kelime yazma (ders içinden): klavye + el yazısı */
  function kelimeYaz(x) {
    var inp = el('input.la-yaz-kutu', { type: 'text', dir: 'rtl', lang: 'ar' }), sonuc = el('div');
    var body = el('div', null, [el('p.la-soru-ana', { text: K.anlam(x) }), K.ses.dugme(x.ar), inp, klavye(inp), sonuc]);
    ui.modal({ title: t('la.yazarakDene'), icon: 'kalem', body: body, cls: 'la-genis', buttons: [{ label: t('la.kontrol'), cls: 'primary', onClick: function () { var f = H.fark(x.ar, inp.value); sonuc.innerHTML = ''; sonuc.appendChild(K.calis.farkGoster(x.ar, inp.value, f.puan)); return false; } }, { label: t('fc.close'), cls: 'ghost' }] });
    setTimeout(function () { inp.focus(); }, 60);
  }
  /* WhatsApp tarzı mesaj yazma */
  var GOREV = [
    ['la.gorev.1', 'A1'], ['la.gorev.2', 'A1'], ['la.gorev.3', 'A2'], ['la.gorev.4', 'A2'], ['la.gorev.5', 'B1'], ['la.gorev.6', 'B1'], ['la.gorev.7', 'B2'], ['la.gorev.8', 'C1']
  ];
  function mesajSayfa(c) {
    c.appendChild(el('p.la-aciklama', { text: K.konusma.aiVar() ? t('la.mesajAc') : t('la.mesajCevrimdisi') }));
    var g = GOREV[Math.floor(Math.random() * GOREV.length)];
    var gorev = el('div.la-gorev', null, [K.rozet(g[1]), ' ', el('b', { text: t(g[0]) })]);
    c.appendChild(el('div.la-arac', null, [gorev, el('button.btn.small.ghost', { type: 'button', html: icon('dongu'), title: t('la.baskaGorev'), onclick: function () { K.render(); } })]));
    var akis = el('div.la-sohbet.whatsapp'); c.appendChild(akis);
    var inp = el('textarea.la-sohbet-giris', { rows: 2, dir: 'rtl', lang: 'ar', placeholder: t('la.mesajYaz') });
    var gon = el('button.btn.primary', { type: 'button', html: icon('ileri') });
    c.appendChild(el('div.la-sohbet-alt', null, [inp, klavyeDugme(inp), gon]));
    async function gonder() {
      var m = inp.value.trim(); if (!m) return; inp.value = '';
      var b = el('div.la-balon.ben', null, [el('div', { lang: 'ar', dir: 'rtl', text: m })]); akis.appendChild(b);
      if (K.konusma.aiVar()) {
        var bek = el('div.la-balon.ai.bekliyor', { text: '…' }); akis.appendChild(bek);
        try {
          var j = await K.konusma.yazDuzelt(m); bek.remove();
          if (j.duzelt && H.normal(j.duzelt) !== H.normal(m)) akis.appendChild(el('div.la-balon.duzelt', null, [el('b', { text: t('la.duzeltilmis') }), K.arSatir(j.duzelt, { kucuk: true }), K.calis.farkGoster(j.duzelt, m)]));
          if (j.aciklama) akis.appendChild(el('div.la-balon.duzelt', null, [el('p', { text: j.aciklama })]));
          if (j.dogal) akis.appendChild(el('div.la-balon.duzelt', null, [el('b', { text: t('la.dahaDogal') }), K.arSatir(j.dogal, { kucuk: true })]));
          if (j.cevap) akis.appendChild(el('div.la-balon.ai', null, [K.arSatir(j.cevap, { kucuk: true })]));
          K.gunlukEkle({ xp: 3 });
        } catch (e) { bek.textContent = t('la.aiHata', { e: e.message }); }
      } else {
        // çevrimdışı: sözlükte ve kalıplarda bulunmayan kelimeler işaretlenir, en yakın doğru yazım önerilir
        var bilinen = {}; D.sozluk.concat(D.cumle, D.kalip).forEach(function (x) { H.normal(x.ar).split(' ').forEach(function (w) { bilinen[w] = 1; }); });
        var kel = H.normal(m).split(' ').filter(Boolean), sonuc = el('div.la-balon.duzelt');
        var tanimsiz = kel.filter(function (w) { return !bilinen[w] && !bilinen[w.replace(/^(و|ب|ل|ال)/, '')]; });
        if (!tanimsiz.length) sonuc.appendChild(el('p', { text: t('la.mesajTamam') }));
        else {
          sonuc.appendChild(el('p', { text: t('la.mesajBilinmeyen') }));
          tanimsiz.forEach(function (w) {
            var en = null, ep = -1; Object.keys(bilinen).forEach(function (b2) { if (Math.abs(b2.length - w.length) > 2) return; var p = H.fark(b2, w).puan; if (p > ep) { ep = p; en = b2; } });
            sonuc.appendChild(el('div', { lang: 'ar', dir: 'rtl', text: w + (en && ep >= 60 ? '  →  ' + en + ' ?' : '') }));
          });
        }
        akis.appendChild(sonuc);
        K.gunlukEkle({ xp: 1 });
      }
      akis.scrollTop = akis.scrollHeight;
    }
    gon.addEventListener('click', gonder);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gonder(); } });
  }
  /* Arabizi: Suriyelilerin Latin harfle yazışmasını okuma alıştırması */
  function arabiziSayfa(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.arabiziAc') }));
    c.appendChild(el('div.la-cipler', null, [['3', 'ع'], ['7', 'ح'], ['2', 'ء / ق'], ['5', 'خ'], ['6', 'ط'], ['9', 'ص'], ["3'", 'غ'], ['sh', 'ش']].map(function (x) { return el('span.la-cip', { html: '<b>' + esc(x[0]) + '</b> = <span lang="ar">' + esc(x[1]) + '</span>' }); })));
    var L = O.karistir(D.cumle.concat(D.kalip), Math.random).slice(0, 10);
    var qs = L.map(function (x) {
      var sec = O.karistir([x].concat(O.karistir(D.cumle, Math.random).filter(function (y) { return y !== x; }).slice(0, 3)), Math.random);
      return { tur: 'arabizi', soru: 'q.arabizi', metin: O.arabizi(x.ar), secenek: sec.map(function (y) { return y.ar; }), secenekAr: true, dogru: sec.indexOf(x), ref: x.id, ses: x.ar };
    });
    var liste = el('div.la-ifade-liste');
    L.slice(0, 6).forEach(function (x) { liste.appendChild(el('div.la-ifade', null, [el('div.la-arabizi', { dir: 'ltr', text: O.arabizi(x.ar) }), K.arSatir(x.ar), el('div.la-anlam', { text: K.lang() === 'en' ? x.en : x.tr })])); });
    c.appendChild(el('div.fc-row', null, [el('button.btn.primary', { type: 'button', html: icon('hedef') + esc(t('la.arabiziSoru')), onclick: function () { K.calis.baslat({ baslik: t('la.s.arabizi'), sorular: qs }); } })]));
    c.appendChild(liste);
  }
  /* Çevirmen: Türkçe / İngilizce → İdlib ağzı (yapay zekâ) ; çevrimdışı: sözlük + kalıp eşleşmesi + NLLB (Fasih) */
  function ceviriSayfa(c) {
    c.appendChild(sectionTranslationPanel(ceviriBellegi, window.vscodeTranslation));
    c.appendChild(el('p.la-aciklama', { text: t('la.ceviriAc') }));
    var yon = el('select', null, [['tr-ar', 'la.cv.trAr'], ['ar-tr', 'la.cv.arTr'], ['en-ar', 'la.cv.enAr'], ['ar-en', 'la.cv.arEn']].map(function (x) { return el('option', { value: x[0], text: t(x[1]) }); }));
    var giris = el('textarea.la-ceviri-giris', { rows: 4, dir: 'auto' });
    var cikti = el('div.la-ceviri-cikti');
    var b = el('button.btn.primary', { type: 'button', html: icon('globe') + esc(t('la.cevir')) });
    c.appendChild(el('div.la-arac', null, [yon, b, klavyeDugme(giris)]));
    c.appendChild(giris); c.appendChild(cikti);
    b.addEventListener('click', async function () {
      var m = giris.value.trim(); if (!m) return;
      var y = yon.value.split('-'); cikti.innerHTML = '…'; b.disabled = true;
      try {
        if (K.konusma.aiVar()) {
          var s = await K.konusma.iste([{ role: 'user', text: (y[1] === 'ar' ? 'Translate into natural Syrian (Idlib) colloquial Arabic with full harakat. Then give a Modern Standard Arabic version and a transliteration. Reply ONLY JSON {"ar":"...","fusha":"...","not":"<usage note in ' + (K.lang() === 'en' ? 'English' : 'Turkish') + '>"}' : 'Translate this Syrian colloquial Arabic into ' + (y[1] === 'tr' ? 'Turkish' : 'English') + ' naturally; explain dialect words. Reply ONLY JSON {"ceviri":"...","not":"..."}') + '\n\n' + m }], K.konusma.sistem(''), 0.2);
          var j = K.konusma.jsonAl(s) || {};
          cikti.innerHTML = '';
          if (j.ar) { cikti.appendChild(K.arSatir(j.ar, { buyuk: true })); if (j.fusha) cikti.appendChild(el('p', null, [el('b', { text: t('la.k.fusha') + ': ' }), el('span', { lang: 'ar', dir: 'rtl', text: j.fusha })])); }
          if (j.ceviri) cikti.appendChild(el('p.la-soru-ana', { text: j.ceviri }));
          if (j.not) cikti.appendChild(el('p.muted', { text: j.not }));
          if (!j.ar && !j.ceviri) cikti.appendChild(el('p', { text: s }));
        } else {
          cikti.innerHTML = '';
          var es = cevrimdisiBul(m, y[0]);
          if (es.length) { cikti.appendChild(el('h4', { text: t('la.cv.arsivden') })); es.forEach(function (x) { cikti.appendChild(el('div.la-ornek', null, [K.arSatir(x.ar, { kucuk: true }), K.anlamSatir(x)])); }); }
          if (window.FCYZ && FCYZ.available()) {
            try { var r = await FCYZ.translate(m, y[0], y[1], { memory: ceviriBellegi(), domain: 'genel' }); cikti.appendChild(el('h4', { text: t('la.cv.makine') })); cikti.appendChild(el('p', { dir: 'auto', text: r.text })); cikti.appendChild(el('p.muted', { text: t('la.cv.fasihNot') })); } catch (e) { }
          }
          if (!cikti.childNodes.length) cikti.appendChild(el('p.muted', { text: t('la.cv.yok') }));
        }
      } catch (e) { cikti.textContent = t('la.aiHata', { e: e.message }); }
      b.disabled = false;
    });
  }
  /* Çeviri belleği / terim sözlüğü (ortak çekirdek FCYZ.translate memory: [tr, en, ar] üçlüleri): havacılık ve teknik terimler KORUNUR,
     yanına günlük konuşma ve resmi ilişkiler (selamlaşma, nezaket, aile, çarşı, misafirlik, resmî daire, dilekçe, randevu, taziye, tebrik,
     hitap ve unvanlar) ile arşivdeki kalıp ve cümleler eklenir. Arapça taraf İdlib ağzıdır: birebir eşleşen ifade ağız biçimiyle döner. */
  var BELLEK = null;
  var BELLEK_KAT = ['havacilik', 'teknik', 'is', 'selam', 'ifade', 'zamir', 'soru', 'aile', 'insan', 'carsi', 'ev', 'mutfak', 'yemek', 'sehir', 'ulasim', 'saglik', 'duygu', 'zaman', 'resmi', 'din', 'medya', 'giysi', 'okul'];
  function ceviriBellegi() {
    if (BELLEK) return BELLEK;
    var ilk = function (s) { return String(s || '').split(/[,;(]/)[0].replace(/\?.*$/, function (x) { return x.indexOf('?') === 0 ? '?' : ''; }).trim(); };
    var gor = {}, out = [];
    function ekle(tr, en, ar) { tr = ilk(tr); en = ilk(en); ar = String(ar || '').split(' / ')[0].trim(); if (!tr || !en || !ar || ar.indexOf('...') >= 0 || gor[tr]) return; gor[tr] = 1; out.push([tr, en, ar]); }
    D.sozluk.forEach(function (x) { if (BELLEK_KAT.indexOf(x.kat) >= 0) ekle(x.tr, x.en, x.ar); });
    D.kalip.concat(D.cumle).forEach(function (x) { ekle(x.tr, x.en, x.ar); });
    D.diyalog.forEach(function (b) { b.sat.forEach(function (x) { ekle(x.tr, x.en, x.ar); }); });
    BELLEK = out; return out;
  }
  function cevrimdisiBul(m, dil) {
    var L = D.sozluk.concat(D.cumle, D.kalip, D.atasozu, D.deyim);
    if (dil === 'ar') { var n = H.normal(m); return L.filter(function (x) { var a = H.normal(x.ar); return a === n || (n.length > 3 && a.indexOf(n) >= 0) || (a.length > 3 && n.indexOf(a) >= 0); }).slice(0, 12); }
    var q = m.toLocaleLowerCase('tr'), kel = q.split(/\s+/).filter(function (w) { return w.length > 2; });
    return L.map(function (x) { var s = ((dil === 'en' ? x.en : x.tr) || '').toLocaleLowerCase('tr'); var p = s === q ? 100 : kel.filter(function (w) { return s.indexOf(w) >= 0; }).length; return [p, x]; }).filter(function (p) { return p[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 12).map(function (p) { return p[1]; });
  }

  K.yazma = { ceviriBellegi: ceviriBellegi, klavye: klavye, klavyeDugme: klavyeDugme, tuval: tuval, kelimeYaz: kelimeYaz, arabiziSayfa: arabiziSayfa };
})();
