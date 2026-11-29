/* Levanten Arapça — harf ve okunuş işlemleri (arayüzden bağımsız; Node testleri de kullanır).
   - okunus(ar, {kip, q})  : harekeli Arapçadan Latin harfli okunuş. kip 'bilimsel' (š ḥ ḫ ʿ ġ ʔ ā ē) ya da 'kolay' (Türkçe: ş h h ' ğ â ê).
                            q: ق harfinin okunuşu — 'ʔ' (İdlib, Halep, Şam: varsayılan), 'q' (Dürzi ve bazı kırsal ağızlar), 'g' (bedevi / Havran).
   - harekesiz(ar)         : harekeleri kaldırır (hareke düğmesi kapalıyken gösterilir).
   - normal(ar)            : karşılaştırma için sadeleştirme (hareke yok; أ إ آ → ا, ة → ه, ى → ي, ق ≈ ء ayrımı korunur).
   - fark(hedef, soylenen) : harf harf hizalama ve puan (telaffuz kontrolü, yazma düzeltme).
   Kurallar Suriye (İdlib) ağzına göre: ة sonu imaleyle "e" okunur (kalın harflerden sonra "a"); kapalı hecede َيْ → ē, َوْ → ō;
   harf-i tarif "il-", güneş harflerinde ikizleşir (iš-šams). Kelimede ayrıca okunuş verilmişse o kullanılır. */
(function (g) {
  'use strict';
  var HAREKE = /[ً-ْٰـ]/g;
  var FATHA = 'َ', DAMMA = 'ُ', KASRA = 'ِ', SUKUN = 'ْ', SHADDA = 'ّ',
    TFATH = 'ً', TDAMM = 'ٌ', TKASR = 'ٍ', DAGGER = 'ٰ';
  var SESLI = {}; SESLI[FATHA] = 'a'; SESLI[DAMMA] = 'u'; SESLI[KASRA] = 'i';
  var GUNES = 'تثدذرزسشصضطظلن';
  var KALIN = 'صضطظقعحخغر';

  function harfB(c, q) {
    switch (c) {
      case 'ب': return 'b'; case 'ت': return 't'; case 'ث': return 't'; case 'ج': return 'j';
      case 'ح': return 'ḥ'; case 'خ': return 'ḫ'; case 'د': return 'd'; case 'ذ': return 'd';
      case 'ر': return 'r'; case 'ز': return 'z'; case 'س': return 's'; case 'ش': return 'š';
      case 'ص': return 'ṣ'; case 'ض': return 'ḍ'; case 'ط': return 'ṭ'; case 'ظ': return 'ẓ';
      case 'ع': return 'ʿ'; case 'غ': return 'ġ'; case 'ف': return 'f'; case 'ق': return q || 'ʔ';
      case 'ك': return 'k'; case 'ل': return 'l'; case 'م': return 'm'; case 'ن': return 'n';
      case 'ه': return 'h'; case 'و': return 'w'; case 'ي': return 'y'; case 'ى': return 'y';
      case 'ء': case 'أ': case 'إ': case 'ؤ': case 'ئ': return 'ʔ';
      case 'پ': return 'p'; case 'چ': return 'č'; case 'ڤ': return 'v'; case 'گ': return 'g';
      default: return null;
    }
  }
  var KOLAY = { 'ḷ': 'l', 'ḥ': 'h', 'ḫ': 'h', 'š': 'ş', 'ṣ': 's', 'ḍ': 'd', 'ṭ': 't', 'ẓ': 'z', 'ʿ': "'", 'ġ': 'ğ', 'ʔ': "'", 'ā': 'â', 'ī': 'î', 'ū': 'û', 'ē': 'ê', 'ō': 'ô', 'č': 'ç', 'j': 'c', 'y': 'y' };

  function harekesiz(s) { return String(s || '').replace(HAREKE, ''); }
  function normal(s) {
    return harekesiz(s).replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'ء').replace(/ئ/g, 'ء')
      .replace(/[^ء-ي\s]/g, '').replace(/\s+/g, ' ').trim();
  }
  function harfMi(c) { return /[ء-يپچڤگ]/.test(c); }

  /* tek kelime → okunuş (bilimsel) */
  function kelime(w, q, ilk) {
    var ch = Array.from(w), out = '', i = 0, n = ch.length, atla = false;
    // harf-i tarif: ال (başta)
    if (n > 2 && (ch[0] === 'ا' || ch[0] === 'ٱ') && ch[1] === 'ل') {
      var k0 = ch[2] === SUKUN ? 3 : 2, sonraki = ch[k0];
      var gunes = sonraki && GUNES.indexOf(sonraki) >= 0 && ch[k0 + 1] === SHADDA && sonraki !== 'ل';
      if (!gunes && sonraki && GUNES.indexOf(sonraki) >= 0 && sonraki !== 'ل' && ch[k0 + 2] === SHADDA) gunes = true;
      if (gunes) { out = 'i' + harfB(sonraki, q) + '-' + harfB(sonraki, q); i = k0 + 1; atla = true; }   // ilk şedde atlanır, harf zaten ikizlendi
      else { out = 'il-'; i = k0; }
    }
    for (; i < n; i++) {
      var c = ch[i], nx = ch[i + 1], nx2 = ch[i + 2];
      if (c === 'آ') { out += (out ? 'ʔ' : 'ʔ') + 'ā'; continue; }
      if (c === 'ا' || c === 'ٱ') {
        if (i === 0) { if (nx === FATHA || nx === DAMMA || nx === KASRA) { out += SESLI[nx]; i++; } continue; }
        if (/[aā]$/.test(out)) { out = out.replace(/a$/, 'ā'); continue; }
        if (i === n - 1 && /ū$/.test(out)) continue;          // كتبوا
        if (/[a-zʔʿḥḫšṣḍṭẓġčāīūēō]$/i.test(out) && !/[aiuāīūēō]$/.test(out)) { out += 'ā'; continue; }
        continue;
      }
      if (c === 'ى') { out = /a$/.test(out) ? out.replace(/a$/, 'ā') : out + 'ā'; continue; }
      if (c === 'ة') {
        if (nx === FATHA || nx === DAMMA || nx === KASRA) { out += (nx === FATHA ? 'at' : nx === KASRA ? 'it' : 'ut'); i++; continue; }
        if (nx === TFATH || nx === TDAMM || nx === TKASR) { out += 'tan'; i++; continue; }
        var once = ch[i - 1] === FATHA ? ch[i - 2] : ch[i - 1];
        out = out.replace(/[aiu]$/, '');
        out += (once && KALIN.indexOf(once) >= 0) ? 'a' : 'e';
        continue;
      }
      if (c === DAGGER) { out += 'ā'; continue; }
      if (c === TFATH) { out = out.replace(/ā$/, '') + 'an'; continue; }
      if (c === TDAMM) { out += 'un'; continue; }
      if (c === TKASR) { out += 'in'; continue; }
      if (c === FATHA || c === DAMMA || c === KASRA) {
        var v = SESLI[c];
        // uzun ünlü: ُو → ū, ِي → ī ; kapalı hece: َيْ → ē (sonda ay), َوْ → ō (sonda aw)
        if (c === DAMMA && nx === 'و' && nx2 !== FATHA && nx2 !== DAMMA && nx2 !== KASRA && nx2 !== SHADDA) { out += 'ū'; i++; if (ch[i + 1] === SUKUN) i++; continue; }
        if (c === KASRA && nx === 'ي' && nx2 !== FATHA && nx2 !== DAMMA && nx2 !== KASRA && nx2 !== SHADDA) { out += 'ī'; i++; if (ch[i + 1] === SUKUN) i++; continue; }
        if (c === FATHA && (nx === 'ي' || nx === 'و') && nx2 === SUKUN) {
          var son = i + 3 >= n;
          out += son ? (nx === 'ي' ? 'ay' : 'aw') : (nx === 'ي' ? 'ē' : 'ō'); i += 2; continue;
        }
        out += v; continue;
      }
      if (c === SUKUN) continue;
      if (c === SHADDA) {
        if (atla) { atla = false; continue; }
        var m = out.match(/(š|ḥ|ḫ|ṣ|ḍ|ṭ|ẓ|ʿ|ġ|ʔ|č|[bcdfghjklmnpqrstvwyz])([aiu]?)$/);
        if (m) out = out.slice(0, out.length - m[0].length) + m[1] + m[1] + m[2];
        continue;
      }
      if (c === 'و' || c === 'ي') {
        // ünlüsüz و / ي, ünsüzden sonra: uzun ünlü
        var bh = ch[i + 1];
        if (c === 'ي' && /i$/.test(out) && bh !== FATHA && bh !== DAMMA && bh !== KASRA && bh !== SHADDA) { out = out.slice(0, -1) + 'ī'; if (bh === SUKUN) i++; continue; }
        if (c === 'و' && /u$/.test(out) && bh !== FATHA && bh !== DAMMA && bh !== KASRA && bh !== SHADDA) { out = out.slice(0, -1) + 'ū'; if (bh === SUKUN) i++; continue; }
        if (!/[aiuāīūēō\-]$/.test(out) && out && bh !== FATHA && bh !== DAMMA && bh !== KASRA && bh !== SHADDA && bh !== SUKUN) { out += c === 'و' ? 'ū' : 'ī'; continue; }
      }
      var h2 = harfB(c, q);
      if (h2) { if (h2 === 'ʔ' && c !== 'ق' && !out && i === 0 && (nx === FATHA || nx === KASRA || nx === DAMMA)) { out += SESLI[nx]; i++; continue; } out += h2; continue; }
      out += c;
    }
    return out;
  }
  /* sık geçen, harekesiz yazılan kalıplaşmış kelimeler */
  var SABIT = { 'الله': 'aḷḷa', 'والله': 'waḷḷa', 'بالله': 'biḷḷa', 'يالله': 'yaḷḷa', 'الحمدلله': 'il-ḥamdilla', 'الحمد': 'il-ḥamd', 'لله': 'lilla', 'إنشالله': 'inšalla', 'نشالله': 'nšalla', 'ماشالله': 'mašalla' };
  function okunus(ar, o) {
    o = o || {};
    var q = o.q || 'ʔ';
    var parca = String(ar || '').split(/(\s+|[،؟!.,:;«»"()\-–—؛])/);
    var ilk = true;
    var s = parca.map(function (p) {
      if (!p) return '';
      if (/^\s+$/.test(p)) return ' ';
      if (!Array.from(p).some(harfMi)) { var m = { '،': ',', '؟': '?', '؛': ';' }[p]; if (/[.!?؟]/.test(p)) ilk = true; return m || p; }
      var sabit = SABIT[harekesiz(p)]; if (sabit) { ilk = false; return sabit; }
      var w = kelime(p, q, true); ilk = false; return w;
    }).join('').replace(/\s+([,?!.;:])/g, '$1').trim();
    if (o.kip === 'kolay') s = kolay(s);
    return s;
  }
  function kolay(s) { return Array.from(String(s || '')).map(function (c) { return KOLAY[c] || c; }).join(''); }

  /* harf harf hizalama (Levenshtein): hedef ve söylenen normalleştirilir; sonuç {puan 0-100, parca:[{h, durum:'dogru'|'yanlis'|'eksik'|'fazla', s}]} */
  function fark(hedef, soy) {
    var a = Array.from(normal(hedef)), b = Array.from(normal(soy));
    var n = a.length, m = b.length, d = [], i, j;
    for (i = 0; i <= n; i++) { d[i] = [i]; }
    for (j = 0; j <= m; j++) d[0][j] = j;
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      var c = esit(a[i - 1], b[j - 1]) ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    }
    var parca = []; i = n; j = m;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (esit(a[i - 1], b[j - 1]) ? 0 : 1)) {
        parca.unshift({ h: a[i - 1], s: b[j - 1], durum: esit(a[i - 1], b[j - 1]) ? 'dogru' : 'yanlis' }); i--; j--;
      } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { parca.unshift({ h: a[i - 1], s: '', durum: 'eksik' }); i--; }
      else { parca.unshift({ h: '', s: b[j - 1], durum: 'fazla' }); j--; }
    }
    var harfSay = a.filter(function (x) { return x !== ' '; }).length || 1;
    var hata = parca.filter(function (p) { return p.durum !== 'dogru' && p.h !== ' ' && p.s !== ' '; }).length;
    return { puan: Math.max(0, Math.round(100 * (1 - hata / harfSay))), parca: parca };
  }
  /* ق ile ء (Suriye ağzında ق = ء) ve ا/ء, ه/ة eşit sayılır */
  function esit(x, y) {
    if (x === y) return true;
    var grup = ['قءا', 'اء', 'هة', 'يى', 'ذد', 'ثت', 'ظض'];
    return grup.some(function (gp) { return gp.indexOf(x) >= 0 && gp.indexOf(y) >= 0; });
  }

  /* Arapça harfler: tek başına, başta, ortada, sonda (yazma alıştırması ve klinik) */
  var HARFLER = [
    ['ا', 'elif', 'ā / a', 0], ['ب', 'be', 'b', 1], ['ت', 'te', 't', 1], ['ث', 'se', 't · s', 1], ['ج', 'cim', 'j (c)', 1], ['ح', 'ha (boğaz)', 'ḥ', 1],
    ['خ', 'hı', 'ḫ', 1], ['د', 'dal', 'd', 0], ['ذ', 'zel', 'd · z', 0], ['ر', 'ra', 'r', 0], ['ز', 'ze', 'z', 0], ['س', 'sin', 's', 1],
    ['ش', 'şin', 'š', 1], ['ص', 'sad', 'ṣ', 1], ['ض', 'dad', 'ḍ', 1], ['ط', 'tı', 'ṭ', 1], ['ظ', 'zı', 'ẓ', 1], ['ع', 'ayn', 'ʿ', 1],
    ['غ', 'gayn', 'ġ', 1], ['ف', 'fe', 'f', 1], ['ق', 'kaf', 'ʔ (q)', 1], ['ك', 'kef', 'k', 1], ['ل', 'lam', 'l', 1], ['م', 'mim', 'm', 1],
    ['ن', 'nun', 'n', 1], ['ه', 'he', 'h', 1], ['و', 'vav', 'w · ū · ō', 0], ['ي', 'ye', 'y · ī · ē', 1]
  ];
  var ZWJ = '‍';
  function bicimler(h, birlesir) {
    return { yalniz: h, bas: birlesir ? h + ZWJ : h, orta: birlesir ? ZWJ + h + ZWJ : ZWJ + h, son: ZWJ + h };
  }

  var api = { okunus: okunus, kolay: kolay, harekesiz: harekesiz, normal: normal, fark: fark, HARFLER: HARFLER, bicimler: bicimler, harfMi: harfMi };
  g.LA_HARF = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
