// Öğrenme mantığı: SRS, soru üretici, ders yolu, seviye tespiti, Arabizi
'use strict';
const test = require('node:test');
const assert = require('node:assert');
globalThis.LA_HARF = require('../www/harf.js');
const O = require('../www/ogrenme.js');
const { derle } = require('../tools/derle.js');
const D = derle();

test('SRS: doğru cevap aralığı uzatır, yanlış sıfırlar', () => {
  const t0 = Date.UTC(2026, 0, 1);
  let k = O.yeniKart('x', t0);
  k = O.puanla(k, 4, t0); assert.strictEqual(k.ivl, 1);
  k = O.puanla(k, 4, t0); assert.strictEqual(k.ivl, 3);
  k = O.puanla(k, 5, t0); assert.ok(k.ivl > 5);
  k = O.puanla(k, 0, t0); assert.strictEqual(k.ivl, 0); assert.strictEqual(k.lapse, 1);
  assert.ok(k.ef >= 1.3);
});
test('soru üretici: her türden geçerli soru', () => {
  const turler = ['anlam', 'arapca', 'dinle', 'okunus', 'fusha', 'cumle', 'cumleDinle', 'sirala', 'bosluk', 'eslestir', 'dikte', 'yaz', 'atasozu', 'konus'];
  turler.forEach((tur, i) => {
    const qs = O.alistirma(D, { sev: 'B1', n: 4, tur: [tur], rnd: O.tohum(i + 3) });
    assert.ok(qs.length >= 1, tur);
    qs.forEach((q) => {
      if (q.secenek) { assert.ok(q.secenek.length >= 3, tur + ' seçenek'); assert.ok(q.dogru >= 0 && q.dogru < q.secenek.length, tur + ' doğru'); assert.strictEqual(new Set(q.secenek).size, q.secenek.length, tur + ' tekrar eden seçenek'); }
      if (q.tur === 'sirala') assert.strictEqual(O.denetle(q, q.dogru).dogru, true);
      if (q.tur === 'eslestir') assert.strictEqual(O.denetle(q, q.cift).dogru, true);
      if (typeof q.dogru === 'string' && q.tur !== 'sirala') assert.strictEqual(O.denetle(q, q.dogru).dogru, true);
    });
  });
});
test('ders yolu: her seviyede ünite, her ünitede kelime', () => {
  const L = O.dersler(D);
  ['A1', 'A2', 'B1', 'B2'].forEach((s) => assert.ok(L.some((d) => d.sev === s), s));
  L.forEach((d) => assert.ok(d.kelime.length >= 4, d.id));
  assert.strictEqual(new Set(L.map((d) => d.id)).size, L.length);
});
test('seviye tespiti biter ve geçerli seviye verir', () => {
  [[true, 'C2'], [false, 'A1']].forEach(([hep, bek]) => {
    let d = O.tespitBaslat(); for (let i = 0; i < 60 && !d.bitti; i++) d = O.tespitCevap(d, hep);
    assert.ok(d.bitti); assert.strictEqual(d.sonuc, bek);
  });
  let d = O.tespitBaslat(); for (let i = 0; i < 60 && !d.bitti; i++) d = O.tespitCevap(d, i % 5 < 3);
  assert.ok(d.bitti && O.SEV.includes(d.sonuc));
});
test('Arabizi', () => { assert.strictEqual(O.arabizi('صَباح الخَيْر'), '9aba7 il 5er'); });
