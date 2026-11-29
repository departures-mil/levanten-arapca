// Arayüz metinleri: üç dilde aynı anahtarlar, boş metin yok, kodda kullanılan sabit anahtarların hepsi var
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../www/metin.js');

test('tr / en / ar aynı anahtarlar, boş değil', () => {
  const k = Object.keys(M.tr).sort();
  assert.deepStrictEqual(Object.keys(M.en).sort(), k);
  assert.deepStrictEqual(Object.keys(M.ar).sort(), k);
  ['tr', 'en', 'ar'].forEach((l) => k.forEach((x) => assert.ok(String(M[l][x]).trim(), l + ' ' + x)));
});
test('kodda kullanılan sabit anahtarlar tanımlı', () => {
  const www = path.join(__dirname, '..', 'www');
  const eksik = [];
  fs.readdirSync(www).filter((f) => f.endsWith('.js') && f !== 'metin.js').forEach((f) => {
    const s = fs.readFileSync(path.join(www, f), 'utf8');
    (s.match(/t\('((?:la|q)\.[A-Za-z0-9.]+)'/g) || []).forEach((m) => { const k = m.slice(3, -1); if (!k.endsWith('.') && !(k in M.tr)) eksik.push(f + ': ' + k); });
  });
  assert.deepStrictEqual(eksik, []);
});
