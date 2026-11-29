// İçerik arşivi bütünlüğü: derlenmiş dosya güncel, her öğede Arapça + Türkçe + İngilizce, seviyeler geçerli, kimlikler benzersiz
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { derle, render, OUT } = require('../tools/derle.js');
const fs = require('fs');
const D = derle();
const SEV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const AR = /[؀-ۿ]/;

test('www/veri/icerik.js güncel (node tools/derle.js)', () => { assert.strictEqual(fs.readFileSync(OUT, 'utf8'), render()); });
test('arşiv büyüklüğü', () => {
  assert.ok(D.sozluk.length >= 1500, 'sözlük ' + D.sozluk.length);
  assert.ok(D.cumle.length >= 200, 'cümle ' + D.cumle.length);
  assert.ok(D.kalip.length >= 50, 'kalıp ' + D.kalip.length);
  assert.ok(D.atasozu.length >= 50, 'atasözü ' + D.atasozu.length);
  assert.ok(D.deyim.length >= 40, 'deyim ' + D.deyim.length);
  assert.ok(D.diyalog.length >= 12, 'diyalog ' + D.diyalog.length);
  assert.ok(D.okuma.length + D.hikaye.length >= 15, 'okuma+hikâye');
  assert.ok(D.dilbilgisi.length >= 15, 'dilbilgisi ' + D.dilbilgisi.length);
});
test('düz öğeler: Arapça, Türkçe, İngilizce, seviye, benzersiz kimlik', () => {
  const ids = new Set();
  ['sozluk', 'cumle', 'kalip', 'atasozu', 'deyim', 'koken'].forEach((k) => D[k].forEach((x) => {
    assert.ok(AR.test(x.ar), k + ' Arapça: ' + JSON.stringify(x));
    assert.ok(x.tr && x.tr.trim(), k + ' Türkçe: ' + x.ar);
    if (k !== 'koken') assert.ok(x.en && x.en.trim(), k + ' İngilizce: ' + x.ar);
    assert.ok(SEV.includes(x.sev), k + ' seviye: ' + x.ar);
    assert.ok(!ids.has(x.id), 'kimlik tekrarı ' + x.id); ids.add(x.id);
  }));
});
test('bloklar: başlık, seviye, satırlar Arapça ve çevirili', () => {
  ['diyalog', 'okuma', 'hikaye', 'dilbilgisi', 'kultur'].forEach((k) => D[k].forEach((b) => {
    assert.ok(b.tr && b.en, k + ' başlık ' + b.id);
    assert.ok(SEV.includes(b.sev), k + ' seviye ' + b.id);
    assert.ok(b.sat.length || b.tablo.length || Object.keys(b.ac).length, k + ' içerik ' + b.id);
    b.sat.forEach((s) => { assert.ok(AR.test(s.ar), b.id + ' satır Arapça'); assert.ok(s.tr, b.id + ' satır Türkçe: ' + s.ar); });
    b.soru.forEach((q) => assert.ok(q.d && q.y.length >= 2, b.id + ' soru'));
  }));
});
test('her seviyede sözlük ve cümle var', () => {
  SEV.forEach((s) => { assert.ok(D.sozluk.some((x) => x.sev === s), 'sözlük ' + s); });
  ['A1', 'A2', 'B1', 'B2'].forEach((s) => assert.ok(D.cumle.some((x) => x.sev === s), 'cümle ' + s));
});
