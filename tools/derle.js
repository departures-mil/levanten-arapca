#!/usr/bin/env node
// İçerik derleyici: icerik/**/*.txt (insan eliyle yazılan, satır tabanlı) → www/veri/icerik.js (window.LA_ICERIK).
//   node tools/derle.js          → yazar
//   node tools/derle.js --check  → güncel değilse hata (testte)
// Biçim (her dosyada):
//   # yorum
//   @kat <id> | <tr> | <en> | <ar> | <emoji>      → sonraki satırların kategorisi (sözlük, cümle, kalıp)
//   @sev A1..C2                                    → seviye
//   SÖZLÜK satırı:  ar | tr | en | fusha | emoji | not(tr) | bölge (şam:..; halep:..)
//   CÜMLE  satırı:  ar | tr | en
//   KALIP  satırı:  ar | tr | en | açıklama(tr) | açıklama(en)
//   ATASÖZÜ/DEYİM:  ar | tr (çeviri) | en | anlam(tr) | anlam(en)
//   TÜRKÇE KÖKEN :  ar | türkçe kelime | anlam(tr) | en
//   BLOK dosyaları (diyalog, okuma, hikâye, dilbilgisi, kültür, ders):
//     @blok <id> | <başlık tr> | <başlık en> | <başlık ar> | <seviye>
//     =tr / =en / =ar <açıklama paragrafı>
//     A: ar | tr | en            (diyalog satırı; konuşan harfi)
//     ar | tr | en               (örnek / metin cümlesi)
//     !tablo b1 | b2 | b3        (tablo başlığı; sonraki "|" satırları tablo satırı olur, boş satıra kadar)
//     +kelime ar | tr | en       (bloğa bağlı yeni kelime)
//     ?soru | doğru | yanlış1 | yanlış2 | yanlış3   (bloğa bağlı anlama sorusu, Türkçe)
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'icerik'), OUT = path.join(ROOT, 'www', 'veri', 'icerik.js');
const SEV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function dosyalar(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).sort().flatMap((f) => {
    const p = path.join(dir, f);
    return fs.statSync(p).isDirectory() ? dosyalar(p) : (f.endsWith('.txt') ? [p] : []);
  });
}
const tr = (s) => String(s == null ? '' : s).trim();
const parca = (l) => l.split('|').map(tr);

function satirlar(file) {
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).map((l, i) => ({ l: l.replace(/\s+$/, ''), no: i + 1 }));
}

function duzDosya(file, tur, out, kats) {
  let kat = null, sev = 'A1';
  for (const { l, no } of satirlar(file)) {
    const s = l.trim();
    if (!s || s.startsWith('#')) continue;
    const yer = path.relative(ROOT, file) + ':' + no;
    if (s.startsWith('@kat')) {
      const p = parca(s.slice(4)); kat = p[0];
      if (!kats[kat]) kats[kat] = { id: kat, tr: p[1] || kat, en: p[2] || p[1] || kat, ar: p[3] || '', emoji: p[4] || '' };
      continue;
    }
    if (s.startsWith('@sev')) { sev = tr(s.slice(4)); if (!SEV.includes(sev)) throw new Error(yer + ' bilinmeyen seviye ' + sev); continue; }
    const p = parca(s);
    if (!p[0] || !/[؀-ۿ]/.test(p[0])) throw new Error(yer + ' Arapça yok: ' + s);
    if (p.length < 3 && tur !== 'koken') throw new Error(yer + ' eksik alan: ' + s);
    const o = { ar: p[0], kat: kat || 'genel', sev };
    if (tur === 'sozluk') Object.assign(o, { tr: p[1], en: p[2], fu: p[3] || '', em: p[4] || '', not: p[5] || '', bol: p[6] || '' });
    else if (tur === 'cumle') Object.assign(o, { tr: p[1], en: p[2] });
    else if (tur === 'kalip' || tur === 'atasozu' || tur === 'deyim') Object.assign(o, { tr: p[1], en: p[2], acTr: p[3] || '', acEn: p[4] || '' });
    else if (tur === 'koken') Object.assign(o, { tk: p[1], tr: p[2], en: p[3] || '' });
    if (!o.tr) throw new Error(yer + ' Türkçe yok');
    if (o.not === undefined) delete o.not;
    Object.keys(o).forEach((k) => { if (o[k] === '') delete o[k]; });
    out.push(o);
  }
}

function blokDosya(file, tur, out) {
  let b = null, tablo = null;
  for (const { l, no } of satirlar(file)) {
    const s = l.trim();
    const yer = path.relative(ROOT, file) + ':' + no;
    if (!s) { tablo = null; continue; }
    if (s.startsWith('#')) continue;
    if (s.startsWith('@blok')) {
      const p = parca(s.slice(5));
      if (!SEV.includes(p[4])) throw new Error(yer + ' seviye yok: ' + s);
      b = { id: tur + ':' + p[0], tr: p[1], en: p[2] || p[1], ar: p[3] || '', sev: p[4], ac: {}, sat: [], kel: [], soru: [], tablo: [] };
      out.push(b); tablo = null; continue;
    }
    if (!b) throw new Error(yer + ' @blok yok');
    let m;
    if ((m = /^=(tr|en|ar)\s+(.*)$/.exec(s))) { b.ac[m[1]] = (b.ac[m[1]] ? b.ac[m[1]] + '\n' : '') + m[2]; continue; }
    if (s.startsWith('!tablo')) { tablo = { bas: parca(s.slice(6)), sat: [] }; b.tablo.push(tablo); continue; }
    if (s.startsWith('+kelime')) { const p = parca(s.slice(7)); b.kel.push({ ar: p[0], tr: p[1], en: p[2] || '' }); continue; }
    if (s.startsWith('?')) { const p = parca(s.slice(1)); if (p.length < 3) throw new Error(yer + ' soru eksik'); b.soru.push({ s: p[0], d: p[1], y: p.slice(2) }); continue; }
    if (tablo) { tablo.sat.push(parca(s)); continue; }
    if ((m = /^([A-ZÇŞĞÜÖİ]):\s*(.*)$/.exec(s))) { const p = parca(m[2]); b.sat.push({ k: m[1], ar: p[0], tr: p[1] || '', en: p[2] || '' }); continue; }
    const p = parca(s);
    if (!/[؀-ۿ]/.test(p[0])) throw new Error(yer + ' Arapça yok: ' + s);
    b.sat.push({ ar: p[0], tr: p[1] || '', en: p[2] || '' });
  }
}

function derle() {
  const D = { kat: {}, sozluk: [], cumle: [], kalip: [], atasozu: [], deyim: [], koken: [], diyalog: [], okuma: [], hikaye: [], dilbilgisi: [], kultur: [], ders: [] };
  const duz = ['sozluk', 'cumle', 'kalip', 'atasozu', 'deyim', 'koken'];
  const blok = ['diyalog', 'okuma', 'hikaye', 'dilbilgisi', 'kultur', 'ders'];
  duz.forEach((t) => dosyalar(path.join(SRC, t)).forEach((f) => duzDosya(f, t, D[t], D.kat)));
  blok.forEach((t) => dosyalar(path.join(SRC, t)).forEach((f) => blokDosya(f, t, D[t])));
  // kimlikler: tür + sıra (kararlı: dosya adı sırası). Sözlükte aynı Arapça + Türkçe tekrar edilmez.
  const gor = new Set();
  D.sozluk = D.sozluk.filter((x) => { const k = x.ar + '|' + x.tr; if (gor.has(k)) return false; gor.add(k); return true; });
  duz.forEach((t) => D[t].forEach((x, i) => { x.id = t.slice(0, 2) + i.toString(36); }));
  const say = {}; Object.keys(D).forEach((k) => { say[k] = Array.isArray(D[k]) ? D[k].length : Object.keys(D[k]).length; });
  D.sayi = say;
  return D;
}
function render() {
  return '/* OTOMATİK: node tools/derle.js (kaynak: icerik/). Elle düzenlemeyin. */\nwindow.LA_ICERIK = ' + JSON.stringify(derle()) + ';\n';
}
module.exports = { derle, render, OUT };
if (require.main === module) {
  if (process.argv[2] === '--check') {
    const ok = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === render();
    if (!ok) { console.error('www/veri/icerik.js güncel değil: node tools/derle.js'); process.exit(1); }
    console.log('icerik.js güncel'); process.exit(0);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const s = render(); fs.writeFileSync(OUT, s);
  console.log(JSON.stringify(derle().sayi), (s.length / 1024).toFixed(0) + ' KB');
}
