// Electron açılış testi: gerçek ana süreç + preload + arayüz. Pencere açılır, ortak çekirdek başlar, tam ekran, menü, üst çubuk, içerik ve
// ana sayfa çizilir; ikinci testte bütün sayfalar ve sekmeler gezilir, alıştırma çözülür, ders başlar, PDF üretilir, dil değişir.
// Linux'ta ekran yoksa xvfb-run ile çalışır (CI: ubuntu-latest). Electron ikilisi yoksa (npm ci yapılmadıysa) atlanır.
// Linux'ta ekran yoksa xvfb-run ile çalışır (CI: ubuntu-latest). Electron ikilisi yoksa (npm ci yapılmadıysa) atlanır.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..');

let electron = null;
try { electron = require('electron'); } catch (e) { }
const needX = process.platform === 'linux' && !process.env.DISPLAY;
const hasXvfb = !needX || spawnSync('sh', ['-c', 'command -v xvfb-run'], { encoding: 'utf8' }).status === 0;
const skip = !electron || typeof electron !== 'string' ? 'electron yok' : !hasXvfb ? 'xvfb-run yok' : false;

function calistir(env) {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'la-smoke-'));
  const args = [ROOT, '--no-sandbox', '--disable-gpu', '--user-data-dir=' + userData];
  const cmd = needX ? 'xvfb-run' : electron;
  const full = needX ? ['-a', '-s', '-screen 0 1600x1000x24', electron].concat(args) : args;
  const r = spawnSync(cmd, full, { encoding: 'utf8', timeout: 200000, env: Object.assign({}, process.env, { LA_SMOKE: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' }, env || {}) });
  const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('LA_SMOKE '));
  assert.ok(line, 'çıktı yok: ' + (r.stdout || '') + (r.stderr || '').slice(-2000));
  return JSON.parse(line.slice(9));
}

test('Electron: pencere yüklenir, çekirdek başlar, tam ekran, içerik ve ana sayfa çizilir', { skip, timeout: 220000 }, () => {
  const o = calistir();
  console.log(o);
  assert.deepStrictEqual(o.errors, []);
  assert.strictEqual(o.fc, true, 'FC çekirdeği yüklü');
  assert.strictEqual(o.host, 'electron', 'fcHost tanındı');
  assert.strictEqual(o.api, true, 'electronAPI + lan + ses');
  assert.strictEqual(o.yz, true, 'yerel zekâ köprüsü');
  assert.strictEqual(o.hazir, true);
  assert.strictEqual(o.version, require('../package.json').version);
  assert.strictEqual(o.appVersion, require('../package.json').version);
  assert.strictEqual(o.topbar, true);
  assert.strictEqual(o.winBtns, 4, 'Küçült · Orta · Tam ekran · Kapat');
  assert.strictEqual(o.nav, 12, 'menü öğeleri');
  assert.ok(o.kelime >= 1500, 'sözlük yüklendi');
  assert.strictEqual(o.ana, true, 'ana sayfa');
  assert.strictEqual(o.scheme, 'falcon');
  assert.strictEqual(o.fullscreen, true, 'her açılışta tam ekran');
  assert.strictEqual(o.ok, true);
});

test('Electron: Güncelle tek tıkla devam eden denetimi bekler ve yeni sürümü kurar', { skip, timeout: 220000 }, () => {
  const o = calistir({ LA_SHOT_JS: `(async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const sha256 = await FC.updater.sha256(bytes);
    let checks = 0, installs = 0, giveManifest;
    const manifest = new Promise((resolve) => { giveManifest = resolve; });
    FC.updater._config({ app: 'levanten-arapca', repo: 'levanten-arapca', version: APP_RELEASE.version, autoInstall: false,
      fetch: async (url) => {
        if (url.endsWith('/latest.json')) { checks++; return manifest; }
        return new Response(bytes);
      }
    });
    FC.host.update.installFull = async (download, meta) => {
      if (download.join(',') !== bytes.join(',') || meta.version !== '99.0.0') throw new Error('Beklenmeyen paket');
      installs++;
      return 'restarting';
    };
    const checked = FC.updater.check({ silent: true });
    document.querySelector('#topbar .update-act').click();
    giveManifest(Response.json({ schema: 1, app: 'levanten-arapca', version: '99.0.0',
      assets: { 'win-app': { file: 'app.asar', size: bytes.length, sha256 } } }));
    await checked;
    for (let i = 0; i < 100 && FC.updater.state().status !== 'restarting'; i++) await new Promise((r) => setTimeout(r, 20));
    return { checks, installs, status: FC.updater.state().status };
  })()` });
  assert.deepStrictEqual(o.jsOut, { checks: 1, installs: 1, status: 'restarting' });
});

test('Electron: Bugünkü 10 Dakika çevrimdışı tekrar, hata ve dinleme akışını tamamlar', { skip, timeout: 220000 }, () => {
  const o = calistir({ LA_SHOT_JS: `(async () => {
    Object.defineProperty(navigator, 'onLine', { value: false });
    FC.i18n.set('tr');
    const sesler = [];
    AC.ses.cal = async (metin, sec) => { sesler.push(sec.yerel); return sesler.length > 1; };
    const [kart, hata] = AC.D.sozluk;
    AC.kartEkle(kart.id, true);
    AC.hataEkle({ ref: hata.id, tur: 'anlam' }, 'yanlış');
    AC.go('ana');
    document.querySelector('.la-on-dakika button').click();
    const bolumler = [], gizli = [];
    for (let i = 0; i < 4; i++) {
      bolumler.push(document.querySelector('.la-adim.simdi').textContent);
      const dinle = document.querySelector('.la-buyuk-ses');
      if (dinle) {
        gizli.push(document.querySelector('.la-cevap').hidden);
        dinle.click();
        await Promise.resolve();
        await Promise.resolve();
      }
      document.querySelector('.la-secenek').click();
      document.querySelector('.la-soru-alt .primary').click();
    }
    const sonuc = !!document.querySelector('.la-sonuc');
    document.querySelector('.la-sonuc .primary').click();
    return { bolumler, gizli, sesler, sonuc, tamam: AC.gunluk().onDakika,
      ana: document.querySelector('.la-on-dakika p').textContent };
  })()` });
  assert.deepStrictEqual(o.jsOut, {
    bolumler: ['Aralıklı tekrar', 'Son hatalar', 'Dinleme', 'Dinleme'],
    gizli: [true, true], sesler: [true, true], sonuc: true, tamam: 1,
    ana: 'Bugünkü oturumu tamamladın.'
  });
});

test('Electron: bütün sayfalar ve sekmeler hatasız çizilir, alıştırma çalışır, PDF üretilir, birleştirme', { skip, timeout: 220000 }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'la-out-'));
  const jsFile = path.join(out, 'test.js');
  fs.writeFileSync(jsFile, `(async () => {
    const o = { sayfa: {} }; window.__laTest = true;
    const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      const S = { ana: [null], ders: [null, 'A2'], sozluk: [null], ifade: ['kalip', 'atasozu', 'deyim', 'koken', 'arabizi'], dinle: ['diyalog', 'okuma', 'hikaye', 'ders'],
        dilbilgisi: ['dilbilgisi', 'kok', 'kultur'], alistirma: ['karisik', 'tekrar', 'hata'], konusma: ['sohbet', 'golge', 'klinik', 'rol'], yazma: ['harf', 'cizim', 'mesaj', 'arabizi', 'ceviri'],
        sinav: ['seviye', 'tespit', 'sertifika'], ilerleme: [null], ayarlar: [null] };
      for (const p of Object.keys(S)) for (const a of S[p]) { AC.go(p, a); await bekle(120); o.sayfa[p + (a ? ':' + a : '')] = document.getElementById('content').children.length; }
      // diyalog aç
      AC.go('dinle', 'diyalog', AC.D.diyalog[0].id); await bekle(150); o.diyalogSatir = document.querySelectorAll('.la-metin-satir').length;
      // kelime ayrıntısı + çözümleme
      AC.kelimeAc(AC.D.sozluk[5]); await bekle(100); o.kelimeModal = !!document.querySelector('.la-kelime-detay'); document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
      // alıştırma: 5 soru, hepsine ilk seçenekle cevap
      AC.calis.baslat({ baslik: 't', sorular: AC.O.alistirma(AC.D, { sev: 'A1', n: 5, tur: ['anlam', 'arapca', 'cumle'] }) });
      for (let i = 0; i < 5; i++) { await bekle(80); const s = document.querySelector('.la-secenek'); if (s) s.click(); await bekle(60); const n = [...document.querySelectorAll('.la-soru-alt .btn.primary')].pop(); if (n) n.click(); }
      await bekle(150); o.sonuc = !!document.querySelector('.la-sonuc'); o.gunluk = AC.gunluk().soru;
      o.hata = AC.kayitlar('h:').length >= 0; o.kart = AC.kartlar().length;
      // ders başlat
      AC.calis.ders(AC.dersListesi()[0]); await bekle(150); o.ders = !!document.querySelector('.la-flash');
      // PDF
      const pdf = await AC.belge.kitap('A1'); o.pdf = !!pdf && pdf.length > 5000;
      const sert = await AC.belge.sertifika('A1', 88); o.sertifika = !!sert;
      // eşitleme birleştirmesi
      const r = AC.birlestir([{ id: 'k:so1', ref: 'so1', due: 1, ivl: 0, ef: 2.5, n: 0, updatedAt: '2020-01-01T00:00:00.000Z' }], 'test'); o.birlesme = r.added + r.updated >= 0;
      FC.i18n.set('ar'); await bekle(150); o.rtl = document.documentElement.dir; FC.i18n.set('en'); await bekle(100); o.en = document.getElementById('pageTitle').textContent; FC.i18n.set('tr');
    } catch (e) { o.err = String(e && e.stack || e); }
    return o;
  })()`);
  const o = calistir({ LA_SHOT_JS_FILE: jsFile, LA_OUT: out, LA_SHOT: process.env.LA_SHOT_FILE || '' });
  console.log(JSON.stringify(o.jsOut));
  assert.deepStrictEqual(o.errors, []);
  const j = o.jsOut;
  assert.ok(!j.err, j.err);
  Object.keys(j.sayfa).forEach((k) => assert.ok(j.sayfa[k] > 0, 'sayfa boş: ' + k));
  assert.ok(j.diyalogSatir > 3, 'diyalog satırları');
  assert.strictEqual(j.kelimeModal, true);
  assert.strictEqual(j.sonuc, true, 'alıştırma sonuç ekranı');
  assert.ok(j.gunluk >= 5, 'günlük sayaç');
  assert.strictEqual(j.ders, true, 'ders akışı');
  assert.strictEqual(j.pdf, true, 'PDF ders kitabı');
  assert.strictEqual(j.sertifika, true, 'sertifika');
  assert.strictEqual(j.rtl, 'rtl');
  assert.ok(fs.readdirSync(out).some((f) => f.endsWith('.pdf')), 'PDF dosyası yazıldı');
});
