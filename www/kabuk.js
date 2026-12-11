/* Levanten Arapça — ortak çekirdek kabuğu (www/cekirdek/fc-core.js).
   Burada: çekirdeğin başlatılması, sağ üst sıra (Duyuru · Asistan · Eşitle · Wi-Fi · Güncelle · Tema · Dil | Küçült · Orta · Tam ekran · Kapat),
   ayarlar düzeni (Admin ile iletişim EN SON), Kullanım Limitleri, ilk açılış, "neler yeni", duyurular, çökme raporu,
   haftalık ilerleme raporu (Telegram — kullanıcının KENDİ botu, isteğe bağlı) ve günlük hatırlatma bildirimi.
   En son yüklenir; diğer modüller window.AC'yi doldurmuştur. */
(function () {
  'use strict';
  var K = window.AC, ui = FC.ui, el = ui.el, esc = ui.esc, icon = ui.icon, t = K.t;
  var APP = 'levanten-arapca', REPO = 'levanten-arapca';
  var REL = window.APP_RELEASE || { version: '0.0.0', notes: {} };
  var VER = REL.version;
  var OB = { firebase: false };
  var tb = null;

  window.__laErrors = [];
  window.addEventListener('error', function (e) { if (e && e.message) window.__laErrors.push(String(e.message)); });
  window.addEventListener('unhandledrejection', function (e) { window.__laErrors.push('rejection: ' + String(e && e.reason && (e.reason.message || e.reason))); });

  function usageCard() {
    var c = FC.usage.card({ firebase: false, providers: ['gemini', 'openai', 'anthropic', 'groq'] });
    c.appendChild(el('div.notice.ok', { text: t('la.kul.not') }));
    return c;
  }
  function raporKart() {
    var k = ui.card({ key: 'la-rapor', title: t('la.tg.kart'), icon: 'bell', desc: t('la.tg.kartM') });
    var a = K.ayar().tg || {};
    var ad = el('input', { type: 'text', value: K.ayar().ad || '', placeholder: t('la.tg.adPh') });
    var tok = el('input', { type: 'password', value: a.token || '', dir: 'ltr', autocomplete: 'off' });
    var chat = el('input', { type: 'text', value: a.chat || '', dir: 'ltr' });
    var hat = el('input', { type: 'checkbox' }); hat.checked = K.ayar().hatirlat !== false;
    k.appendChild(el('div.ac-form', null, [
      el('label.field', null, [el('span.field-label', { text: t('la.tg.ad') }), ad, el('span.field-hint', { text: t('la.tg.adM') })]),
      el('label.check.genis', null, [hat, el('span', { text: t('la.tg.hatirlat') })]),
      el('label.field', null, [el('span.field-label', { text: t('la.tg.token') }), tok]),
      el('label.field', null, [el('span.field-label', { text: t('la.tg.chat') }), chat, el('span.field-hint', { text: t('la.tg.chatM') })])
    ]));
    k.appendChild(el('div.ac-row', null, [
      el('button.btn.small.primary', { type: 'button', html: icon('check') + esc(t('la.kaydet')), onclick: function () { K.ayarYaz({ ad: ad.value.trim() || null, hatirlat: hat.checked ? null : false, tg: tok.value.trim() && chat.value.trim() ? { token: tok.value.trim(), chat: chat.value.trim() } : null }); ui.toast(t('ac.kaydedildi'), 'ok'); } }),
      el('button.btn.small.ghost', { type: 'button', text: t('la.tg.simdi'), onclick: function () { haftalik(true); } })
    ]));
    return k;
  }
  function ozetMetin() {
    var xp = 0, soru = 0, dogru = 0, yeni = 0, gun = 0;
    for (var i = 0; i < 7; i++) { var d = new Date(); d.setDate(d.getDate() - i); var g = K.gunluk(K.bugun(d)); xp += g.xp || 0; soru += g.soru || 0; dogru += g.dogru || 0; yeni += g.yeni || 0; if (g.xp) gun++; }
    return t('la.tg.metin', { s: K.profil().seviye || '—', xp: xp, g: gun, y: yeni, d: soru ? Math.round(dogru / soru * 100) : 0, seri: K.seri(), k: K.kartlar().length });
  }
  async function haftalik(zorla) {
    var a = K.ayar().tg; if (!a || !a.token || !a.chat) { if (zorla) ui.toast(t('la.tg.eksik'), 'warn'); return; }
    var son = K.ayar().tgSon ? new Date(K.ayar().tgSon).getTime() : 0;
    if (!zorla && Date.now() - son < 7 * 86400000) return;
    try {
      var r = await fetch('https://api.telegram.org/bot' + encodeURIComponent(a.token) + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: a.chat, text: '📘 ' + t('la.app') + '\n' + ozetMetin() }) });
      if (r.ok) { K.ayarYaz({ tgSon: K.now() }); if (zorla) ui.toast(t('la.tg.gitti'), 'ok'); } else if (zorla) ui.toast('Telegram HTTP ' + r.status, 'error');
    } catch (e) { if (zorla) ui.toast(String(e.message), 'error'); }
  }
  /* günlük hatırlatma: akşam 19.00'dan sonra hedef tamamlanmadıysa bir kez bildirim */
  function hatirlat() {
    if (K.ayar().hatirlat === false) return;
    var s = new Date(); if (s.getHours() < 19) return;
    var g = K.gunluk(); if ((g.xp || 0) >= (K.profil().hedef || 50) || K.ayar().hatirlatildi === K.bugun()) return;
    K.ayarYaz({ hatirlatildi: K.bugun() });
    K.bildir(t('la.app'), t('la.hatirlatMetin', { n: (K.profil().hedef || 50) - (g.xp || 0), s: K.seri() }));
  }
  function buildSettings(grid, cards) {
    FC.settings.build(grid, { cards: cards.concat([raporKart(), usageCard()]), usage: false, about: { version: VER }, onboarding: OB });
  }
  function topbar() {
    if (tb) return;
    var seri = el('span.la-seri-top', { id: 'laSeri', title: t('la.seri') });
    tb = FC.topbar.mount(document.getElementById('topbar'), {
      before: [seri, FC.announcements.button()],
      oneClickUpdate: FC.host.kind === 'electron',
      sync: { state: 'off', onClick: function () { K.esitle.sync(true); } },
      lan: { state: 'off', onClick: function () { K.wifi.dialog(); } }
    });
  }
  K.kabuk = {
    buildSettings: buildSettings, version: VER,
    setSync: function (s) { if (tb) tb.setSync(s); },
    setLan: function (s) { if (tb) tb.setLan(s); }
  };

  async function start() {
    FC.init({ app: APP, repo: REPO, version: VER, setupChannel: 'win-setup', autoInstall: FC.host.kind !== 'electron', announcements: true, whatsnew: false, onboarding: false });
    await K.load();
    K.renderNav(); topbar(); K.render();
    K.gunlukEkle({ dk: 0 });
    var vb = document.getElementById('verBadge'); if (vb) vb.textContent = 'v' + VER;
    var sp = document.getElementById('splash'); if (sp) sp.remove();
    if (K.esitle) K.esitle.start(); if (K.wifi) K.wifi.start();
    window.__laHazir = true;
    // çalışma süresi: pencere görünürken dakika say
    setInterval(function () { if (document.visibilityState === 'visible') K.gunlukEkle({ dk: 1 }); hatirlat(); }, 60000);
    setTimeout(function () { haftalik(false); }, 15000);
    var wn = FC.whatsnew.start({ version: VER, notes: function (v) { return v === VER ? REL.notes : null; } });
    if (!wn) setTimeout(function () { FC.onboarding.maybeStart(OB); }, 700);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
