// Okunuş (harf çevirisi), sadeleştirme ve harf harf karşılaştırma testleri
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const H = require('../www/harf.js');

test('okunuş: İdlib / Suriye ağzı kuralları', () => {
  const ok = (a, b) => assert.strictEqual(H.okunus(a), b, a);
  ok('مَرْحَبا', 'marḥabā'); ok('كِيفَك', 'kīfak'); ok('بَيْت', 'bēt'); ok('بَيْتِي', 'bētī');
  ok('الشَّمْس', 'iš-šams'); ok('البَيْت', 'il-bēt'); ok('قَهْوِة', 'ʔahwe'); ok('هَلَّق', 'hallaʔ');
  ok('شُكْراً', 'šukran'); ok('سَيّارَة', 'sayyāra'); ok('مِيِّة', 'miyye'); ok('عِيد', 'ʿīd');
});
test('okunuş: kolay kip ve ق seçeneği', () => {
  assert.strictEqual(H.okunus('صَباح الخَيْر', { kip: 'kolay' }), 'sabâh il-hêr');
  assert.strictEqual(H.okunus('قَلْب', { q: 'q' }), 'qalb');
  assert.strictEqual(H.okunus('قَلْب'), 'ʔalb');
});
test('sadeleştirme ve fark', () => {
  assert.strictEqual(H.normal('قَهْوِة'), 'قهوه');
  assert.strictEqual(H.fark('كِيفَك', 'كيفك').puan, 100);
  assert.strictEqual(H.fark('قَهْوِة', 'أهوة').puan, 100, 'ق = ء (Suriye ağzı)');
  assert.ok(H.fark('مرحبا', 'مرحب').puan < 100);
  assert.strictEqual(H.HARFLER.length, 28);
});
