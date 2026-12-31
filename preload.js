// Levanten Arapça — preload.
// window.fcHost (ortak çekirdek: pencere düğmeleri, güncelleme, asistan paylaşımı) + window.fcYerelZeka (çevrimdışı çeviri)
// + window.electronAPI (ilerleme verisi, dosya, PDF, bildirim, ses motorları ve paketleri, Wi-Fi eşitleme taşıyıcısı).
const { contextBridge, ipcRenderer } = require('electron');
const os = require('os');
require('./cekirdek/electron/fc-preload.js');
try { require('./cekirdek/yerel-zeka/fc-yerel-zeka-preload').expose(contextBridge, ipcRenderer); } catch (e) { /* yerel zekâ yoksa program yine çalışır */ }

contextBridge.exposeInMainWorld('electronAPI', {
  shell: 'fc',
  computer: os.hostname(),
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (json) => ipcRenderer.invoke('data:save', json),
  saveFile: (opts) => ipcRenderer.invoke('file:save', opts),
  openFile: (opts) => ipcRenderer.invoke('file:open', opts),
  showItem: (p) => ipcRenderer.invoke('file:showItem', p),
  pdf: (o) => ipcRenderer.invoke('pdf:yap', o),
  bildir: (o) => ipcRenderer.invoke('bildir', o),
  ses: {
    durum: () => ipcRenderer.invoke('ses:durum'),
    kur: (ids) => ipcRenderer.invoke('ses:kur', ids),
    iptal: () => ipcRenderer.invoke('ses:iptal'),
    sil: (id) => ipcRenderer.invoke('ses:sil', id),
    piper: (o) => ipcRenderer.invoke('ses:piper', o),
    tani: (wav) => ipcRenderer.invoke('ses:tani', wav),
    onbellekOku: (k) => ipcRenderer.invoke('ses:onbellekOku', k),
    onbellekYaz: (k, v, ext) => ipcRenderer.invoke('ses:onbellekYaz', k, v, ext),
    onbellekEksik: (l) => ipcRenderer.invoke('ses:onbellekEksik', l),
    onbellekBilgi: () => ipcRenderer.invoke('ses:onbellekBilgi'),
    onbellekTemizle: () => ipcRenderer.invoke('ses:onbellekTemizle'),
    arsivAc: () => ipcRenderer.invoke('ses:arsivAc'),
    gercek: (k) => ipcRenderer.invoke('ses:gercek', k),
    ilerleme: (f) => { const h = (e, ev) => f(ev); ipcRenderer.on('ses:ilerleme', h); return () => ipcRenderer.removeListener('ses:ilerleme', h); }
  },
  lan: {
    durum: () => ipcRenderer.invoke('lan:durum'),
    ayar: (o) => ipcRenderer.invoke('lan:ayar', o),
    yayinla: (json) => ipcRenderer.invoke('lan:yayinla', json),
    cek: (id) => ipcRenderer.invoke('lan:cek', id),
    gonder: (id, json) => ipcRenderer.invoke('lan:gonder', id, json),
    gelen: () => ipcRenderer.invoke('lan:gelen'),
    ekle: (ip) => ipcRenderer.invoke('lan:ekle', ip)
  }
});
contextBridge.exposeInMainWorld('vscodeTranslation', {
  list: () => ipcRenderer.invoke('sections:list'),
  key: options => ipcRenderer.invoke('sections:key', options),
  run: options => ipcRenderer.invoke('sections:run', options),
  onProgress: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('sections:progress', listener);
    return () => ipcRenderer.removeListener('sections:progress', listener);
  },
  cancel: id => ipcRenderer.invoke('sections:cancel', id)
});
