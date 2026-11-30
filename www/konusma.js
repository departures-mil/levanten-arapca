/* Levanten Arapça — konuşma: yapay zekâ ile İdlib ağzında sesli sohbet (senaryolar), telaffuz denetimi, gölge okuma, rol değiştirme,
   zor harfler kliniği; yapay zekâ yardımcıları (cümle açıklama, "Neden?", öğretmen raporu, sözlükte olmayan kelime).
   Yapay zekâ kullanıcının KENDİ anahtarıyla çalışır (Gemini / OpenAI / Anthropic / Groq). Anahtar ya da internet yoksa:
   sohbet, diyalog arşivinden çevrimdışı senaryo olarak sürer; açıklamalar yerleşik bilgilerle verilir. */
(function () {
  'use strict';
  var K = window.AC, ui = FC.ui, el = ui.el, esc = ui.esc, icon = ui.icon, t = K.t, H = K.H, O = K.O, D = K.D;
  var PROV = {
    gemini: { ad: 'Google Gemini', url: 'https://aistudio.google.com/app/apikey' },
    openai: { ad: 'OpenAI', url: 'https://platform.openai.com/api-keys' },
    anthropic: { ad: 'Anthropic Claude', url: 'https://console.anthropic.com/settings/keys' },
    groq: { ad: 'Groq', url: 'https://console.groq.com/keys' }
  };
  var LEHCE = { idlib: 'Idlib (north-western Syria, between Aleppo and the coast: qaf as hamza, strong imala, Aleppine-like vocabulary)', halep: 'Aleppo', sam: 'Damascus', humus: 'Homs', sahil: 'Syrian coast (Latakia)', havran: 'Hauran' };
  function aiCfg() { var a = FC.storage.get('ai', null); return a && a.key && a.provider && PROV[a.provider] ? a : null; }
  function aiVar() { return !!aiCfg() && K.ayar().aiOnline !== false && navigator.onLine !== false; }
  function dilAdi() { return { tr: 'Turkish', en: 'English', ar: 'Arabic (Modern Standard)' }[K.lang()]; }
  function sistem(ek) {
    var l = K.ayar().lehce || 'idlib';
    return 'You are a patient, warm teacher of Levantine Arabic, specifically the Syrian dialect of ' + LEHCE[l] + '. ' +
      'Always write Arabic in the colloquial dialect (never Modern Standard unless asked), fully vocalised with harakat for easy reading. ' +
      'The learner\'s level is ' + (K.profil().seviye || 'A1') + ' (CEFR). Explanations go in ' + dilAdi() + '. ' + (ek || '');
  }
  async function iste(msgs, system, sicaklik) {
    var a = aiCfg(); if (!a) throw new Error('ANAHTAR_YOK');
    var prov = a.provider, hd = { 'Content-Type': 'application/json' }, u, body, r, j;
    if (FC.usage) FC.usage.count('ai.' + prov);
    var oa = msgs.map(function (m) { return { role: m.role === 'user' ? 'user' : 'assistant', content: m.text }; });
    var T = sicaklik == null ? 0.6 : sicaklik;
    if (prov === 'gemini') {
      hd['x-goog-api-key'] = a.key;
      body = { systemInstruction: { parts: [{ text: system }] }, contents: msgs.map(function (m) { return { role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }; }), generationConfig: { temperature: T } };
      var models = a.model ? [a.model] : ['gemini-flash-latest', 'gemini-flash-lite-latest'], last = null;
      for (var i = 0; i < models.length; i++) {
        r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(models[i]) + ':generateContent', { method: 'POST', headers: hd, body: JSON.stringify(body) });
        if (r.ok) { j = await r.json(); return ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('').trim(); }
        if (r.status === 429 && FC.usage) FC.usage.count('ai.gemini.full');
        last = r.status; if (r.status === 400 || r.status === 401 || r.status === 403) break;
      }
      throw new Error('HTTP_' + last);
    }
    if (prov === 'anthropic') {
      u = 'https://api.anthropic.com/v1/messages'; hd['x-api-key'] = a.key; hd['anthropic-version'] = '2023-06-01'; hd['anthropic-dangerous-direct-browser-access'] = 'true';
      body = { model: a.model || 'claude-haiku-5-5', max_tokens: 2000, system: system, messages: oa, temperature: T };
    } else {
      u = prov === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
      hd.Authorization = 'Bearer ' + a.key;
      body = { model: a.model || (prov === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini'), temperature: T, messages: [{ role: 'system', content: system }].concat(oa) };
    }
    r = await fetch(u, { method: 'POST', headers: hd, body: JSON.stringify(body) });
    if (!r.ok) { if (r.status === 429 && FC.usage) FC.usage.count('ai.' + prov + '.full'); throw new Error('HTTP_' + r.status); }
    j = await r.json();
    if (prov === 'anthropic') return (j.content || []).map(function (p) { return p.text || ''; }).join('').trim();
    return String((((j.choices || [])[0] || {}).message || {}).content || '').trim();
  }
  function jsonAl(s) { var m = String(s || '').match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch (e) { return null; } }
  function metinKutu(s) { return el('div.la-ai-metin', { dir: 'auto', text: s }); }

  /* ---------------- senaryolar ---------------- */
  var SENARYO = [
    ['pazar', '🛒', 'You are a vegetable seller in an Idlib market. The learner wants to buy fruit and vegetables and bargain.'],
    ['taksi', '🚕', 'You are a taxi / servees driver in Idlib. The learner wants to go somewhere and agree on the fare.'],
    ['misafir', '☕', 'You are hosting the learner as a guest at your home in a village near Idlib; offer coffee, food, ask about family.'],
    ['telefon', '📞', 'You are a friend calling the learner on the phone to arrange to meet.'],
    ['resmi', '🏛️', 'You are a clerk at a civil registry office; the learner needs a document; ask for papers politely.'],
    ['doktor', '🩺', 'You are a doctor in a clinic; the learner describes symptoms.'],
    ['tanisma', '🤝', 'You are a new neighbour meeting the learner for the first time.'],
    ['lokanta', '🍽️', 'You are a waiter at a restaurant serving Syrian food; take the order.'],
    ['is', '💼', 'You are a workshop supervisor talking with the learner about a maintenance job on a drone/aircraft part.'],
    ['serbest', '💬', 'Free conversation on any topic the learner chooses.']
  ];
  K.sayfa.konusma = function (c) {
    var sek = K.alt() || 'sohbet';
    c.appendChild(K.sekmeler([{ id: 'sohbet', ad: t('la.s.sohbet'), icon: 'sohbet' }, { id: 'golge', ad: t('la.s.golge'), icon: 'kulak' }, { id: 'klinik', ad: t('la.s.klinik'), icon: 'mikrofon' }, { id: 'rol', ad: t('la.s.rol'), icon: 'dongu' }], sek, function (s) { K.go('konusma', s); }));
    if (sek === 'golge') return golgeSayfa(c);
    if (sek === 'klinik') return klinik(c);
    if (sek === 'rol') return rolSayfa(c);
    c.appendChild(el('p.la-aciklama', { text: aiVar() ? t('la.sohbetAc') : t('la.sohbetCevrimdisi') }));
    var grid = el('div.la-tur-grid');
    SENARYO.forEach(function (s) { grid.appendChild(el('button.la-tur', { type: 'button', html: '<span class="la-emoji">' + s[1] + '</span><b>' + esc(t('la.sen.' + s[0])) + '</b>', onclick: function () { sohbet(c, s); } })); });
    c.appendChild(grid);
  };
  /* sohbet: çevrim içi yapay zekâ ya da çevrimdışı senaryo (diyalog arşivinden) */
  function sohbet(c, sen) {
    c.innerHTML = '';
    c.appendChild(el('div.la-arac', null, [K.geriDugme(function () { K.render(); }), el('b', { text: sen[1] + ' ' + t('la.sen.' + sen[0]) })]));
    var akis = el('div.la-sohbet'), msgs = [], cevrimdisi = !aiVar();
    c.appendChild(akis);
    var giris = el('textarea.la-sohbet-giris', { rows: 2, dir: 'rtl', lang: 'ar', placeholder: t('la.sohbetYaz') });
    var mik = el('button.btn.la-mikrofon', { type: 'button', html: icon('mikrofon'), title: t('la.konusBasla') });
    var gon = el('button.btn.primary', { type: 'button', html: icon('ileri'), title: t('la.gonder') });
    var ipucuB = el('button.btn.ghost', { type: 'button', html: icon('info') + esc(t('la.neDiyebilirim')) });
    c.appendChild(el('div.la-sohbet-alt', null, [giris, K.yazma ? K.yazma.klavyeDugme(giris) : null, mik, gon, ipucuB]));
    function balon(kim, ar, ek) {
      var b = el('div.la-balon.' + kim);
      if (ar) { b.appendChild(K.arSatir(ar, { cozumleTek: true })); }
      if (ek) b.appendChild(ek);
      akis.appendChild(b); akis.scrollTop = akis.scrollHeight;
      return b;
    }
    var senSatir = null, senIdx = 0, ipucuListe = [];
    if (cevrimdisi) {
      // diyalog arşivinden bu senaryoya en yakın diyalog: konuşan B kullanıcı
      var d = D.diyalog.filter(function (x) { return x.id.indexOf(sen[0]) >= 0; })[0] || D.diyalog[Math.floor(Math.random() * Math.max(1, D.diyalog.length))];
      if (!d) { akis.appendChild(K.bos(t('la.yakinda'))); return; }
      senSatir = d.sat; senIdx = 0;
      ilerleCevrimdisi();
    } else {
      bekleyen(true);
      iste([{ role: 'user', text: 'Start the role-play now with a short greeting and one question. Reply ONLY JSON: {"ar":"<your line in dialect with harakat>","tr":"<translation>"}' }], sistem(sen[2] + ' Keep each turn to 1-2 short sentences suitable for the learner\'s level. After each learner message reply ONLY JSON: {"ar":"<your next line in dialect with harakat>","tr":"<translation into ' + dilAdi() + '>","duzelt":"<if the learner made mistakes: the corrected natural Idlib-dialect version with harakat, else empty>","not":"<one short tip in ' + dilAdi() + ' about the mistake or a useful phrase, else empty>","ipucu":["<2-3 short possible learner replies in dialect with harakat>"]}'))
        .then(function (s) { bekleyen(false); var j = jsonAl(s) || { ar: s }; msgs.push({ role: 'user', text: 'Start.' }); msgs.push({ role: 'assistant', text: JSON.stringify(j) }); onlineCevap(j); }, hataGoster);
    }
    var bek = null;
    function bekleyen(v) { if (v) { bek = el('div.la-balon.ai.bekliyor', { text: '…' }); akis.appendChild(bek); } else if (bek) { bek.remove(); bek = null; } }
    function hataGoster(e) { bekleyen(false); balon('sistem', null, el('p', { text: t('la.aiHata', { e: e.message }) })); }
    function onlineCevap(j) {
      if (j.duzelt) balon('duzelt', null, el('div', null, [el('b', { text: t('la.dahaDogal') + ' ' }), K.arSatir(j.duzelt, { kucuk: true }), j.not ? el('p.muted', { text: j.not }) : null]));
      else if (j.not) balon('duzelt', null, el('p.muted', { text: j.not }));
      var b = balon('ai', j.ar, el('div.la-ceviri', { text: j.tr || '' }));
      ipucuListe = Array.isArray(j.ipucu) ? j.ipucu : [];
      if (j.ar) K.ses.cal(j.ar, { sessiz: true });
      K.gunlukEkle({ xp: 3 });
      return b;
    }
    function ilerleCevrimdisi() {
      // partner satırlarını çal; kullanıcının satırına gelince bekle
      while (senIdx < senSatir.length && senSatir[senIdx].k !== 'B') {
        var s = senSatir[senIdx++]; balon('ai', s.ar, el('div.la-ceviri', { text: K.lang() === 'en' ? s.en : s.tr }));
        K.ses.cal(s.ar, { sessiz: true });
      }
      if (senIdx >= senSatir.length) { balon('sistem', null, el('p', { text: t('la.sohbetBitti') })); K.gunlukEkle({ xp: 8 }); return; }
      var hedef = senSatir[senIdx];
      ipucuListe = [hedef.ar];
      balon('sistem', null, el('p', { text: t('la.sirasizde', { x: K.lang() === 'en' ? hedef.en : hedef.tr }) }));
    }
    async function gonder(metin, kayitUrl) {
      metin = String(metin || '').trim(); if (!metin) return;
      giris.value = '';
      var benB = balon('ben', metin);
      if (cevrimdisi) {
        var hedef = senSatir[senIdx], f = H.fark(hedef.ar, metin);
        benB.appendChild(K.calis.farkGoster(hedef.ar, metin, f.puan, kayitUrl));
        if (f.puan >= 60) { senIdx++; K.gunlukEkle({ xp: 3 }); setTimeout(ilerleCevrimdisi, 500); }
        else balon('sistem', null, el('p', { text: t('la.tekrarDeneSoyle') }));
        return;
      }
      msgs.push({ role: 'user', text: metin }); bekleyen(true);
      try { var s = await iste(msgs, sistem(sen[2] + ' Reply ONLY JSON as instructed.')); bekleyen(false); msgs.push({ role: 'assistant', text: s }); onlineCevap(jsonAl(s) || { ar: s }); }
      catch (e) { hataGoster(e); }
    }
    gon.addEventListener('click', function () { gonder(giris.value); });
    giris.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gonder(giris.value); } });
    var kayit = null;
    mik.addEventListener('click', async function () {
      if (!K.ses.taniVar()) { ui.toast(t('la.taniYok'), 'warn', 7000); return; }
      if (!kayit) { try { kayit = await K.ses.kayitBaslat(); mik.classList.add('kayitta'); mik.innerHTML = icon('dur'); } catch (e) { ui.toast(t('la.mikrofonYok'), 'error'); } return; }
      mik.classList.remove('kayitta'); mik.innerHTML = icon('mikrofon'); mik.disabled = true;
      try { var k = await kayit.durdur(); kayit = null; var r = await K.ses.tani(k); await gonder(r.metin, k.url); }
      catch (e) { ui.toast(String(e.message), 'error'); kayit = null; }
      mik.disabled = false;
    });
    ipucuB.addEventListener('click', function () {
      if (!ipucuListe.length) { ui.toast(t('la.ipucuYok')); return; }
      balon('ipucu', null, el('div', null, ipucuListe.map(function (x) { return el('button.la-cip', { type: 'button', lang: 'ar', dir: 'rtl', text: K.arMetin(x), onclick: function () { giris.value = H.harekesiz(x); K.ses.cal(x); } }); })));
    });
  }

  /* ---------------- telaffuz denetimi (tek ifade) ---------------- */
  function telaffuz(ar) {
    var body = el('div.la-telaffuz');
    body.appendChild(K.arSatir(ar, { buyuk: true, dongu: true }));
    var sonuc = el('div');
    var b = el('button.btn.primary.la-mikrofon', { type: 'button', html: icon('mikrofon') + esc(t('la.konusBasla')) });
    var kayit = null;
    b.addEventListener('click', async function () {
      if (!K.ses.taniVar()) { sonuc.innerHTML = ''; sonuc.appendChild(el('p.muted', { text: t('la.taniYok') })); return; }
      if (!kayit) { try { kayit = await K.ses.kayitBaslat(); b.classList.add('kayitta'); b.innerHTML = icon('dur') + esc(t('la.konusBitir')); } catch (e) { sonuc.textContent = t('la.mikrofonYok'); } return; }
      b.classList.remove('kayitta'); b.disabled = true; b.innerHTML = icon('mikrofon') + esc(t('la.dinleniyor'));
      try {
        var k = await kayit.durdur(); kayit = null;
        var r = await K.ses.tani(k), f = H.fark(ar, r.metin);
        var hz = await K.ses.hedefZarf(ar), ritim = hz ? K.ses.ritimPuan(hz.zarf, k.zarf) : null;
        sonuc.innerHTML = '';
        sonuc.appendChild(K.calis.farkGoster(ar, r.metin, f.puan, k.url));
        if (ritim != null) sonuc.appendChild(el('p', { text: t('la.ritim') + ': ' + ritim + '%' + (hz ? ' · ' + t('la.sure', { a: k.sure.toFixed(1), b: hz.sure.toFixed(1) }) : '') }));
        sonuc.appendChild(el('p.muted', { text: t('la.motor') + ': ' + r.motor }));
        K.gunlukEkle({ xp: f.puan >= 70 ? 3 : 1, soru: 1, dogru: f.puan >= 70 ? 1 : 0 });
      } catch (e) { sonuc.textContent = String(e.kod === 'TANI_YOK' ? t('la.taniYok') : e.message); }
      b.disabled = false; b.innerHTML = icon('mikrofon') + esc(t('la.tekrarKonus'));
    });
    body.appendChild(el('div.la-orta', null, [b])); body.appendChild(sonuc);
    ui.modal({ title: t('la.telaffuz'), icon: 'mikrofon', body: body, cls: 'la-genis', onClose: function () { if (kayit) kayit.durdur().catch(function () { }); } });
  }

  /* ---------------- gölge okuma: çal → aynı anda tekrar et → ritim + doğruluk ---------------- */
  function golge(list) {
    var i = 0, body = el('div.la-golge'), sonuc = el('div');
    function ciz() {
      body.innerHTML = '';
      var ar = list[i];
      body.appendChild(el('div.la-sayac', { text: (i + 1) + ' / ' + list.length }));
      body.appendChild(K.arSatir(ar, { buyuk: true }));
      var b = el('button.btn.primary.la-mikrofon', { type: 'button', html: icon('oynat') + esc(t('la.golgeBasla')) });
      b.addEventListener('click', async function () {
        b.disabled = true; sonuc.innerHTML = '';
        if (!K.ses.taniVar()) { await K.ses.cal(ar); b.disabled = false; sonuc.appendChild(el('p.muted', { text: t('la.golgeTanisiz') })); return; }
        var k;
        try { k = await K.ses.kayitBaslat(); } catch (e) { sonuc.textContent = t('la.mikrofonYok'); b.disabled = false; return; }
        b.innerHTML = icon('mikrofon') + esc(t('la.golgeSimdi'));
        await K.ses.cal(ar); await new Promise(function (r) { setTimeout(r, 700); });
        try {
          var kk = await k.durdur(); var r = await K.ses.tani(kk); var f = H.fark(ar, r.metin);
          var hz = await K.ses.hedefZarf(ar), ritim = hz ? K.ses.ritimPuan(hz.zarf, kk.zarf) : null;
          sonuc.appendChild(K.calis.farkGoster(ar, r.metin, f.puan, kk.url));
          if (ritim != null) sonuc.appendChild(el('p', { text: t('la.ritim') + ': ' + ritim + '%' }));
          K.gunlukEkle({ xp: 2 });
        } catch (e) { sonuc.textContent = String(e.message); }
        b.disabled = false; b.innerHTML = icon('dongu') + esc(t('la.tekrarKonus'));
      });
      body.appendChild(el('div.fc-row.la-orta', null, [
        el('button.btn.ghost', { type: 'button', html: icon('geri'), disabled: i === 0, onclick: function () { i--; sonuc.innerHTML = ''; ciz(); } }),
        el('button.btn.ghost', { type: 'button', html: icon('hoparlor') + esc(t('la.once')), onclick: function () { K.ses.cal(ar); } }),
        b,
        el('button.btn.ghost', { type: 'button', html: icon('ileri'), disabled: i >= list.length - 1, onclick: function () { i++; sonuc.innerHTML = ''; ciz(); } })
      ]));
      body.appendChild(sonuc);
    }
    ciz();
    ui.modal({ title: t('la.golge'), icon: 'kulak', body: body, cls: 'la-genis' });
  }
  function golgeSayfa(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.golgeAc') }));
    var sev = K.profil().seviye || 'A1';
    c.appendChild(el('div.la-arac', null, [K.seviyeSec(sev, function (v) { sev = v; }), el('button.btn.primary', { type: 'button', html: icon('oynat') + esc(t('la.basla')), onclick: function () {
      var L = O.seviyede(D.cumle.concat(D.kalip), sev); if (!L.length) L = D.cumle;
      golge(O.karistir(L, Math.random).slice(0, 15).map(function (x) { return x.ar; }));
    } })]));
    var grid = el('div.la-blok-grid');
    D.diyalog.concat(D.okuma).slice(0, 40).forEach(function (b) { grid.appendChild(el('button.la-blok-kart', { type: 'button', onclick: function () { golge(b.sat.map(function (s) { return s.ar; })); } }, [K.rozet(b.sev), el('b', { text: K.lang() === 'en' ? b.en : b.tr })])); });
    c.appendChild(grid);
  }

  /* ---------------- rol değiştirme: diyalogda bir tarafı program, öbürünü siz ---------------- */
  function rol(b, kim) {
    var i = 0, body = el('div.la-rol'), akis = el('div.la-sohbet');
    body.appendChild(el('p.muted', { text: t('la.rolAc', { k: kim }) }));
    body.appendChild(akis);
    var alt = el('div.fc-row.la-orta'); body.appendChild(alt);
    async function ilerle() {
      alt.innerHTML = '';
      while (i < b.sat.length && b.sat[i].k !== kim) {
        var s = b.sat[i++]; akis.appendChild(el('div.la-balon.ai', null, [K.arSatir(s.ar, { kucuk: true })])); akis.scrollTop = akis.scrollHeight;
        await K.ses.cal(s.ar, { sessiz: true });
      }
      if (i >= b.sat.length) { akis.appendChild(el('div.la-balon.sistem', { text: t('la.sohbetBitti') })); K.gunlukEkle({ xp: 6 }); alt.appendChild(el('button.btn', { type: 'button', text: t('la.tekrarDene'), onclick: function () { i = 0; akis.innerHTML = ''; ilerle(); } })); return; }
      var h = b.sat[i];
      var ip = el('div.la-balon.ipucu', null, [el('p', { text: (K.lang() === 'en' ? h.en : h.tr) }), el('details', null, [el('summary', { text: t('la.goster') }), K.arSatir(h.ar, { kucuk: true })])]);
      akis.appendChild(ip); akis.scrollTop = akis.scrollHeight;
      var mb = el('button.btn.primary.la-mikrofon', { type: 'button', html: icon('mikrofon') + esc(t('la.konusBasla')) }), kayit = null;
      mb.addEventListener('click', async function () {
        if (!K.ses.taniVar()) { akis.appendChild(el('div.la-balon.ben', null, [K.arSatir(h.ar, { kucuk: true })])); i++; ilerle(); return; }
        if (!kayit) { try { kayit = await K.ses.kayitBaslat(); mb.classList.add('kayitta'); mb.innerHTML = icon('dur') + esc(t('la.konusBitir')); } catch (e) { ui.toast(t('la.mikrofonYok'), 'error'); } return; }
        mb.disabled = true; mb.classList.remove('kayitta');
        try {
          var k = await kayit.durdur(); kayit = null; var r = await K.ses.tani(k); var f = H.fark(h.ar, r.metin);
          var bb = el('div.la-balon.ben', null, [el('div', { lang: 'ar', dir: 'rtl', text: r.metin }), K.calis.farkGoster(h.ar, r.metin, f.puan, k.url)]);
          akis.appendChild(bb); akis.scrollTop = akis.scrollHeight;
          if (f.puan >= 60) { i++; setTimeout(ilerle, 600); } else { mb.disabled = false; mb.innerHTML = icon('mikrofon') + esc(t('la.tekrarKonus')); }
        } catch (e) { ui.toast(String(e.message), 'error'); mb.disabled = false; kayit = null; }
      });
      alt.appendChild(el('button.btn.ghost', { type: 'button', html: icon('hoparlor') + esc(t('la.ornekDinle')), onclick: function () { K.ses.cal(h.ar); } }));
      alt.appendChild(mb);
      alt.appendChild(el('button.btn.ghost', { type: 'button', text: t('la.atla'), onclick: function () { akis.appendChild(el('div.la-balon.ben', null, [K.arSatir(h.ar, { kucuk: true })])); i++; ilerle(); } }));
    }
    ui.modal({ title: t('la.rolOyna', { k: kim }) + ' — ' + (K.lang() === 'en' ? b.en : b.tr), icon: 'dongu', body: body, cls: 'la-genis', onClose: function () { K.ses.durdur(); } });
    ilerle();
  }
  function rolSayfa(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.rolSayfaAc') }));
    var grid = el('div.la-blok-grid');
    D.diyalog.forEach(function (b) {
      var ks = b.sat.map(function (s) { return s.k; }).filter(function (k, i, a) { return k && a.indexOf(k) === i; });
      grid.appendChild(el('div.la-blok-kart', null, [K.rozet(b.sev), el('b', { text: K.lang() === 'en' ? b.en : b.tr }), el('div.fc-row', null, ks.map(function (k) { return el('button.btn.small', { type: 'button', text: t('la.rolOyna', { k: k }), onclick: function () { rol(b, k); } }); }))]));
    });
    if (!D.diyalog.length) grid.appendChild(K.bos(t('la.yakinda')));
    c.appendChild(grid);
  }

  /* ---------------- zor harfler kliniği ---------------- */
  var KLINIK = [
    ['ع', 'la.kl.ayn', ['عَيْن', 'عَرَبِي', 'سَبْعَة', 'شَمِع']], ['ح', 'la.kl.ha', ['حَلِيب', 'مْنِيح', 'صَحِن', 'رُوح']], ['خ', 'la.kl.hi', ['خُبْز', 'خال', 'بَطِّيخ', 'مَطْبَخ']],
    ['غ', 'la.kl.gayn', ['غالِي', 'شُغُل', 'مَغْرِب', 'صْغِير']], ['ق', 'la.kl.kaf', ['قَلْب', 'قَهْوِة', 'سُوق', 'وَقِت']], ['ط', 'la.kl.ti', ['طاوْلِة', 'بَطاطا', 'قُطّة', 'شَرْط']],
    ['ص', 'la.kl.sad', ['صَباح', 'صُورَة', 'قَمِيص', 'رَخِيص']], ['ض', 'la.kl.dad', ['ضَهِر', 'أَخْضَر', 'بَيْض', 'مَرِيض']], ['ظ', 'la.kl.zi', ['ظَرِف', 'نَضِيف', 'حَظّ', 'مُوَظَّف']],
    ['ه', 'la.kl.he', ['هَون', 'شَهْر', 'وِجّ', 'مَهْضُوم']], ['ء', 'la.kl.hemze', ['أَنا', 'سُؤال', 'مَسْأَلِة', 'قَهْوِة']]
  ];
  var CIFT = [['س', 'ص', 'سِير / صِير'], ['ت', 'ط', 'تِين / طِين'], ['د', 'ض', 'دَرْب / ضَرْب'], ['ه', 'ح', 'هَمّ / حَمّام'], ['ك', 'ق', 'كَلْب / قَلْب'], ['ز', 'ظ', 'زَيْت / ظَرِف'], ['ء', 'ع', 'أَلِف / عَلِف']];
  function klinik(c) {
    c.appendChild(el('p.la-aciklama', { text: t('la.klinikAc') }));
    var grid = el('div.la-klinik');
    KLINIK.forEach(function (x) {
      var k = el('section.card.la-harf-kart');
      k.appendChild(el('div.la-harf-buyuk', { lang: 'ar', text: x[0] }));
      k.appendChild(el('p', { text: t(x[1]) }));
      k.appendChild(el('div.la-agiz', { html: agizSvg(x[0]) }));
      x[2].forEach(function (w) { k.appendChild(el('div.la-klinik-kelime', null, [el('span.la-ar', { lang: 'ar', dir: 'rtl', text: w }), el('span.la-okunus', { text: K.okunus(w) }), K.ses.dugme(w), el('button.btn.small.ghost', { type: 'button', html: icon('mikrofon'), title: t('la.soyle'), onclick: function () { telaffuz(w); } })])); });
      grid.appendChild(k);
    });
    c.appendChild(grid);
    c.appendChild(el('h3', { text: t('la.benzerHarfler') }));
    var cg = el('div.la-blok-grid');
    CIFT.forEach(function (p) {
      var kel = p[2].split(' / ');
      cg.appendChild(el('div.la-blok-kart', null, [el('b', { lang: 'ar', text: p[0] + '  ↔  ' + p[1] }), el('div.fc-row', null, kel.map(function (w) { return el('span.la-ses-cift', null, [el('span.la-ar', { lang: 'ar', dir: 'rtl', text: w }), K.ses.dugme(w)]); })), el('small.muted', { text: t('la.kl.cift') })]));
    });
    c.appendChild(cg);
  }
  /* ağız şekli çizimi (basit önden görünüş + boğaz konumu): harfin çıkış yeri işaretlenir */
  function agizSvg(h) {
    var yer = { 'ع': [60, 118, 'boğaz ortası'], 'ح': [60, 112, 'boğaz ortası'], 'ه': [60, 126, 'gırtlak'], 'ء': [60, 130, 'gırtlak'], 'خ': [86, 92, 'küçük dil'], 'غ': [86, 92, 'küçük dil'], 'ق': [84, 98, 'küçük dil'], 'ط': [150, 70, 'dil ucu + kalın'], 'ص': [156, 74, 'dil ucu + kalın'], 'ض': [150, 70, 'dil ucu + kalın'], 'ظ': [164, 72, 'diş arası + kalın'] }[h] || [150, 70, ''];
    return '<svg viewBox="0 0 200 150" width="200" height="150" aria-hidden="true"><path d="M180 60 Q170 20 120 18 Q60 16 40 60 L40 140" fill="none" stroke="currentColor" stroke-width="3" opacity=".5"/>' +
      '<path d="M178 82 Q150 96 110 92 Q80 88 66 100 L66 140" fill="none" stroke="currentColor" stroke-width="3" opacity=".5"/>' +
      '<path d="M176 76 Q140 62 110 66 Q90 70 80 84" fill="none" stroke="#e57373" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="' + yer[0] + '" cy="' + yer[1] + '" r="9" fill="var(--accent,#4fc3f7)" opacity=".85"/></svg>';
  }

  /* ---------------- yapay zekâ yardımcıları ---------------- */
  async function acikla(ar, btn) {
    btn.disabled = true; var kutu = el('div.la-ai-kutu', { text: '…' }); btn.after(kutu);
    try { kutu.textContent = await iste([{ role: 'user', text: 'Explain this sentence word by word for a learner: grammar, roots, register, how a Syrian would actually use it, and a Modern Standard Arabic equivalent.\n\n' + ar }], sistem('Answer in ' + dilAdi() + ', concise, with Arabic words vocalised.'), 0.3); }
    catch (e) { kutu.textContent = t('la.aiHata', { e: e.message }); }
    btn.disabled = false;
  }
  async function kelimeSor(q, btn) {
    btn.disabled = true; var kutu = el('div.la-ai-kutu', { text: '…' }); btn.after(kutu);
    try { kutu.textContent = await iste([{ role: 'user', text: 'Give the Syrian (Idlib) colloquial word(s) for "' + q + '" with harakat, transliteration, ' + dilAdi() + ' meaning, MSA equivalent, two example sentences in dialect with translation, and regional variants (Aleppo, Damascus).' }], sistem(''), 0.3); }
    catch (e) { kutu.textContent = t('la.aiHata', { e: e.message }); }
    btn.disabled = false;
  }
  async function nedenAi(q, verilen, body, btn) {
    btn.disabled = true; var kutu = el('div.la-ai-kutu', { text: '…' }); body.appendChild(kutu);
    var dogru = typeof q.dogru === 'number' ? q.secenek[q.dogru] : q.dogru;
    try { kutu.textContent = await iste([{ role: 'user', text: 'Exercise type: ' + q.tur + '. Prompt: ' + (q.ar || q.metin || q.ses || '') + '. Correct answer: ' + dogru + '. Learner answered: ' + (verilen || '(nothing)') + '. Explain clearly and briefly why the correct answer is right and, if different, why the learner\'s answer is wrong; give a memory trick.' }], sistem(''), 0.3); }
    catch (e) { kutu.textContent = t('la.aiHata', { e: e.message }); }
    btn.disabled = false;
  }
  async function ogretmenRaporu(kutu, btn) {
    btn.disabled = true; kutu.innerHTML = '…';
    var gun = []; for (var i = 0; i < 7; i++) { var d = new Date(); d.setDate(d.getDate() - i); gun.push(K.gunluk(K.bugun(d))); }
    var hata = K.kayitlar('h:').filter(function (h) { return !h.cozuldu; }).slice(0, 40).map(function (h) { var x = K.oge(h.ref); return (x ? H.harekesiz(x.ar) + ' (' + (x.tr || '') + ')' : h.ref) + ' [' + h.tur + ' ×' + h.sayi + ']'; });
    var veri = { seviye: K.profil().seviye, hedef: K.profil().hedef, son7gun: gun.map(function (g) { return { gun: g.id.slice(2), xp: g.xp, soru: g.soru, dogru: g.dogru, yeni: g.yeni }; }), tekrarKartlari: K.kartlar().length, vadesiGelen: O.vadesiGelen(K.kartlar()).length, hatalar: hata, bitenDers: K.kayitlar('d:').length };
    try { kutu.innerHTML = ''; kutu.appendChild(metinKutu(await iste([{ role: 'user', text: 'Here is my learning data for the last week (JSON). Analyse my strengths and weaknesses and write a concrete 7-day study plan (15-30 min/day) using: lessons, spaced review, listening, shadowing, pronunciation clinic, writing, AI conversation. Data:\n' + JSON.stringify(veri) }], sistem('Write in ' + dilAdi() + ', structured with short headings and bullet points.'), 0.4))); }
    catch (e) { kutu.textContent = t('la.aiHata', { e: e.message }); }
    btn.disabled = false;
  }
  /* yazma düzeltme (yazma.js kullanır): {duzelt, aciklama, dogal} */
  async function yazDuzelt(metin) {
    var s = await iste([{ role: 'user', text: 'Correct this message written by a learner in Syrian colloquial Arabic. Reply ONLY JSON: {"duzelt":"<corrected version, same meaning, natural Idlib dialect, with harakat>","aciklama":"<short explanation of each mistake in ' + dilAdi() + '>","dogal":"<how a native would naturally write it in a WhatsApp chat, with harakat>","cevap":"<a short natural reply to the message, in dialect with harakat>"}\n\n' + metin }], sistem(''), 0.3);
    return jsonAl(s) || { aciklama: s };
  }

  /* ---------------- Ayarlar kartı: yapay zekâ ---------------- */
  function kart() {
    var c = ui.card({ key: 'la-ai', title: t('la.ai.kart'), icon: 'sparkles', desc: t('la.ai.kartM') });
    var body = el('div'); c.appendChild(body);
    function draw() {
      var a = FC.storage.get('ai', null) || { provider: 'gemini', key: '' };
      body.innerHTML = '';
      var sProv = el('select', null, Object.keys(PROV).map(function (p) { var o = el('option', { value: p, text: PROV[p].ad }); if (p === a.provider) o.selected = true; return o; }));
      var iKey = el('input', { type: 'password', value: a.key || '', autocomplete: 'off', dir: 'ltr' });
      var iModel = el('input', { type: 'text', value: a.model || '', autocomplete: 'off', dir: 'ltr', placeholder: t('la.ai.modelBos') });
      var cOn = el('input', { type: 'checkbox' }); cOn.checked = K.ayar().aiOnline !== false;
      var st = el('span.muted');
      var link = el('a', { href: '#', text: t('la.ai.al'), onclick: function (e) { e.preventDefault(); ui.openUrl(PROV[sProv.value].url); } });
      body.appendChild(el('div.ac-form', null, [
        el('label.field', null, [el('span.field-label', { text: t('la.ai.saglayici') }), sProv]),
        el('label.field', null, [el('span.field-label', { text: t('la.ai.model') }), iModel]),
        el('label.field.genis', null, [el('span.field-label', { text: t('la.ai.anahtar') }), iKey, el('span.field-hint', null, [link, ' · ', t('la.ai.not')])]),
        el('label.check.genis', null, [cOn, el('span', { text: t('la.ai.acik') })])
      ]));
      var bSave = el('button.btn.small.primary', { type: 'button', html: icon('check') + esc(t('la.ai.dene')) });
      bSave.addEventListener('click', async function () {
        var v = { provider: sProv.value, key: iKey.value.trim() }; if (iModel.value.trim()) v.model = iModel.value.trim();
        K.ayarYaz({ aiOnline: cOn.checked ? null : false });
        if (!v.key) { FC.storage.remove('ai'); ui.toast(t('la.ai.silindi')); draw(); return; }
        FC.storage.set('ai', v);
        bSave.disabled = true; st.textContent = '…';
        try { await iste([{ role: 'user', text: 'ping' }], 'Reply with the single word OK.', 0); st.textContent = t('la.ai.gecerli'); }
        catch (e) { st.textContent = /HTTP_(400|401|403)/.test(String(e.message)) ? t('la.ai.gecersiz') : t('la.ai.denenemedi'); }
        bSave.disabled = false;
      });
      body.appendChild(el('div.ac-row', null, [bSave, a.key ? el('button.btn.small.ghost', { type: 'button', text: t('la.ai.sil'), onclick: function () { FC.storage.remove('ai'); ui.toast(t('la.ai.silindi')); draw(); } }) : null,
        el('span.badge', { text: aiVar() ? t('la.ai.cevrimici') + ' · ' + PROV[aiCfg().provider].ad : t('la.ai.cevrimdisi') }), st]));
      // çevrimdışı çeviri paketi (ortak çekirdek: NLLB-200, Kuzey Levanten apc_Arab dahil)
      if (window.FCYZ && FCYZ.card) {
        var yz = FCYZ.card({ packs: ['mt'] });
        // bu programda çeviri kütüphanesi: havacılık terimleri + günlük konuşma + resmi ilişkiler (açıklama buna göre)
        var yaz = function () { yz.querySelectorAll('.fcyz-row div, .fcyz-row span, .fcyz-p').forEach(function (n) { if (n.children.length === 0 && /havacılık|aviation|الطيران/.test(n.textContent) && !n.dataset.la) { n.dataset.la = '1'; n.textContent = t('la.ai.mtAciklama'); } }); };
        try { new MutationObserver(yaz).observe(yz, { childList: true, subtree: true }); } catch (e) { }
        yaz(); body.appendChild(yz);
      }
    }
    draw();
    return c;
  }

  K.konusma = { aiVar: aiVar, iste: iste, sistem: sistem, telaffuz: telaffuz, golge: golge, rol: rol, acikla: acikla, kelimeSor: kelimeSor, nedenAi: nedenAi, ogretmenRaporu: ogretmenRaporu, yazDuzelt: yazDuzelt, kart: kart, jsonAl: jsonAl };
})();
