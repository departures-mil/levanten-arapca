// Levanten Arapça — Electron ana süreç.
// Pencere, tam ekran açılış, sağ üst pencere düğmeleri, GitHub Releases güncellemesi (yama + tam dosya) ve ana süreç hata raporu
// ortak çekirdekten gelir (cekirdek/electron/fc-electron-main.js). Burada yalnız uygulamaya özgü IPC kalır:
// ilerleme dosyası (ilerleme.json), dosya kaydet/aç, PDF üretimi (sertifika, ders kitabı, günlük özet), ses motorları ve paketleri (ses.js),
// Wi-Fi eşitleme taşıyıcısı (lan.js) ve çevrimdışı çeviri (cekirdek/yerel-zeka).
const { app, BrowserWindow, ipcMain, dialog, shell, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

// Veri klasörü ASCII adla sabittir ve ASLA değişmez: %APPDATA%\LevantenArapca
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'LevantenArapca'));
app.setAppUserModelId('com.departuresmil.levantenarapca');

const fc = require('./cekirdek/electron/fc-electron-main');
const lan = require('./lan');
const ses = require('./ses');

const WWW = path.join(__dirname, 'www');
const SMOKE = !!process.env.LA_SMOKE;
const DATA_FILE = () => path.join(app.getPath('userData'), 'ilerleme.json');

const gotLock = SMOKE || app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

let win;
function createWindow() {
  win = new BrowserWindow(fc.windowOptions({
    minWidth: 1024, minHeight: 640,
    title: 'Levanten Arapça',
    backgroundColor: '#070b14',
    icon: path.join(WWW, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: false }
  }));
  fc.install(win, { channel: 'win-app' });
  // mikrofon izni (konuşma, telaffuz, gölge okuma): yalnız kendi sayfamız için
  win.webContents.session.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' || perm === 'clipboard-read' || perm === 'clipboard-sanitized-write'));
  win.webContents.session.setPermissionCheckHandler((wc, perm) => perm === 'media' || perm === 'clipboard-read' || perm === 'clipboard-sanitized-write');
  win.loadFile(path.join(WWW, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^https:\/\//i.test(url)) shell.openExternal(url); } });
  if (SMOKE) smoke();
}

// Electron açılış testi: pencere yüklendi mi, çekirdek başladı mı, içerik yüklendi mi, sayfalar çizildi mi?
// LA_SHOT=<dosya.png> ekran görüntüsü; LA_SHOT_JS(_FILE) önce çalışacak kod; LA_OUT=<klasör> window.__laDosyalar dosyaları.
function smoke() {
  const out = (o) => { process.stdout.write('LA_SMOKE ' + JSON.stringify(o) + '\n'); };
  const consoleErrors = [];
  win.webContents.on('console-message', (e, level, message) => { if (level >= 3) consoleErrors.push(String(message).slice(0, 300)); });
  const fail = setTimeout(() => { out({ ok: false, error: 'timeout' }); app.exit(2); }, 170000);
  win.webContents.on('did-finish-load', () => {
    setTimeout(async () => {
      try {
        const js = process.env.LA_SHOT_JS_FILE ? fs.readFileSync(process.env.LA_SHOT_JS_FILE, 'utf8') : process.env.LA_SHOT_JS;
        let jsOut = null;
        if (js) { jsOut = await win.webContents.executeJavaScript(js); await new Promise((r) => setTimeout(r, 900)); }
        const r = await win.webContents.executeJavaScript(`({
          fc: !!(window.FC && FC.updater && FC.topbar), host: window.FC && FC.host.kind, fcHost: !!window.fcHost, api: !!(window.electronAPI && window.electronAPI.lan && window.electronAPI.ses),
          yz: !!window.fcYerelZeka, hazir: !!window.__laHazir, version: window.APP_RELEASE && APP_RELEASE.version, scheme: document.documentElement.dataset.scheme,
          topbar: !!document.querySelector('#topbar .topbar-actions'), winBtns: document.querySelectorAll('#topbar .win-controls button').length,
          nav: document.querySelectorAll('#nav .nav-item').length, kelime: (window.LA_ICERIK && LA_ICERIK.sozluk.length) || 0, ana: !!document.querySelector('.la-ana'),
          title: document.title, errors: (window.__laErrors || []).slice(0, 5)
        })`);
        r.jsOut = jsOut;
        r.fullscreen = win.isFullScreen(); r.appVersion = app.getVersion(); r.userData = path.basename(app.getPath('userData'));
        r.errors = r.errors.concat(consoleErrors.filter((m) => !/net::|Failed to load resource|ERR_/.test(m)));
        if (process.env.LA_OUT) {
          const d = await win.webContents.executeJavaScript('window.__laDosyalar || {}');
          fs.mkdirSync(process.env.LA_OUT, { recursive: true });
          Object.keys(d).forEach((k) => fs.writeFileSync(path.join(process.env.LA_OUT, path.basename(k)), Buffer.from(String(d[k]), 'base64')));
        }
        if (process.env.LA_SHOT) { const img = await win.webContents.capturePage(); fs.writeFileSync(process.env.LA_SHOT, img.toPNG()); }
        clearTimeout(fail);
        out(Object.assign({ ok: r.fc && r.host === 'electron' && r.hazir && r.topbar && r.nav > 0 && r.kelime > 0 && r.ana && !r.errors.length }, r));
        app.exit(0);
      } catch (e) { out({ ok: false, error: String(e && e.message || e) }); app.exit(3); }
    }, 3000);
  });
}

app.whenReady().then(() => {
  if (!gotLock) return;
  lan.install({ app, ipcMain });
  ses.install({ app, ipcMain });
  // v1.0.3: paketler ortak depoda (cekirdek/yerel-zeka/fc-paket-deposu); eski kopyalar orada yeniden inmeden alınır
  try { require('./cekirdek/yerel-zeka/fc-yerel-zeka-main').install({ app, ipcMain }); } catch (e) { console.error('yerel zeka', e && e.message); }
  createWindow();
  app.on('activate', () => { if (!win || win.isDestroyed()) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ---- Diğer programlarda inmiş çevrimdışı zekâ paketlerini (hızlı çeviri NLLB-200, OCR, çalışma ortamı…) yeniden indirmeden kullan ----
// %APPDATA% altındaki bütün programların "yerel-zeka" klasörleri taranır. Bu programda olmayan ama başka programda kurulu paketler
// SABİT BAĞLANTI (hard link) ile bu programın klasörüne eklenir: internetten bir şey inmez, disk alanı iki kez harcanmaz, öbür program
// kaldırılsa bile dosyalar burada kalır. Sabit bağlantı yapılamazsa (farklı disk) kopyalanır. Yarım kalan aktarım bir sonraki açılışta tamamlanır.
function paylasilanZekaPaketleri() {
  const appData = app.getPath('appData');
  const hedefKok = path.join(app.getPath('userData'), 'yerel-zeka');
  const oku = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
  const hedefDurum = oku(path.join(hedefKok, 'durum.json')) || { packs: {} };
  hedefDurum.packs = hedefDurum.packs || {};
  function bagla(kaynak, hedef) {
    const st = fs.statSync(kaynak);
    if (st.isDirectory()) { fs.mkdirSync(hedef, { recursive: true }); for (const a of fs.readdirSync(kaynak)) bagla(path.join(kaynak, a), path.join(hedef, a)); return; }
    if (fs.existsSync(hedef) && fs.statSync(hedef).size === st.size) return;
    try { fs.linkSync(kaynak, hedef); } catch (e) { fs.copyFileSync(kaynak, hedef); }
  }
  let degisti = false;
  let adlar = []; try { adlar = fs.readdirSync(appData); } catch (e) { return; }
  for (const ad of adlar) {
    const kok = path.join(appData, ad, 'yerel-zeka');
    if (path.resolve(kok) === path.resolve(hedefKok)) continue;
    const d = oku(path.join(kok, 'durum.json'));
    if (!d || !d.packs) continue;
    for (const p of Object.keys(d.packs)) {
      if (hedefDurum.packs[p] || !fs.existsSync(path.join(kok, p))) continue;
      try {
        const gecici = path.join(hedefKok, p + '.paylasim');
        bagla(path.join(kok, p), gecici);
        fs.rmSync(path.join(hedefKok, p), { recursive: true, force: true });
        fs.renameSync(gecici, path.join(hedefKok, p));
        hedefDurum.packs[p] = Object.assign({}, d.packs[p], { kaynak: ad });
        degisti = true;
      } catch (e) { console.error('paket paylaşılamadı', p, e && e.message); }
    }
    if (!hedefDurum.settings && d.settings) { hedefDurum.settings = d.settings; degisti = true; }
  }
  if (degisti) {
    fs.mkdirSync(hedefKok, { recursive: true });
    const t = path.join(hedefKok, 'durum.json.tmp');
    fs.writeFileSync(t, JSON.stringify(hedefDurum, null, 1)); fs.renameSync(t, path.join(hedefKok, 'durum.json'));
  }
}

// ---- İlerleme dosyası (localStorage'a ek olarak diske de yazılır; atomik, .bak ile) ----
ipcMain.handle('data:load', () => {
  for (const f of [DATA_FILE(), DATA_FILE() + '.bak']) { try { const s = fs.readFileSync(f, 'utf8'); JSON.parse(s); return s; } catch (e) { /* sıradaki */ } }
  return null;
});
ipcMain.handle('data:save', (e, json) => {
  try {
    JSON.parse(json);
    const f = DATA_FILE(), tmp = f + '.tmp';
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(tmp, json, 'utf8');
    if (fs.existsSync(f)) { try { fs.copyFileSync(f, f + '.bak'); } catch (err) { /* önemli değil */ } }
    fs.renameSync(tmp, f);
    return true;
  } catch (err) { return false; }
});

// ---- Dosya kaydetme / açma ----
ipcMain.handle('file:save', async (e, o) => {
  o = o || {};
  const r = await dialog.showSaveDialog(win, { defaultPath: String(o.name || 'yedek.json'), filters: o.filters || [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return null;
  if (o.base64) fs.writeFileSync(r.filePath, Buffer.from(String(o.base64), 'base64'));
  else fs.writeFileSync(r.filePath, String(o.text == null ? '' : o.text), 'utf8');
  return r.filePath;
});
ipcMain.handle('file:open', async (e, o) => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: (o && o.filters) || [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const st = fs.statSync(r.filePaths[0]);
  if (st.size > 40 * 1024 * 1024) return { name: path.basename(r.filePaths[0]), text: null };
  return { name: path.basename(r.filePaths[0]), text: fs.readFileSync(r.filePaths[0], 'utf8') };
});
ipcMain.handle('file:showItem', (e, p) => { try { shell.showItemInFolder(String(p)); return true; } catch (err) { return false; } });

// ---- PDF: verilen tam HTML gizli pencerede A4 olarak basılır (sertifika, ders kitabı, günlük özet) ----
ipcMain.handle('pdf:yap', async (e, o) => {
  o = o || {};
  const w = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { sandbox: true, javascript: false } });
  try {
    const tmp = path.join(app.getPath('temp'), 'la-pdf-' + Date.now() + '.html');
    fs.writeFileSync(tmp, String(o.html || ''), 'utf8');
    await w.loadFile(tmp);
    await new Promise((r) => setTimeout(r, 400));
    const buf = await w.webContents.printToPDF({ pageSize: 'A4', landscape: !!o.yatay, printBackground: true, margins: { marginType: 'none' } });
    try { fs.unlinkSync(tmp); } catch (err) { }
    return buf.toString('base64');
  } finally { if (!w.isDestroyed()) w.destroy(); }
});

// ---- Bildirim (iş bitince sağ altta) ----
ipcMain.handle('bildir', (e, o) => {
  try { if (Notification.isSupported()) new Notification({ title: String(o && o.baslik || 'Levanten Arapça'), body: String(o && o.metin || ''), icon: path.join(WWW, 'assets', 'icon.png') }).show(); return true; } catch (err) { return false; }
});
require('./section-service').install({app, ipcMain, safeStorage:require('electron').safeStorage,
  trusted:e => win && e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame &&
    e.senderFrame.url.split('#')[0] === require('url').pathToFileURL(path.join(WWW,'index.html')).href.split('#')[0]});
