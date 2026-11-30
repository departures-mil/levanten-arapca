/* Levanten Arapça — ses motorları ve ses paketleri (ana süreç).
   Paketler (GitHub Releases: departures-mil/levanten-arapca, etiket ses-paketleri-v1, paketler.json):
     piper        Piper çevrimdışı konuşma sentezi (Windows, espeak-ng verisiyle)
     ses-kareem   Levanten (Ürdün) erkek sesi — ar_JO-kareem-medium (Piper, MIT)
     whisper      whisper.cpp çevrimdışı konuşma tanıma (Windows)
     whisper-model  Whisper large-v3-turbo modeli (çok dilli, Arapça dahil; ~1,6 GB)
     gercek       (varsa) gerçek insan kayıtları: index.json { "<sadeleştirilmiş arapça>": "dosya.mp3" }
   Paketler <userData>/ses-paketleri altına iner: program güncellemelerinden etkilenmez, bir kez iner. İndirme yüzde + inen/toplam MB +
   kalan MB + hız ile bildirilir, yarıda kalırsa kaldığı yerden devam eder, SHA-256 doğrulanır; zip dosyaları Windows'un tar aracıyla açılır.
   Ses önbelleği: <userData>/ses-onbellek (çevrim içi Suriye sesiyle ya da Piper ile üretilen her ses bir kez üretilir, sonra internetsiz çalar).
   IPC: ses:durum · ses:kur (paketler) · ses:iptal · ses:sil (paket) · ses:piper {metin, hiz} → wav · ses:tani (wav) → metin
        ses:onbellekOku (anahtar) · ses:onbellekYaz (anahtar, veri, uzanti) · ses:onbellekEksik (anahtarlar) · ses:onbellekBilgi · ses:onbellekTemizle · ses:gercek (anahtar) */
'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const os = require('os');
const { spawn, execFile } = require('child_process');

const REL = 'https://github.com/departures-mil/levanten-arapca/releases/download/ses-paketleri-v1/';

function install(opt) {
  const { app, ipcMain } = opt;
  // Ses paketleri ortak çevrimdışı depoda (D:\ClaudeCevrimdisiPaketler\levanten-ses gibi); eski <userData>/ses-paketleri yeniden inmeden taşınır
  const eskiKok = path.join(app.getPath('userData'), 'ses-paketleri');
  let root = opt.dir;
  if (!root) { try { root = require('./cekirdek/yerel-zeka/fc-paket-deposu').alt('levanten-ses'); } catch (e) { root = eskiKok; } }
  // Kalıcı ses arşivi (üretilen her ses bir dosya): ortak depoda, sistem dışı diskte (D:\ClaudeCevrimdisiPaketler\levanten-ses-arsivi).
  // RAM'de tutulmaz; yalnızca çalınan tek ses o an okunur. Eski <userData>/ses-onbellek arka planda, hiçbir dosya kaybolmadan buraya taşınır.
  const eskiCache = path.join(app.getPath('userData'), 'ses-onbellek');
  let cache = eskiCache;
  if (!opt.dir) { try { cache = require('./cekirdek/yerel-zeka/fc-paket-deposu').alt('levanten-ses-arsivi'); } catch (e) { cache = eskiCache; } }
  const tasima = { calisiyor: false, done: 0, total: 0 };
  const EXT = ['.mp3', '.wav', '.ogg', '.webm'];
  function sesDosyasi(h) {   // önce yeni yer, taşıma bitmediyse eski yer
    for (const kok of cache === eskiCache ? [cache] : [cache, eskiCache]) for (const ext of EXT) { const p = path.join(kok, h.slice(0, 2), h + ext); if (fs.existsSync(p)) return p; }
    return null;
  }
  /* dosya dosya taşı: kopyala → boyutu doğrula → eskisini sil; yenide aynısı varsa yalnız eskisini sil. Yarıda kalırsa sonraki açılışta sürer. */
  async function arsivTasi() {
    if (cache === eskiCache || !fs.existsSync(eskiCache) || tasima.calisiyor) return;
    tasima.calisiyor = true;
    try {
      const dirs = await fs.promises.readdir(eskiCache, { withFileTypes: true });
      const isler = [];
      for (const d of dirs) if (d.isDirectory()) for (const f of await fs.promises.readdir(path.join(eskiCache, d.name))) isler.push([d.name, f]);
      tasima.total = isler.length; tasima.done = 0;
      for (const [d, f] of isler) {
        const k = path.join(eskiCache, d, f), h = path.join(cache, d, f);
        try {
          if (/\.aktariliyor$/.test(f)) { await fs.promises.unlink(k); continue; }
          const ks = (await fs.promises.stat(k)).size;
          let hs = -1; try { hs = (await fs.promises.stat(h)).size; } catch (e) { }
          if (hs !== ks) {
            await fs.promises.mkdir(path.dirname(h), { recursive: true });
            await fs.promises.copyFile(k, h + '.aktariliyor');
            if ((await fs.promises.stat(h + '.aktariliyor')).size !== ks) { await fs.promises.unlink(h + '.aktariliyor'); continue; }
            await fs.promises.rename(h + '.aktariliyor', h);
          }
          await fs.promises.unlink(k);
        } catch (e) { /* bu dosya kalır; sonraki açılışta yeniden denenir */ }
        tasima.done++;
      }
      for (const d of await fs.promises.readdir(eskiCache)) { try { await fs.promises.rmdir(path.join(eskiCache, d)); } catch (e) { } }
      try { await fs.promises.rmdir(eskiCache); } catch (e) { }
    } catch (e) { /* */ } finally { tasima.calisiyor = false; }
  }
  setTimeout(() => { arsivTasi(); }, 4000);
  const listeners = new Set();
  let manifest = null, busy = null, iptal = false;

  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
  const state = () => readJson(path.join(root, 'durum.json'), { packs: {} });
  const saveState = (s) => { fs.mkdirSync(root, { recursive: true }); const t = path.join(root, 'durum.json.tmp'); fs.writeFileSync(t, JSON.stringify(s, null, 1)); fs.renameSync(t, path.join(root, 'durum.json')); };
  const emit = (ev) => { for (const wc of listeners) { try { if (!wc.isDestroyed()) wc.send('ses:ilerleme', ev); } catch (e) { } } };

  function get(url, headers, redirects = 8) {
    return new Promise((res, rej) => {
      const req = https.get(url, { headers: Object.assign({ 'user-agent': 'levanten-arapca' }, headers || {}) }, (r) => {
        if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location && redirects > 0) { r.resume(); res(get(new URL(r.headers.location, url).toString(), headers, redirects - 1)); return; }
        res(r);
      });
      req.on('error', rej);
      req.setTimeout(60000, () => req.destroy(new Error('ZAMAN_ASIMI')));
    });
  }
  async function getJson(url) {
    const r = await get(url); if (r.statusCode !== 200) { r.resume(); throw new Error('HTTP_' + r.statusCode); }
    let s = ''; r.setEncoding('utf8'); for await (const c of r) s += c; return JSON.parse(s);
  }
  async function loadManifest() { if (!manifest) manifest = await getJson(REL + 'paketler.json'); return manifest; }
  function sha256(file) {
    return new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej); });
  }
  /* tek dosya: kaldığı yerden devam (Range), ilerleme olayı */
  async function indir(f, hedef, ilerle) {
    const part = hedef + '.part';
    let have = 0; try { have = fs.statSync(part).size; } catch (e) { }
    if (f.size && have > f.size) { fs.unlinkSync(part); have = 0; }
    if (!f.size || have < f.size) {
      const r = await get(f.url, have ? { Range: 'bytes=' + have + '-' } : null);
      if (r.statusCode === 200 && have) { have = 0; try { fs.unlinkSync(part); } catch (e) { } }
      else if (r.statusCode !== 206 && r.statusCode !== 200) { r.resume(); throw new Error('HTTP_' + r.statusCode); }
      await new Promise((res, rej) => {
        const ws = fs.createWriteStream(part, { flags: have ? 'a' : 'w' });
        r.on('data', (c) => { if (iptal) { r.destroy(new Error('IPTAL')); return; } have += c.length; ilerle(c.length); });
        r.on('error', rej); ws.on('error', rej); ws.on('finish', res); r.pipe(ws);
      });
    }
    if (f.sha256) { const h = await sha256(part); if (h !== f.sha256) { fs.unlinkSync(part); throw new Error('SHA256'); } }
    fs.renameSync(part, hedef);
  }
  function ac(zip, dir) {
    return new Promise((res, rej) => {
      fs.mkdirSync(dir, { recursive: true });
      execFile(process.platform === 'win32' ? 'tar' : 'unzip', process.platform === 'win32' ? ['-xf', zip, '-C', dir] : ['-o', '-q', zip, '-d', dir], { windowsHide: true }, (e) => e ? rej(e) : res());
    });
  }
  async function kur(ids) {
    if (busy) return { ok: false, error: 'MESGUL' };
    iptal = false;
    busy = (async () => {
      const m = await loadManifest();
      const list = ids.filter((id) => m.packs && m.packs[id]);
      const toplam = list.reduce((a, id) => a + m.packs[id].files.reduce((b, f) => b + (f.size || 0), 0), 0);
      let inen = 0, t0 = Date.now(), son = 0, hiz = 0, sonInen = 0, sonT = t0;
      const ilerle = (n, id) => {
        inen += n; const t = Date.now();
        if (t - sonT > 700) { hiz = (inen - sonInen) / ((t - sonT) / 1000); sonInen = inen; sonT = t; }
        if (t - son > 200) { son = t; emit({ tur: 'ilerleme', paket: id, done: inen, total: toplam, pct: toplam ? Math.min(100, inen / toplam * 100) : 0, remaining: Math.max(0, toplam - inen), speed: hiz }); }
      };
      for (const id of list) {
        const p = m.packs[id], dir = path.join(root, id);
        fs.mkdirSync(dir, { recursive: true });
        for (const f of p.files) {
          const hedef = path.join(dir, f.name);
          if (fs.existsSync(hedef) && (!f.size || fs.statSync(hedef).size === f.size)) { ilerle(f.size || 0, id); continue; }
          await indir(f, hedef, (n) => ilerle(n, id));
          if (f.extract) { emit({ tur: 'aciliyor', paket: id }); await ac(hedef, dir); try { fs.unlinkSync(hedef); fs.writeFileSync(hedef + '.acildi', ''); } catch (e) { } }
        }
        const s = state(); s.packs[id] = { version: p.version || 1, at: new Date().toISOString() }; saveState(s);
        emit({ tur: 'paket', paket: id });
      }
      emit({ tur: 'bitti', done: toplam, total: toplam });
      return { ok: true };
    })();
    try { return await busy; } catch (e) { emit({ tur: 'hata', error: String(e.message || e) }); return { ok: false, error: String(e.message || e) }; } finally { busy = null; }
  }
  function bul(dir, ad) {
    try {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isFile() && e.name.toLowerCase() === ad.toLowerCase()) return p;
        if (e.isDirectory()) { const r = bul(p, ad); if (r) return r; }
      }
    } catch (e) { }
    return null;
  }
  function yollar() {
    const s = state().packs;
    return {
      piper: s.piper ? (bul(path.join(root, 'piper'), 'piper.exe') || bul(path.join(root, 'piper'), 'piper')) : null,
      ses: s['ses-kareem'] ? bul(path.join(root, 'ses-kareem'), 'ar_JO-kareem-medium.onnx') : null,
      whisper: s.whisper ? (bul(path.join(root, 'whisper'), 'whisper-cli.exe') || bul(path.join(root, 'whisper'), 'main.exe')) : null,
      model: s['whisper-model'] ? bul(path.join(root, 'whisper-model'), 'ggml-large-v3-turbo.bin') : null,
      gercek: s.gercek ? path.join(root, 'gercek') : null
    };
  }
  function dizinBoyut(d) {
    let n = 0; try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); n += e.isDirectory() ? dizinBoyut(p) : fs.statSync(p).size; } } catch (e) { }
    return n;
  }
  function tmp(ext) { return path.join(os.tmpdir(), 'la-' + process.pid + '-' + crypto.randomBytes(6).toString('hex') + ext); }
  const anahtar = (k) => crypto.createHash('sha1').update(String(k)).digest('hex');

  // ---- Arka plan bekçisi: eski klasörü taşı, eksik ses paketlerinin hepsini indir, bitince bildir ----
  async function bekci() {
    try {
      if (path.resolve(root) !== path.resolve(eskiKok) && fs.existsSync(eskiKok)) {
        const deposu = require('./cekirdek/yerel-zeka/fc-paket-deposu');
        const eski = readJson(path.join(eskiKok, 'durum.json'), { packs: {} });
        for (const id of Object.keys(eski.packs || {})) {
          const k = path.join(eskiKok, id); if (!fs.existsSync(k)) continue;
          if (state().packs[id] && fs.existsSync(path.join(root, id))) { fs.rmSync(k, { recursive: true, force: true }); continue; }
          try { emit({ tur: 'aktariliyor', paket: id }); await deposu.aktar(k, path.join(root, id), true); const s = state(); s.packs[id] = eski.packs[id]; saveState(s); } catch (e) { console.error('[ses] aktarılamadı', id, e && e.message); }
        }
        try { if (!fs.readdirSync(eskiKok).some((x) => x !== 'durum.json')) fs.rmSync(eskiKok, { recursive: true, force: true }); } catch (e) { }
      }
      if (readJson(path.join(root, 'ayar.json'), {}).otomatik === false) return planla(6 * 3600e3);
      manifest = null; const m = await loadManifest(), s = state();
      const eksik = Object.keys(m.packs || {}).filter((id) => !s.packs[id] || !fs.existsSync(path.join(root, id)) || String(s.packs[id].version) !== String(m.packs[id].version || 1));
      if (!eksik.length) return planla(6 * 3600e3);
      if (busy) return planla(10 * 60e3);
      const r = await kur(eksik);
      if (!r.ok) return planla(10 * 60e3);
      try {
        const { Notification } = require('electron'); const l = String(app.getLocale() || 'tr').slice(0, 2);
        const t = l === 'ar' ? ['حزم الصوت جاهزة', 'تم تثبيت ' + eksik.length + ' حزمة صوتية دون اتصال.'] : l === 'en' ? ['Voice packs ready', eksik.length + ' offline voice pack(s) installed.'] : ['Ses paketleri hazır', eksik.length + ' çevrimdışı ses paketi kuruldu. Konum: ' + root];
        if (Notification.isSupported()) new Notification({ title: t[0], body: t[1] }).show();
      } catch (e) { }
      planla(6 * 3600e3);
    } catch (e) { planla(10 * 60e3); } // internet yok: 10 dk sonra kaldığı yerden
  }
  let bekciZ = null;
  function planla(ms) { clearTimeout(bekciZ); bekciZ = setTimeout(bekci, ms); if (bekciZ.unref) bekciZ.unref(); }
  if (opt.bekci !== false) planla(25000);

  ipcMain.handle('ses:durum', async (e) => {
    listeners.add(e.sender);
    const y = yollar();
    let m = null; try { m = await loadManifest(); } catch (err) { }
    const boyut = {}; if (m && m.packs) Object.keys(m.packs).forEach((id) => { boyut[id] = m.packs[id].files.reduce((a, f) => a + (f.size || 0), 0); });
    return { piper: !!(y.piper && y.ses), whisper: !!(y.whisper && y.model), gercek: !!y.gercek, kurulu: state().packs, boyut, manifest: !!m, mesgul: !!busy, platform: process.platform, kok: root };
  });
  ipcMain.handle('ses:kur', (e, ids) => { listeners.add(e.sender); return kur(Array.isArray(ids) ? ids : []); });
  ipcMain.handle('ses:iptal', () => { iptal = true; return true; });
  ipcMain.handle('ses:sil', (e, id) => {
    try { fs.rmSync(path.join(root, String(id).replace(/[^\w-]/g, '')), { recursive: true, force: true }); const s = state(); delete s.packs[id]; saveState(s); return true; } catch (err) { return false; }
  });
  ipcMain.handle('ses:piper', async (e, o) => {
    const y = yollar(); if (!y.piper || !y.ses) throw new Error('PIPER_YOK');
    const out = tmp('.wav');
    const hiz = Math.max(0.5, Math.min(1.5, +(o && o.hiz) || 1));
    await new Promise((res, rej) => {
      const p = spawn(y.piper, ['--model', y.ses, '--output_file', out, '--length_scale', String((1 / hiz).toFixed(2)), '--sentence_silence', '0.25'], { cwd: path.dirname(y.piper), windowsHide: true });
      let err = ''; p.stderr.on('data', (d) => { err += d; if (err.length > 4000) err = err.slice(-4000); });
      p.on('error', rej); p.on('close', (c) => c === 0 ? res() : rej(new Error('PIPER_' + c + ' ' + err.slice(-300))));
      p.stdin.end(String(o && o.metin || '') + '\n', 'utf8');
    });
    const b = fs.readFileSync(out); try { fs.unlinkSync(out); } catch (err) { }
    return b;
  });
  ipcMain.handle('ses:tani', async (e, wav) => {
    const y = yollar(); if (!y.whisper || !y.model) throw new Error('WHISPER_YOK');
    const f = tmp('.wav'); fs.writeFileSync(f, Buffer.from(wav));
    try {
      const txt = await new Promise((res, rej) => {
        const p = spawn(y.whisper, ['-m', y.model, '-l', 'ar', '-nt', '-np', '-t', String(Math.max(2, Math.min(8, os.cpus().length - 1))), '-f', f], { cwd: path.dirname(y.whisper), windowsHide: true });
        let s = '', err = ''; p.stdout.on('data', (d) => { s += d; }); p.stderr.on('data', (d) => { err += d; if (err.length > 4000) err = err.slice(-4000); });
        p.on('error', rej); p.on('close', (c) => c === 0 ? res(s) : rej(new Error('WHISPER_' + c + ' ' + err.slice(-300))));
      });
      return String(txt).replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
    } finally { try { fs.unlinkSync(f); } catch (err) { } }
  });
  ipcMain.handle('ses:onbellekOku', (e, k) => {
    const h = anahtar(k);
    const p = sesDosyasi(h); return p ? { veri: fs.readFileSync(p), tur: path.extname(p).slice(1) } : null;
  });
  ipcMain.handle('ses:onbellekYaz', (e, k, veri, ext) => {
    try { const h = anahtar(k), d = path.join(cache, h.slice(0, 2)); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, h + '.' + String(ext || 'wav').replace(/\W/g, '')), Buffer.from(veri)); return true; } catch (err) { return false; }
  });
  /* toplu denetim: verilen anahtarlardan önbellekte OLMAYANLARIN sırası (bir çağrıda binlerce ses) */
  ipcMain.handle('ses:onbellekEksik', (e, list) => {
    const out = [];
    (Array.isArray(list) ? list : []).forEach((k, i) => {
      if (!sesDosyasi(anahtar(k))) out.push(i);
    });
    return out;
  });
  ipcMain.handle('ses:onbellekBilgi', () => {
    let n = 0;
    for (const kok of cache === eskiCache ? [cache] : [cache, eskiCache]) { try { fs.readdirSync(kok).forEach((d) => { try { n += fs.readdirSync(path.join(kok, d)).filter((f) => !/\.aktariliyor$/.test(f)).length; } catch (e) { } }); } catch (e) { } }
    return { adet: n, bayt: dizinBoyut(cache) + (cache === eskiCache ? 0 : dizinBoyut(eskiCache)), paket: dizinBoyut(root), yol: cache, paketYol: root, tasima: tasima.calisiyor ? { done: tasima.done, total: tasima.total } : null };
  });
  ipcMain.handle('ses:onbellekTemizle', () => { try { fs.rmSync(cache, { recursive: true, force: true }); fs.rmSync(eskiCache, { recursive: true, force: true }); fs.mkdirSync(cache, { recursive: true }); return true; } catch (e) { return false; } });
  ipcMain.handle('ses:arsivAc', () => { try { fs.mkdirSync(cache, { recursive: true }); require('electron').shell.openPath(cache); return true; } catch (e) { return false; } });
  ipcMain.handle('ses:gercek', (e, k) => {
    const y = yollar(); if (!y.gercek) return null;
    const idx = readJson(path.join(y.gercek, 'index.json'), null); if (!idx || !idx[k]) return null;
    const p = path.join(y.gercek, path.basename(idx[k])); return fs.existsSync(p) ? { veri: fs.readFileSync(p), tur: path.extname(p).slice(1) } : null;
  });
  return { yollar };
}
module.exports = { install, REL };
