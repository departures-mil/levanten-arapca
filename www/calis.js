/* Levanten Arapça — çalışma: soru oynatıcı (çoktan seçmeli, dinleme, sıralama, boşluk, eşleştirme, dikte, yazma, konuşma),
   ders akışı (kelimeler → dilbilgisi → diyalog → alıştırma → mini sınav → "Bugün ne öğrendim?"), aralıklı tekrar, hata defteri,
   Alıştırmalar, Sınavlar (seviye tespiti, seviye sınavları, sertifikalar) ve İlerleme sayfaları. */
(function () {
  'use strict';
  var K = window.AC, ui = FC.ui, el = ui.el, esc = ui.esc, icon = ui.icon, t = K.t, H = K.H, O = K.O, D = K.D;

  function onDakikaKart(c) {
    var tamam = K.gunluk().onDakika > 0;
    c.appendChild(el('section.card.la-on-dakika', null, [
      el('h3.card-title', { html: icon('hedef') + esc(t('la.onDakika.baslik')) }),
      el('p.muted', { text: t(tamam ? 'la.onDakika.tamam' : 'la.onDakika.ac') }),
      el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t(tamam ? 'la.onDakika.yeniden' : 'la.basla')),
        onclick: onDakikaBaslat })
    ]));
  }

  function onDakikaBaslat() {
    var sev = O.SEV.includes(K.profil().seviye) ? K.profil().seviye : 'A1';
    var sec = { rnd: Math.random, dil: K.lang() };
    var sozluk = O.seviyeyeKadar(D.sozluk, sev), cumleler = O.seviyeyeKadar(D.cumle, sev);
    function oge(ref) { return K.oge(ref) || K.kayit(ref); }
    function soru(x, tur, bolum) {
      if (!x || !x.ar || !x.tr) return null;
      var kelime = /^(so|n:)/.test(x.id);
      var q = kelime
        ? O.kelimeSoru(/^(anlam|arapca|dinle|okunus|fusha|yaz|dikte)$/.test(tur) ? tur : 'anlam', x, sozluk, sec)
        : O.cumleSoru(/^(cumle|cumleDinle|sirala|bosluk|dikte)$/.test(tur) ? tur : 'cumle', x, cumleler, sec);
      if (!q) return null;
      if (q.ar || q.metin) delete q.ses;
      q.bolum = bolum;
      return q;
    }
    var tekrar = O.vadesiGelen(K.kartlar()).map(function (k) { return oge(k.ref); })
      .filter(function (x) { return x && x.ar && x.tr; }).slice(0, 6);
    if (!tekrar.length) tekrar = O.karistir(sozluk, Math.random).slice(0, 4);
    var qs = tekrar.map(function (x) { return soru(x, '', 'la.s.tekrar'); });
    var hatalar = K.kayitlar('h:').filter(function (h) { return !h.cozuldu; }).sort(function (a, b) {
      return String(b.son || b.updatedAt || '').localeCompare(String(a.son || a.updatedAt || ''));
    });
    var refs = new Set();
    for (var i = 0; i < hatalar.length && refs.size < 3; i++) {
      var h = hatalar[i];
      if (refs.has(h.ref)) continue;
      var q = h.tur === 'anlama' ? anlamaHatasi(h.ref) : soru(oge(h.ref), h.tur, 'la.onDakika.hata');
      if (q) { qs.push(q); refs.add(h.ref); }
    }
    var gun = Math.floor(Date.parse(K.bugun()) / 86400000);
    [0, 1].forEach(function (i) {
      var x = cumleler[(gun * 2 + i) % cumleler.length];
      var q = O.cumleSoru('cumleDinle', x, cumleler, sec);
      q.bolum = 'la.onDakika.dinle';
      qs.push(q);
    });
    var baslik = t('la.onDakika.baslik');
    baslat({ baslik: baslik, sorular: qs, yerel: true, bitince: function (r) {
      K.gunlukEkle({ onDakika: 1 });
      sonucEkrani(Object.assign(r, { baslik: baslik }));
    } });
  }

  function anlamaHatasi(ref) {
    var parcalar = ref.split('#'), b = K.oge(parcalar[0]);
    var s = b && b.soru && b.soru[parcalar[1]];
    if (!s) return null;
    var sec = O.karistir([s.d].concat(s.y), Math.random);
    return { tur: 'anlama', soru: 'q.anlama', metin: s.s, secenek: sec, dogru: sec.indexOf(s.d), ref: ref, bolum: 'la.onDakika.hata' };
  }

  /* ---------------- soru oynatıcı ---------------- */
  /* o: {baslik, sorular, bitince(sonuc), sinav:bool (Neden düğmesi yalnız cevaptan sonra), hata:true} */
  function baslat(o) {
    var c = document.getElementById('content');
    var qs = o.sorular || [], i = 0, dogru = 0, cevaplar = [];
    if (!qs.length) { ui.toast(t('la.bulunamadi'), 'warn'); return; }
    function ciz() {
      K.ses.durdur();
      c.innerHTML = '';
      var q = qs[i];
      var ust = el('div.la-arac', null, [K.geriDugme(function () { if (o.geri) o.geri(); else K.render(); }), el('b', { text: o.baslik || t('la.nav.alistirma') }), el('span.la-sayac', { text: (i + 1) + ' / ' + qs.length })]);
      if (q.bolum) ust.appendChild(el('span.la-adim.simdi', { text: t(q.bolum) }));
      c.appendChild(ust);
      c.appendChild(el('div.la-ilerleme-cubuk', null, [el('span', { style: 'width:' + Math.round(i / qs.length * 100) + '%' })]));
      var kart = el('section.card.la-soru');
      kart.appendChild(el('p.la-soru-metin', { text: t(q.soru) }));
      if (q.ar) kart.appendChild(K.arSatir(q.ar, { buyuk: true, ses: !!q.ses && q.tur !== 'bosluk' && q.tur !== 'sirala' }));
      if (q.metin) kart.appendChild(el('p.la-soru-ana', { text: q.metin }));
      var cev = el('div.la-cevap'); kart.appendChild(cev);
      function sesCal(hiz) { return K.ses.cal(q.ses, { hiz: hiz, yerel: !!o.yerel, sessiz: !!o.yerel }); }
      if (q.ses && !q.ar) {
        var durum = el('p.muted', { role: 'status' });
        var sb, yb;
        async function dinlet(hiz) {
          sb.disabled = yb.disabled = true;
          var ok = await sesCal(hiz);
          sb.disabled = yb.disabled = false;
          if (!o.yerel || !kart.isConnected) return;
          if (!ok && cev.hidden) {
            durum.textContent = t('la.onDakika.sesYok');
            kart.insertBefore(K.arSatir(q.ses, { buyuk: true, ses: false }), cev);
          }
          cev.hidden = false;
        }
        sb = el('button.btn.la-buyuk-ses', { type: 'button', html: icon('hoparlor') + esc(t('la.ses.dinle')), onclick: function () { dinlet(); } });
        yb = el('button.btn.ghost', { type: 'button', text: t('la.ses.yavas'), onclick: function () { dinlet(0.7); } });
        kart.insertBefore(el('div.la-orta', null, [sb, yb, durum]), cev);
        if (o.yerel) cev.hidden = true;
        else setTimeout(function () { if (kart.isConnected) sesCal(); }, 250);
      }
      var geri = el('div.la-geri-bildirim'); kart.appendChild(geri);
      var alt = el('div.la-soru-alt'); kart.appendChild(alt);
      c.appendChild(kart);
      var bitti = false;
      function sonuc(dogruMu, verilen, ek) {
        if (bitti) return; bitti = true;
        cevaplar.push({ q: q, dogru: dogruMu, verilen: verilen });
        if (dogruMu) { dogru++; K.hataDogru(q); } else K.hataEkle(q, verilen);
        if (q.ref && String(q.ref).indexOf(',') < 0) K.kartPuanla(q.ref, dogruMu ? 4 : 1);
        K.gunlukEkle({ soru: 1, dogru: dogruMu ? 1 : 0, xp: dogruMu ? 2 : 0 });
        geri.className = 'la-geri-bildirim ' + (dogruMu ? 'ok' : 'hata');
        geri.innerHTML = '';
        geri.appendChild(el('b', { html: icon(dogruMu ? 'check' : 'x') + esc(t(dogruMu ? 'la.dogru' : 'la.yanlis')) }));
        if (!dogruMu) geri.appendChild(el('div', null, [el('span', { text: t('la.dogruCevap') + ' ' }), dogruGoster(q)]));
        if (ek) geri.appendChild(ek);
        alt.innerHTML = '';
        if (!o.yerel) alt.appendChild(el('button.btn.ghost', { type: 'button', html: icon('info') + esc(t('la.neden')), onclick: function () { neden(q, verilen, dogruMu); } }));
        if (q.ses) alt.appendChild(el('button.btn.ghost', { type: 'button', html: icon('hoparlor') + esc(t('la.ses.dinle')), onclick: function () { sesCal(); } }));
        var ileri = el('button.btn.primary', { type: 'button', html: esc(i + 1 < qs.length ? t('la.sonraki') : t('la.bitir')) + icon('ileri'), onclick: function () { i++; if (i < qs.length) ciz(); else bitir(); } });
        alt.appendChild(ileri); ileri.focus();
        if (!o.yerel && dogruMu && q.ses && K.ayar().dogrudaCal !== false && !/dinle|dikte/.test(q.tur)) K.ses.cal(q.ses, { sessiz: true });
      }
      if (q.secenek) {
        var g = el('div.la-secenekler' + (q.secenekAr ? '.ar' : ''));
        q.secenek.forEach(function (s, j) {
          var b = el('button.la-secenek', q.secenekAr ? { type: 'button', lang: 'ar', dir: 'rtl' } : { type: 'button', dir: q.ltr ? 'ltr' : 'auto' }, [el('span.la-tus', { text: String(j + 1) }), el('span', { text: q.secenekAr ? K.arMetin(s) : s })]);
          b.addEventListener('click', function () {
            if (bitti || cev.hidden) return;
            var ok = j === q.dogru;
            b.classList.add(ok ? 'dogru' : 'yanlis'); if (!ok) g.children[q.dogru].classList.add('dogru');
            sonuc(ok, s);
          });
          g.appendChild(b);
        });
        cev.appendChild(g);
        klavye(function (n) { if (g.children[n - 1]) g.children[n - 1].click(); });
      } else if (q.tur === 'sirala') {
        var secilen = [], hedef = el('div.la-sira-hedef', { lang: 'ar', dir: 'rtl' }), kaynak = el('div.la-sira-kaynak', { lang: 'ar', dir: 'rtl' });
        function sc() {
          hedef.innerHTML = ''; kaynak.innerHTML = '';
          secilen.forEach(function (w, j) { hedef.appendChild(el('button.la-cip.secili', { type: 'button', text: w.w, onclick: function () { if (bitti) return; secilen.splice(j, 1); w.kul = false; sc(); } })); });
          parcalar.forEach(function (w) { if (!w.kul) kaynak.appendChild(el('button.la-cip', { type: 'button', text: w.w, onclick: function () { if (bitti) return; w.kul = true; secilen.push(w); sc(); } })); });
        }
        var parcalar = q.parcalar.map(function (w) { return { w: w, kul: false }; });
        sc();
        cev.appendChild(hedef); cev.appendChild(kaynak);
        cev.appendChild(el('button.btn.primary', { type: 'button', text: t('la.kontrol'), onclick: function () { var v = secilen.map(function (w) { return w.w; }).join(' '); sonuc(O.denetle(q, v).dogru, v); } }));
      } else if (q.tur === 'eslestir') {
        var sol = el('div.la-esles-sutun'), sag = el('div.la-esles-sutun'), aktif = null, eslesen = 0, hata = 0;
        q.sol.forEach(function (a) { sol.appendChild(el('button.la-esles', { type: 'button', lang: 'ar', dir: 'rtl', text: K.arMetin(a), 'data-v': a, onclick: function (e) { if (bitti) return; K.ses.cal(a, { sessiz: true }); [].forEach.call(sol.children, function (x) { x.classList.remove('secili'); }); aktif = e.currentTarget; aktif.classList.add('secili'); } })); });
        q.sag.forEach(function (b) { sag.appendChild(el('button.la-esles', { type: 'button', text: b, onclick: function (e) {
          if (bitti || !aktif) return; var b2 = e.currentTarget;
          var ok = q.cift.some(function (p) { return p[0] === aktif.dataset.v && p[1] === b; });
          if (ok) { aktif.classList.add('tamam'); b2.classList.add('tamam'); aktif.disabled = b2.disabled = true; aktif = null; eslesen++; if (eslesen === q.cift.length) sonuc(hata === 0, ''); }
          else { hata++; b2.classList.add('yanlis'); setTimeout(function () { b2.classList.remove('yanlis'); }, 600); }
        } })); });
        cev.appendChild(el('div.la-esles-kutu', null, [sol, sag]));
      } else {
        // yazılı (dikte, yaz) ya da sözlü (konus) cevap
        if (q.tur === 'konus') {
          var kd = el('div.la-orta');
          var kb = el('button.btn.primary.la-mikrofon', { type: 'button', html: icon('mikrofon') + esc(t('la.konusBasla')) });
          var kayit = null, durumY = el('p.muted');
          kb.addEventListener('click', async function () {
            if (bitti) return;
            if (!K.ses.taniVar()) { durumY.textContent = t('la.taniYok'); return; }
            if (!kayit) { try { kayit = await K.ses.kayitBaslat(); kb.innerHTML = icon('dur') + esc(t('la.konusBitir')); kb.classList.add('kayitta'); } catch (e) { durumY.textContent = t('la.mikrofonYok'); } return; }
            kb.disabled = true; kb.classList.remove('kayitta'); durumY.textContent = t('la.dinleniyor');
            try {
              var k = await kayit.durdur(); kayit = null; var r = await K.ses.tani(k);
              var d2 = O.denetle(q, r.metin);
              sonuc(d2.dogru, r.metin, farkGoster(q.dogru, r.metin, d2.puan, k.url));
            } catch (e) { durumY.textContent = String(e.kod === 'TANI_YOK' ? t('la.taniYok') : e.message); kb.disabled = false; kb.innerHTML = icon('mikrofon') + esc(t('la.konusBasla')); kayit = null; }
          });
          kd.appendChild(kb); cev.appendChild(kd); cev.appendChild(durumY);
          if (q.ipucu) cev.appendChild(el('p.muted', { text: q.ipucu }));
          cev.appendChild(el('button.btn.small.ghost', { type: 'button', text: t('la.atla'), onclick: function () { sonuc(false, ''); } }));
        } else {
          var inp = el('input.la-yaz-kutu', { type: 'text', dir: 'rtl', lang: 'ar', autocomplete: 'off', spellcheck: 'false' });
          cev.appendChild(inp);
          if (K.yazma) cev.appendChild(K.yazma.klavye(inp));
          if (q.ipucu && q.tur !== 'dikte') cev.appendChild(el('p.muted', { dir: 'ltr', text: t('la.ipucu') + ': ' + q.ipucu }));
          var kont = el('button.btn.primary', { type: 'button', text: t('la.kontrol'), onclick: function () { var d3 = O.denetle(q, inp.value); sonuc(d3.dogru, inp.value, farkGoster(q.dogru, inp.value, d3.puan)); } });
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !bitti) kont.click(); });
          cev.appendChild(kont);
          setTimeout(function () { inp.focus(); }, 50);
        }
      }
    }
    function bitir() {
      var puan = Math.round(dogru / qs.length * 100);
      K.gunlukEkle({ xp: 5 + Math.round(puan / 10) });
      if (o.bitince) { o.bitince({ puan: puan, dogru: dogru, toplam: qs.length, cevaplar: cevaplar }); return; }
      sonucEkrani({ baslik: o.baslik, puan: puan, dogru: dogru, toplam: qs.length, cevaplar: cevaplar, tekrar: function () { baslat(o); } });
    }
    ciz();
  }
  var klavyeF = null;
  function klavye(f) { klavyeF = f; }
  document.addEventListener('keydown', function (e) { if (!klavyeF || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return; var n = +e.key; if (n >= 1 && n <= 4) klavyeF(n); });
  function dogruGoster(q) {
    if (typeof q.dogru === 'number') return el('b', q.secenekAr ? { lang: 'ar', dir: 'rtl', text: K.arMetin(q.secenek[q.dogru]) } : { text: q.secenek[q.dogru] });
    if (q.cift) return el('span', { text: q.cift.map(function (p) { return H.harekesiz(p[0]) + ' = ' + p[1]; }).join(' · ') });
    return el('b', { lang: 'ar', dir: 'rtl', text: K.arMetin(q.dogru) });
  }
  /* harf harf fark: doğru harfler yeşil, yanlış/eksik kırmızı */
  function farkGoster(hedef, verilen, puan, kayitUrl) {
    var f = H.fark(hedef, verilen || '');
    var k = el('div.la-fark');
    k.appendChild(el('div.la-fark-puan', { text: t('la.puan') + ': ' + (puan != null ? puan : f.puan) + '%' }));
    var sat = el('div.la-fark-harf', { lang: 'ar', dir: 'rtl' });
    f.parca.forEach(function (p) { sat.appendChild(el('span.' + p.durum, { text: p.h || p.s || '', title: p.durum === 'yanlis' ? (p.s + ' → ' + p.h) : p.durum })); });
    k.appendChild(sat);
    if (verilen) k.appendChild(el('div.muted', { lang: 'ar', dir: 'rtl', text: t('la.sizinki') + ': ' + verilen }));
    var yanlisH = f.parca.filter(function (p) { return p.durum !== 'dogru' && p.h && p.h !== ' '; }).map(function (p) { return p.h; });
    var zor = yanlisH.filter(function (h) { return 'عحخغقطضصظذث'.indexOf(h) >= 0; });
    if (zor.length) k.appendChild(el('p.la-ipucu', { text: t('la.zorHarf', { h: zor.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(' ') }) }));
    if (kayitUrl) { var a = new Audio(kayitUrl); k.appendChild(el('div.fc-row', null, [el('button.btn.small.ghost', { type: 'button', html: icon('oynat') + esc(t('la.kendiSesin')), onclick: function () { a.play(); } }), el('button.btn.small.ghost', { type: 'button', html: icon('hoparlor') + esc(t('la.dogruSes')), onclick: function () { K.ses.cal(hedef); } })])); }
    return k;
  }
  /* "Neden?" — cevabın neden doğru/yanlış olduğunu anlatır (yerleşik açıklama; yapay zekâ varsa ayrıntılı) */
  function neden(q, verilen, dogruMu) {
    var body = el('div');
    var x = K.oge(q.ref) || K.kayit(q.ref);
    if (x) {
      body.appendChild(K.arSatir(x.ar, { buyuk: true }));
      body.appendChild(K.anlamSatir(x));
      if (x.fu) body.appendChild(el('p', null, [el('b', { text: t('la.k.fusha') + ': ' }), el('span', { lang: 'ar', dir: 'rtl', text: x.fu })]));
      if (x.not) body.appendChild(el('p.muted', { text: x.not }));
      if (x.acTr) body.appendChild(el('p', { text: K.lang() === 'en' ? (x.acEn || x.acTr) : x.acTr }));
    }
    body.appendChild(el('p.la-aciklama', { text: t('la.neden.' + q.tur, { v: verilen || '—' }) }));
    if (!dogruMu && verilen && typeof verilen === 'string') {
      var v = D.sozluk.filter(function (y) { return y.ar === verilen || y.tr === verilen || y.en === verilen; })[0];
      if (v) body.appendChild(el('p', null, [el('b', { text: t('la.sizinSecim') + ' ' }), el('span', { lang: 'ar', dir: 'rtl', text: K.arMetin(v.ar) }), el('span', { text: ' = ' + K.anlam(v) })]));
    }
    var m = ui.modal({ title: t('la.neden'), icon: 'info', body: body, cls: 'la-genis', buttons: K.konusma && K.konusma.aiVar() ? [{ label: t('la.aiAcikla'), cls: 'ghost', icon: 'sparkles', onClick: function (close, b) { K.konusma.nedenAi(q, verilen, body, b); return false; } }, { label: t('fc.ok'), cls: 'primary' }] : null });
    return m;
  }
  function sonucEkrani(r) {
    var c = document.getElementById('content'); c.innerHTML = '';
    var k = el('section.card.la-sonuc');
    k.appendChild(el('div.la-halka.buyuk', { style: '--p:' + r.puan }, [el('b', { text: r.puan + '%' }), el('span', { text: r.dogru + ' / ' + r.toplam })]));
    k.appendChild(el('h2', { text: r.puan >= 90 ? t('la.mukemmel') : r.puan >= 70 ? t('la.aferin') : r.puan >= 50 ? t('la.iyiGidiyor') : t('la.tekrarEt') }));
    var yanlislar = (r.cevaplar || []).filter(function (x) { return !x.dogru; });
    if (yanlislar.length) {
      k.appendChild(el('h4', { text: t('la.yanlislar') }));
      yanlislar.forEach(function (x) { k.appendChild(el('div.la-yanlis-satir', null, [x.q.ar ? el('span', { lang: 'ar', dir: 'rtl', text: K.arMetin(x.q.ar) }) : el('span', { text: x.q.metin || '' }), el('span', { text: ' → ' }), dogruGoster(x.q)])); });
    }
    var row = el('div.fc-row');
    if (r.tekrar) row.appendChild(el('button.btn', { type: 'button', html: icon('dongu') + esc(t('la.tekrarDene')), onclick: r.tekrar }));
    if (yanlislar.length) row.appendChild(el('button.btn', { type: 'button', html: icon('defter') + esc(t('la.hataDefteri')), onclick: function () { K.go('alistirma', 'hata'); } }));
    row.appendChild(el('button.btn.primary', { type: 'button', text: t('la.devam'), onclick: r.devam || function () { K.render(); } }));
    if (r.ek) r.ek.forEach(function (b) { row.appendChild(b); });
    k.appendChild(row);
    c.appendChild(k);
  }

  /* ---------------- ders akışı ---------------- */
  function ders(d) {
    var c = document.getElementById('content');
    var adim = 0;
    var cumleler = d.cumle.map(K.oge).filter(Boolean);
    var dil = d.dil && K.oge(d.dil), dya = d.diyalog && K.oge(d.diyalog);
    var ADIM = ['kelime', 'cumle', 'dilbilgisi', 'diyalog', 'alistirma', 'sinav'].filter(function (a) { return a !== 'cumle' || cumleler.length; }).filter(function (a) { return a !== 'dilbilgisi' || dil; }).filter(function (a) { return a !== 'diyalog' || dya; });
    var kartNo = 0, sonuclar = {};
    function ust() {
      c.innerHTML = '';
      c.appendChild(el('div.la-arac', null, [K.geriDugme(function () { K.go('ders', d.sev); }), K.rozet(d.sev), el('b', { text: K.katAd(d.kat) + (d.sira > 1 ? ' ' + d.sira : '') })]));
      var ad = el('div.la-adimlar');
      ADIM.forEach(function (a, i) { ad.appendChild(el('span.la-adim' + (i < adim ? '.tamam' : i === adim ? '.simdi' : ''), { text: (i + 1) + '. ' + t('la.adim.' + a) })); });
      c.appendChild(ad);
    }
    function ileri() { adim++; if (adim < ADIM.length) ciz(); else bitir(); }
    function ciz() {
      ust();
      var a = ADIM[adim];
      if (a === 'kelime') {
        var x = d.kelime[kartNo];
        var k = el('section.card.la-flash');
        if (x.em) k.appendChild(el('div.la-emoji-buyuk', { text: x.em }));
        k.appendChild(K.arSatir(x.ar, { buyuk: true, dongu: true }));
        k.appendChild(K.anlamSatir(x));
        if (x.fu && H.harekesiz(x.fu) !== H.harekesiz(x.ar)) k.appendChild(el('p.muted', null, [t('la.k.fusha') + ': ', el('span', { lang: 'ar', dir: 'rtl', text: x.fu })]));
        if (x.not) k.appendChild(el('p.la-ipucu', { text: x.not }));
        if (x.bol) k.appendChild(el('p.muted', { text: t('la.k.bolge') + ': ' + x.bol.replace(/;/g, ' · ') }));
        k.appendChild(el('div.la-sayac', { text: (kartNo + 1) + ' / ' + d.kelime.length }));
        var row = el('div.fc-row.la-orta');
        row.appendChild(el('button.btn.ghost', { type: 'button', html: icon('geri'), disabled: kartNo === 0, onclick: function () { kartNo--; ciz(); } }));
        row.appendChild(el('button.btn.ghost', { type: 'button', html: icon('mikrofon') + esc(t('la.soyle')), onclick: function () { K.konusma.telaffuz(x.ar); } }));
        row.appendChild(el('button.btn.ghost', { type: 'button', html: icon('kalem') + esc(t('la.yazarakDene')), onclick: function () { K.yazma.kelimeYaz(x); } }));
        row.appendChild(el('button.btn.primary', { type: 'button', html: esc(kartNo + 1 < d.kelime.length ? t('la.sonraki') : t('la.devam')) + icon('ileri'), onclick: function () { K.kartEkle(x.id, true); if (kartNo + 1 < d.kelime.length) { kartNo++; ciz(); } else ileri(); } }));
        k.appendChild(row);
        c.appendChild(k);
        setTimeout(function () { K.ses.cal(x.ar, { sessiz: true }); }, 200);
        K.gunlukEkle({ yeni: 1, xp: 1, ogrenilen: [x.id] });
      } else if (a === 'cumle') {
        var k2 = el('section.card');
        k2.appendChild(el('h3', { text: t('la.adim.cumle') }));
        cumleler.forEach(function (s) { k2.appendChild(el('div.la-ornek', null, [K.arSatir(s.ar, { cozumleTek: true }), K.anlamSatir(s)])); });
        k2.appendChild(el('div.fc-row', null, [el('button.btn', { type: 'button', html: icon('oynat') + esc(t('la.hepsiniDinle')), onclick: function () { K.ses.sirali(cumleler.map(function (s) { return s.ar; })); } }), el('button.btn.primary', { type: 'button', text: t('la.devam'), onclick: ileri })]));
        c.appendChild(k2);
      } else if (a === 'dilbilgisi' || a === 'diyalog') {
        var b = a === 'dilbilgisi' ? dil : dya;
        var kutu = el('div'); c.appendChild(kutu);
        K.metinAc(kutu, b);
        kutu.firstChild.remove();   // metinAc'ın geri düğmesi bu akışta yok
        c.appendChild(el('div.fc-row', null, [el('button.btn.primary', { type: 'button', text: t('la.devam'), onclick: function () { K.yaz({ id: 'o:' + b.id, at: K.now() }, true); ileri(); } })]));
      } else if (a === 'alistirma' || a === 'sinav') {
        var hedef = d.kelime.slice();
        var mini = { sozluk: d.kelime.concat(O.seviyede(D.sozluk, d.sev).slice(0, 60)), cumle: cumleler.length ? cumleler : O.seviyede(D.cumle, d.sev), kalip: [], atasozu: [], deyim: [] };
        var tur = a === 'alistirma' ? ['anlam', 'arapca', 'dinle', 'okunus', 'eslestir', 'cumle', 'sirala'] : ['anlam', 'arapca', 'dinle', 'dikte', 'yaz', 'bosluk', 'konus'];
        if (a === 'sinav' && !K.ses.taniVar()) tur = tur.filter(function (x) { return x !== 'konus'; });
        var qs = O.alistirma(mini, { n: a === 'alistirma' ? 10 : 8, tur: tur, sev: 'C2', hedef: O.karistir(hedef, Math.random), dil: K.lang() });
        baslat({ baslik: t('la.adim.' + a), sorular: qs, geri: function () { K.go('ders', d.sev); }, bitince: function (r) { sonuclar[a] = r.puan; ileri(); } });
      }
    }
    function bitir() {
      var puan = sonuclar.sinav != null ? sonuclar.sinav : sonuclar.alistirma || 0;
      K.yaz({ id: 'd:' + d.id, puan: puan, at: K.now() });
      d.kelime.forEach(function (x) { K.kartEkle(x.id, true); });
      K.gunlukEkle({ xp: 10 });
      sonucEkrani({ baslik: t('la.dersBitti'), puan: puan, dogru: Math.round(puan / 100 * 8), toplam: 8, cevaplar: [],
        ek: [el('button.btn', { type: 'button', html: icon('pdf') + esc(t('la.bugunOzet')), onclick: function () { K.belge.gunlukOzet(d); } })],
        devam: function () { K.go('ders', d.sev); } });
      K.renderNav();
    }
    ciz();
  }

  /* okuma/diyalog anlama soruları (bloğa bağlı ?soru satırları) */
  function anlama(b) {
    var qs = b.soru.map(function (s, i) { var sec = O.karistir([s.d].concat(s.y), Math.random); return { tur: 'anlama', soru: 'q.anlama', metin: s.s, secenek: sec, dogru: sec.indexOf(s.d), ref: b.id + '#' + i }; });
    baslat({ baslik: t('la.anlamaSorulari'), sorular: qs, bitince: function (r) { K.yaz({ id: 'o:' + b.id, at: K.now(), puan: r.puan }, true); sonucEkrani({ baslik: '', puan: r.puan, dogru: r.dogru, toplam: r.toplam, cevaplar: r.cevaplar }); } });
  }

  /* ---------------- Alıştırmalar sayfası ---------------- */
  var TURLER = [['anlam', 'sozluk'], ['arapca', 'sozluk'], ['dinle', 'kulak'], ['okunus', 'type'], ['fusha', 'book'], ['cumle', 'sohbet'], ['cumleDinle', 'kulak'], ['sirala', 'menu'], ['bosluk', 'kalem'], ['eslestir', 'kok'], ['dikte', 'kalem'], ['yaz', 'kalem'], ['atasozu', 'yildiz'], ['konus', 'mikrofon']];
  K.sayfa.alistirma = function (c) {
    var sek = K.alt() || 'karisik';
    c.appendChild(K.sekmeler([{ id: 'karisik', ad: t('la.s.karisik'), icon: 'hedef' }, { id: 'tekrar', ad: t('la.s.tekrar'), icon: 'dongu' }, { id: 'hata', ad: t('la.s.hata'), icon: 'defter' }], sek, function (s) { K.go('alistirma', s); }));
    if (sek === 'tekrar') return tekrarSayfa(c);
    if (sek === 'hata') return hataSayfa(c);
    var sev = K.profil().seviye || 'A1', kat = '', n = 10, secili = {};
    var kSec = el('select', null, [el('option', { value: '', text: t('la.tumKonular') })].concat(Object.keys(D.kat).map(function (k) { return el('option', { value: k, text: (D.kat[k].emoji || '') + ' ' + K.katAd(k) }); })));
    kSec.addEventListener('change', function () { kat = kSec.value; });
    var nSec = el('select', null, [5, 10, 20, 30, 50].map(function (x) { var o = el('option', { value: x, text: t('la.soruSay', { n: x }) }); if (x === 10) o.selected = true; return o; }));
    nSec.addEventListener('change', function () { n = +nSec.value; });
    var yalniz = el('input', { type: 'checkbox' });
    c.appendChild(el('div.la-arac', null, [K.seviyeSec(sev, function (v) { sev = v; }), kSec, nSec, el('label.check', null, [yalniz, el('span', { text: t('la.yalnizSeviye') })])]));
    var grid = el('div.la-tur-grid');
    TURLER.forEach(function (x) {
      var b = el('button.la-tur', { type: 'button', html: icon(x[1]) + '<b>' + esc(t('la.tur.' + x[0])) + '</b><small>' + esc(t('la.turM.' + x[0])) + '</small>' });
      b.addEventListener('click', function () { secili[x[0]] = !secili[x[0]]; b.classList.toggle('secili', !!secili[x[0]]); });
      grid.appendChild(b);
    });
    c.appendChild(el('p.muted', { text: t('la.turSecAc') }));
    c.appendChild(grid);
    c.appendChild(el('div.fc-row', null, [el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.basla')), onclick: function () {
      var tur = Object.keys(secili).filter(function (k) { return secili[k]; });
      if (!tur.length) tur = TURLER.map(function (x) { return x[0]; }).filter(function (x) { return x !== 'konus' || K.ses.taniVar(); });
      baslat({ baslik: t('la.s.karisik'), sorular: O.alistirma(D, { sev: sev, n: n, tur: tur, kat: kat, sadeceSeviye: yalniz.checked, dil: K.lang() }) });
    } })]));
  };
  /* aralıklı tekrar: vadesi gelen kartlar — kart göster, kendini puanla (Bilmedim / Zor / İyi / Kolay) */
  function tekrarSayfa(c) {
    var vade = O.vadesiGelen(K.kartlar()), yakin = O.unutmayaYakin(K.kartlar()).length;
    c.appendChild(el('p.la-aciklama', { text: t('la.tekrarAc', { n: vade.length, t: K.kartlar().length, y: yakin }) }));
    var row = el('div.fc-row');
    row.appendChild(el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.tekrarBasla')), disabled: !vade.length, onclick: function () { kartTur(vade.slice(0, 50)); } }));
    row.appendChild(el('button.btn', { type: 'button', html: icon('hedef') + esc(t('la.tekrarSoru')), disabled: !K.kartlar().length, onclick: function () {
      var oge = O.karistir(K.kartlar(), Math.random).slice(0, 15).map(function (k) { return K.oge(k.ref) || K.kayit(k.ref); }).filter(function (x) { return x && x.tr; });
      var kel = oge.filter(function (x) { return x.id && (String(x.id).indexOf('so') === 0 || String(x.id).indexOf('n:') === 0); });
      baslat({ baslik: t('la.s.tekrar'), sorular: O.alistirma(D, { n: Math.min(12, kel.length || 1), sev: 'C2', hedef: kel, tur: ['anlam', 'arapca', 'dinle', 'yaz'], dil: K.lang() }) });
    } }));
    row.appendChild(K.ses.surekliDugme(function () { return K.kartlar().map(function (k) { return K.oge(k.ref) || K.kayit(k.ref); }).filter(Boolean); }));
    c.appendChild(row);
    // seviye kutuları
    var kutu = el('div.la-kutular');
    [['la.kutu.yeni', function (k) { return !k.n; }], ['la.kutu.ogreniliyor', function (k) { return k.n > 0 && k.ivl < 7; }], ['la.kutu.oturdu', function (k) { return k.ivl >= 7 && k.ivl < 30; }], ['la.kutu.ustalik', function (k) { return k.ivl >= 30; }]].forEach(function (x) {
      kutu.appendChild(el('div.la-kutu', null, [el('b', { text: String(K.kartlar().filter(x[1]).length) }), el('span', { text: t(x[0]) })]));
    });
    c.appendChild(kutu);
  }
  function kartTur(list) {
    var c = document.getElementById('content'), i = 0;
    function ciz() {
      c.innerHTML = '';
      if (i >= list.length) { sonucEkrani({ puan: 100, dogru: list.length, toplam: list.length, cevaplar: [], devam: function () { K.go('alistirma', 'tekrar'); } }); K.renderNav(); return; }
      var k = list[i], x = K.oge(k.ref) || K.kayit(k.ref);
      if (!x) { i++; ciz(); return; }
      c.appendChild(el('div.la-arac', null, [K.geriDugme(function () { K.go('alistirma', 'tekrar'); }), el('span.la-sayac', { text: (i + 1) + ' / ' + list.length })]));
      var kart = el('section.card.la-flash');
      var yuz = Math.random() < 0.5 && x.tr ? 'tr' : 'ar';
      if (yuz === 'ar') kart.appendChild(K.arSatir(x.ar, { buyuk: true, okunus: false }));
      else kart.appendChild(el('p.la-soru-ana', { text: K.anlam(x) }));
      var arka = el('div.la-arka', { hidden: true });
      if (x.em) arka.appendChild(el('div.la-emoji-buyuk', { text: x.em }));
      arka.appendChild(K.arSatir(x.ar, { buyuk: yuz === 'tr' }));
      arka.appendChild(K.anlamSatir(x));
      if (x.acTr) arka.appendChild(el('p.muted', { text: x.acTr }));
      kart.appendChild(arka);
      var bt = el('div.fc-row.la-orta');
      var goster = el('button.btn.primary', { type: 'button', text: t('la.cevabiGoster'), onclick: function () {
        arka.hidden = false; goster.remove(); K.ses.cal(x.ar, { sessiz: true });
        [[0, 'la.not.bilmedim', 'danger'], [3, 'la.not.zor', ''], [4, 'la.not.iyi', ''], [5, 'la.not.kolay', 'primary']].forEach(function (n) {
          bt.appendChild(el('button.btn' + (n[2] ? '.' + n[2] : ''), { type: 'button', text: t(n[1]), onclick: function () { K.kartPuanla(k.ref, n[0]); K.gunlukEkle({ xp: 1, soru: 1, dogru: n[0] >= 3 ? 1 : 0 }); if (n[0] < 3) list.push(Object.assign({}, k)); i++; ciz(); } }));
        });
      } });
      bt.appendChild(goster);
      kart.appendChild(bt);
      c.appendChild(kart);
      if (yuz === 'ar') K.ses.cal(x.ar, { sessiz: true });
    }
    ciz();
  }
  /* hata defteri: yanlış yapılan sorular; iki kez üst üste doğru → çözüldü */
  function hataSayfa(c) {
    var L = K.kayitlar('h:').filter(function (h) { return !h.cozuldu; }).sort(function (a, b) { return (b.sayi || 0) - (a.sayi || 0); });
    var coz = K.kayitlar('h:').filter(function (h) { return h.cozuldu; }).length;
    c.appendChild(el('p.la-aciklama', { text: t('la.hataAc', { n: L.length, c: coz }) }));
    c.appendChild(el('div.fc-row', null, [el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.hataCalis')), disabled: !L.length, onclick: function () {
      var oge = L.slice(0, 20).map(function (h) { return K.oge(h.ref) || K.kayit(h.ref); }).filter(function (x) { return x && x.tr; });
      var kel = oge.filter(function (x) { return String(x.id).indexOf('so') === 0 || String(x.id).indexOf('n:') === 0; });
      var cum = oge.filter(function (x) { return /^(cu|ka)/.test(String(x.id)); });
      var qs = O.alistirma(D, { n: Math.min(10, kel.length), sev: 'C2', hedef: kel, tur: ['anlam', 'arapca', 'dinle', 'yaz'], dil: K.lang() });
      cum.slice(0, 6).forEach(function (x) { var q = O.cumleSoru(Math.random() < 0.5 ? 'sirala' : 'cumle', x, D.cumle, { rnd: Math.random, dil: K.lang() }); if (q) qs.push(q); });
      baslat({ baslik: t('la.s.hata'), sorular: O.karistir(qs, Math.random) });
    } })]));
    var list = el('div.la-hata-liste');
    L.slice(0, 200).forEach(function (h) {
      var x = K.oge(h.ref) || K.kayit(h.ref);
      list.appendChild(el('div.la-hata', null, [
        el('span.la-hata-sayi', { text: '×' + h.sayi }),
        x ? el('span.la-ar', { lang: 'ar', dir: 'rtl', text: K.arMetin(x.ar) }) : el('span', { text: h.ref }),
        x ? el('span', { text: K.anlam(x) || '' }) : null,
        el('span.muted', { text: t('la.tur.' + h.tur) + (h.verilen ? ' · ' + t('la.sizinki') + ': ' + h.verilen : '') }),
        x ? K.ses.dugme(x.ar) : null
      ]));
    });
    if (!L.length) list.appendChild(K.bos(t('la.hataYok')));
    c.appendChild(list);
  }

  /* ---------------- Sınavlar ---------------- */
  K.sayfa.sinav = function (c) {
    var sek = K.alt() || 'seviye';
    c.appendChild(K.sekmeler([{ id: 'seviye', ad: t('la.s.seviyeSinav'), icon: 'sinav' }, { id: 'tespit', ad: t('la.s.tespit'), icon: 'hedef' }, { id: 'sertifika', ad: t('la.s.sertifika'), icon: 'sertifika' }], sek, function (s) { K.go('sinav', s); }));
    if (sek === 'tespit') return tespit(c);
    if (sek === 'sertifika') return sertifikalar(c);
    c.appendChild(el('p.la-aciklama', { text: t('la.sinavAc') }));
    var grid = el('div.la-blok-grid');
    O.SEV.forEach(function (s) {
      var son = K.kayitlar('s:' + s + ':').sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; })[0];
      grid.appendChild(el('button.la-blok-kart' + (son && son.gecti ? '.okundu' : ''), { type: 'button', onclick: function () { seviyeSinavi(s); } }, [
        el('div.la-ifade-ust', null, [K.rozet(s), son ? el('span.badge' + (son.gecti ? '.ok' : ''), { text: son.puan + '%' }) : null]),
        el('b', { text: t('la.sev.' + s) }), el('small.muted', { text: t('la.sinavM', { n: 30 }) })
      ]));
    });
    c.appendChild(grid);
  };
  /* seviye sınavı: 30 soru, karma türler; %75 ve üstü → sertifika */
  function seviyeSinavi(s) {
    var tur = ['anlam', 'arapca', 'dinle', 'fusha', 'cumle', 'cumleDinle', 'sirala', 'bosluk', 'eslestir', 'dikte', 'yaz', 'atasozu'];
    if (O.SEV.indexOf(s) >= 2) tur.push('atasozu', 'cumle', 'bosluk');
    if (K.ses.taniVar()) tur.push('konus');
    var qs = O.alistirma(D, { sev: s, n: 30, tur: tur, sadeceSeviye: true, dil: K.lang() });
    baslat({ baslik: t('la.s.seviyeSinav') + ' ' + s, sorular: qs, sinav: true, bitince: function (r) {
      var gecti = r.puan >= 75;
      K.yaz({ id: 's:' + s + ':' + Date.now().toString(36), sev: s, puan: r.puan, gecti: gecti, at: K.now() });
      if (gecti) { var p = K.profil(); if (O.SEV.indexOf(s) >= O.SEV.indexOf(p.seviye || 'A1')) K.profilYaz({ seviye: O.SEV[Math.min(5, O.SEV.indexOf(s) + 1)] }); K.bildir(t('la.app'), t('la.sertifikaKazandin', { s: s })); }
      sonucEkrani({ puan: r.puan, dogru: r.dogru, toplam: r.toplam, cevaplar: r.cevaplar, ek: gecti ? [el('button.btn.primary', { type: 'button', html: icon('sertifika') + esc(t('la.sertifikaAl')), onclick: function () { K.belge.sertifika(s, r.puan); } })] : [el('p.muted', { text: t('la.gecmeNotu') })] });
    } });
  }
  /* seviye tespiti: uyarlamalı, en çok 30 soru */
  function tespit(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.tespitAc') }));
    c.appendChild(el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.tespitBasla')), onclick: function () {
      var d = O.tespitBaslat();
      function sonraki() {
        if (d.bitti) {
          K.profilYaz({ seviye: d.sonuc, tespitAt: K.now() });
          var cc = document.getElementById('content'); cc.innerHTML = '';
          var k = el('section.card.la-sonuc');
          k.appendChild(el('h2', { text: t('la.tespitSonuc') }));
          k.appendChild(el('div.la-buyuk-sayi', { text: d.sonuc }));
          k.appendChild(el('p', { text: t('la.sev.' + d.sonuc) + ' — ' + t('la.sevAc.' + d.sonuc) }));
          k.appendChild(el('button.btn.primary', { type: 'button', text: t('la.dersYolunaGit'), onclick: function () { K.go('ders', d.sonuc); } }));
          cc.appendChild(k); return;
        }
        var sev = O.SEV[d.sev];
        var q = O.alistirma(D, { sev: sev, n: 1, sadeceSeviye: true, tur: ['anlam', 'arapca', 'dinle', 'cumle', 'bosluk', 'atasozu', 'fusha'], dil: K.lang() });
        baslat({ baslik: t('la.s.tespit') + ' · ' + (d.soruSay + 1), sorular: q, bitince: function (r) { d = O.tespitCevap(d, r.dogru === 1); sonraki(); } });
      }
      sonraki();
    } }));
  }
  function sertifikalar(c) {
    var L = K.kayitlar('s:').filter(function (s) { return s.gecti; });
    c.appendChild(el('p.la-aciklama', { text: t('la.sertifikaAc') }));
    var grid = el('div.la-blok-grid');
    O.SEV.forEach(function (s) {
      var en = L.filter(function (x) { return x.sev === s; }).sort(function (a, b) { return b.puan - a.puan; })[0];
      grid.appendChild(el('div.la-blok-kart' + (en ? '.okundu' : '.kilitli'), null, [
        el('div.la-ifade-ust', null, [K.rozet(s), el('span', { html: icon(en ? 'sertifika' : 'shield') })]),
        el('b', { text: t('la.sev.' + s) }),
        en ? el('button.btn.small.primary', { type: 'button', html: icon('pdf') + esc(t('la.sertifikaAl')), onclick: function () { K.belge.sertifika(s, en.puan, en.at); } }) : el('small.muted', { text: t('la.kilitli') })
      ]));
    });
    c.appendChild(grid);
  }

  /* ---------------- İlerleme ---------------- */
  K.sayfa.ilerleme = function (c) {
    var gun = [], d = new Date();
    for (var i = 13; i >= 0; i--) { var x = new Date(d); x.setDate(d.getDate() - i); gun.push(K.gunluk(K.bugun(x))); }
    var toplamXp = K.kayitlar('g:').reduce(function (a, g) { return a + (g.xp || 0); }, 0);
    var soru = K.kayitlar('g:').reduce(function (a, g) { return a + (g.soru || 0); }, 0), dogru = K.kayitlar('g:').reduce(function (a, g) { return a + (g.dogru || 0); }, 0);
    var ust = el('div.la-ana-ust');
    [['la.ist.seviye', K.profil().seviye || '—'], ['la.ist.xp', toplamXp], ['la.ist.seri', K.seri()], ['la.ist.kelime', K.kartlar().length], ['la.ist.dogruluk', soru ? Math.round(dogru / soru * 100) + '%' : '—'], ['la.ist.ders', K.kayitlar('d:').length]].forEach(function (x) {
      ust.appendChild(el('section.card.la-ist', null, [el('span.muted', { text: t(x[0]) }), el('b.la-buyuk-sayi', { text: String(x[1]) })]));
    });
    c.appendChild(ust);
    // 14 günlük XP grafiği
    var mx = Math.max.apply(null, gun.map(function (g) { return g.xp || 0; }).concat([K.profil().hedef || 50]));
    var graf = el('div.la-grafik');
    gun.forEach(function (g) { graf.appendChild(el('div.la-cubuk' + ((g.xp || 0) >= (K.profil().hedef || 50) ? '.tamam' : ''), { title: g.id.slice(2) + ': ' + (g.xp || 0) + ' XP', style: 'height:' + Math.max(3, Math.round((g.xp || 0) / mx * 100)) + '%' }, [el('span', { text: g.id.slice(-2) })])); });
    c.appendChild(el('section.card', null, [el('h3.card-title', { html: icon('grafik') + '<span>' + esc(t('la.ist.grafik')) + '</span>' }), graf]));
    // güçlü / zayıf yönler (soru türlerine göre hata defterinden)
    var tur = {}; K.kayitlar('h:').forEach(function (h) { tur[h.tur] = (tur[h.tur] || 0) + (h.cozuldu ? 0 : h.sayi || 1); });
    var zayif = Object.keys(tur).sort(function (a, b) { return tur[b] - tur[a]; }).slice(0, 4);
    var rap = el('section.card');
    rap.appendChild(el('h3.card-title', { html: icon('sparkles') + '<span>' + esc(t('la.ogretmenRaporu')) + '</span>' }));
    rap.appendChild(el('p', { text: zayif.length ? t('la.zayifYon', { x: zayif.map(function (z) { return t('la.tur.' + z); }).join(', ') }) : t('la.zayifYok') }));
    var plan = el('div.la-plan'); rap.appendChild(plan);
    yerelPlan(plan, zayif);
    if (K.konusma && K.konusma.aiVar()) rap.appendChild(el('button.btn.small', { type: 'button', html: icon('sparkles') + esc(t('la.aiRapor')), onclick: function (e) { K.konusma.ogretmenRaporu(plan, e.currentTarget); } }));
    c.appendChild(rap);
    var pdf = el('section.card');
    pdf.appendChild(el('h3.card-title', { html: icon('pdf') + '<span>' + esc(t('la.kitap')) + '</span>' }));
    pdf.appendChild(el('p.muted', { text: t('la.kitapAc') }));
    var ks = K.seviyeSec(K.profil().seviye || 'A1', function () { });
    pdf.appendChild(el('div.fc-row', null, [ks, el('button.btn.primary', { type: 'button', html: icon('pdf') + esc(t('la.kitapYap')), onclick: function () { K.belge.kitap(ks.value); } }), el('button.btn', { type: 'button', html: icon('pdf') + esc(t('la.bugunOzet')), onclick: function () { K.belge.gunlukOzet(null); } })]));
    c.appendChild(pdf);
  };
  function yerelPlan(kutu, zayif) {
    var p = K.profil(), sev = p.seviye || 'A1', vade = O.vadesiGelen(K.kartlar()).length;
    var adim = [];
    if (vade) adim.push(t('la.plan.tekrar', { n: vade }));
    var sira = K.dersListesi().filter(function (d) { return !K.kayit('d:' + d.id); })[0]; if (sira) adim.push(t('la.plan.ders', { d: K.katAd(sira.kat) + ' ' + sira.sira, s: sira.sev }));
    zayif.forEach(function (z) { adim.push(t('la.plan.tur', { x: t('la.tur.' + z) })); });
    adim.push(t('la.plan.dinle')); adim.push(t('la.plan.konus'));
    kutu.innerHTML = ''; kutu.appendChild(el('ol', null, adim.map(function (a) { return el('li', { text: a }); })));
  }

  K.calis = { baslat: baslat, ders: ders, anlama: anlama, sonucEkrani: sonucEkrani, farkGoster: farkGoster, neden: neden, onDakikaKart: onDakikaKart };
})();
