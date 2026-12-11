/* FC MT — cihaz üstünde (çevrimdışı) çeviri: tr ↔ en ↔ ar, havacılık terminolojisine sadık, resmi dil.
   Sıra:
     1) Çeviri belleği / terim sözlüğü (uygulamanın verdiği [tr, en, ar] üçlüleri): birebir eşleşme → aynen.
     2) TranslateGemma (Google, Gemma 3 tabanlı çeviri modeli; 12B ya da 4B, llama.cpp ile cihaz üstünde, Vulkan GPU):
        havacılık yönergesi + metinde geçen terimler zorunlu sözlük olarak verilir. En yüksek kalite.
     3) Bilgisayardaki Ollama (translategemma / gemma3 / qwen …), varsa ve açıksa — aynı yönerge.
     4) NLLB-200 sinirsel çeviri modeli (Meta, ONNX, cihaz üstünde; Windows'ta DirectML ile GPU) — hızlı yedek.
   Çalıştığı yer: Electron ana sürecindeki yerel zeka iş parçacığı (yz-worker.js). `transformers` dışarıdan verilir. */
'use strict';

/* Ortak, çevrimdışı çeviri denetimi. Sonucu değiştirmez; inceleme gerektiren noktaları döndürür. */
const REVIEW_RULES = {
  tr: {
    before: /(?<![\p{L}\p{M}])(?:önce(?:sinde)?|dolmadan|bitmeden|tamamlanmadan)(?![\p{L}\p{M}])/iu,
    after: /(?<![\p{L}\p{M}])(?:sonra(?:sında)?|sonunda|bittikten sonra|dolduğunda)(?![\p{L}\p{M}])/iu,
    maximum: /(?<![\p{L}\p{M}])(?:en geç|en fazla|en çok|azami|aşmamalı\p{L}*)(?![\p{L}\p{M}])/iu,
    minimum: /(?<![\p{L}\p{M}])(?:en az|asgari|altına düşmemeli\p{L}*)(?![\p{L}\p{M}])/iu,
    workingDays: /iş gün\p{L}*/iu,
    calendarDays: /takvim gün\p{L}*/iu,
  },
  en: {
    before: /\b(?:before|prior to|until)\b/iu,
    after: /\b(?:after|at the end of|following the end of)\b/iu,
    maximum: /\b(?:at most|no later than|no more than|not exceed|maximum|within(?=\s+\d))\b/iu,
    minimum: /\b(?:at least|no less than|minimum)\b/iu,
    workingDays: /\b(?:working|business) days?\b/iu,
    calendarDays: /\bcalendar days?\b/iu,
  },
  ar: {
    before: /(?:^|\s)(?:قبل|حتى)(?![\p{L}\p{M}])/u,
    after: /(?:^|\s)(?:بعد|عند انتهاء|في نهاية)(?![\p{L}\p{M}])/u,
    maximum: /(?:في موعد أقصاه|لا يتجاوز|لا تتجاوز|على الأكثر|حد أقصى)/u,
    minimum: /(?:على الأقل|لا يقل عن|لا تقل عن|حد أدنى)/u,
    workingDays: /(?:أيام عمل|يوم عمل)/u,
    calendarDays: /(?:أيام تقويمية|يوم تقويمي)/u,
  },
};
const REVIEW_UNITS = {
  tr: /\b(?:saat\p{L}*|dakika\p{L}*|saniye\p{L}*|ay(?:lık|da|dan)?|ha[fv]ta\p{L}*|yıl\p{L}*|gün\p{L}*|knot|kt|km|kg|m|g)\b/iu,
  en: /\b(?:hours?|minutes?|seconds?|months?|weeks?|years?|days?|knots?|kt|km|kg|m|g)\b/iu,
  ar: /(?:ساعة|ساعات|دقيقة|دقائق|ثانية|ثوان|شهر|أشهر|أسابيع|أسبوع|سنة|سنوات|يوم|أيام|عقدة|كم|كغ)|\b(?:kt|km|kg)\b/u,
};
const REVIEW_UNIT_IDS = [
  [/^saat/iu, /^hour/iu, /^(?:ساعة|ساعات)/u],
  [/^dakika/iu, /^minute/iu, /^(?:دقيقة|دقائق)/u],
  [/^saniye/iu, /^second/iu, /^(?:ثانية|ثوان)/u],
  [/^ay/iu, /^month/iu, /^(?:شهر|أشهر)/u],
  [/^ha[fv]ta/iu, /^week/iu, /^(?:أسبوع|أسابيع)/u],
  [/^yıl/iu, /^year/iu, /^(?:سنة|سنوات)/u],
  [/^gün/iu, /^day/iu, /^(?:يوم|أيام)/u],
  [/^(?:kt|knot)$/iu, /^(?:kt|knots?)$/iu, /^(?:kt|عقدة)$/iu],
  [/^km$/iu, /^km$/iu, /^(?:km|كم)$/iu],
  [/^kg$/iu, /^kg$/iu, /^(?:kg|كغ)$/iu],
  [/^m$/iu, /^m$/iu, /^m$/iu],
  [/^g$/iu, /^g$/iu, /^g$/iu],
];

function reviewTranslation(source, target, sourceLang, targetLang, glossary = []) {
  const issues = [];
  const latinNumbers = (s) => String(s).normalize('NFKC')
    .replace(/[٠-٩۰-۹]/gu, (digit) => String(digit.codePointAt(0) & 15))
    .replace(/\u066b/gu, '.').replace(/\u066c/gu, ',')
    .replace(/[‐‑‒–—−]/gu, '-');
  const a = latinNumbers(source), b = latinNumbers(target);
  const codePattern = /(?<![\p{L}\p{N}])(?:[A-ZÇĞİÖŞÜ]{1,12}[-_]\d{1,12}[A-Z0-9]*|[A-Z]{2,8}\d{2,12})(?![\p{L}\p{N}])/gu;
  const codes = (s) => [...new Set(s.match(codePattern) || [])].sort();
  const sourceCodes = codes(a), targetCodes = codes(b);
  if (sourceCodes.some((code) => !targetCodes.includes(code))) issues.push({ kind: 'codes' });

  const numbers = (s) => (s.match(/\d+(?:[.,]\d+)*/gu) || [])
    .map((n) => {
      // Virgül ve nokta Türkçe, İngilizce ve Arapçada farklı rol alabilir.
      if (/[.,]\d{1,2}$/u.test(n)) return n.replace(/[.,](?=\d{1,2}$)/u, ':').replace(/[.,]/gu, '');
      return n.replace(/[.,]/gu, '');
    }).sort().join('|');
  const scanBody = (s) => s.replace(codePattern, '').replace(/^\s*\d+[.)]\s+/gmu, '');
  const sourceBody = scanBody(a), targetBody = scanBody(b);
  if (numbers(sourceBody) !== numbers(targetBody)
    || (a.match(/[%٪]/gu) || []).length !== (b.match(/[%٪]/gu) || []).length) issues.push({ kind: 'numbers' });

  const units = (s, lang) => {
    if (!REVIEW_UNITS[lang]) return '';
    const p = new RegExp('(?<!\\d)\\d+(?:[.,]\\d+)*\\s*(?:' + REVIEW_UNITS[lang].source + ')', 'giu');
    const index = {tr:0,en:1,ar:2}[lang];
    return (s.match(p) || []).map((item) => {
      const match = item.match(/^(\d+(?:[.,]\d+)*)\s*(.*)$/u);
      const unit = REVIEW_UNIT_IDS.findIndex((group) => group[index].test(match[2]));
      return unit < 0 ? '' : numbers(match[1]) + ':' + unit;
    }).filter(Boolean).sort().join('|');
  };
  if (units(sourceBody, sourceLang) !== units(targetBody, targetLang)) issues.push({ kind: 'units' });
  const sr = REVIEW_RULES[sourceLang], tr = REVIEW_RULES[targetLang];
  if (sr && tr) for (const [first, second, kind] of [
    ['before','after','timing'], ['maximum','minimum','limit'], ['workingDays','calendarDays','dayType'],
  ]) {
    const x = [sr[first].test(a), sr[second].test(a)], y = [tr[first].test(b), tr[second].test(b)];
    if (x[0] !== x[1] && y[0] !== y[1] && x[0] !== y[0]) issues.push({ kind });
    if (kind === 'limit' && (x[0] || x[1]) && !y[0] && !y[1] && numbers(sourceBody)) issues.push({ kind });
  }

  const normalizeTerm = (s) => s.normalize('NFKC').replace(/[\u0640\u064b-\u065f\u0670]/gu, '')
    .toLocaleLowerCase(targetLang === 'tr' ? 'tr' : 'en').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const normalizedTarget = normalizeTerm(b);
  // Çekim eklerinin ve Arapça artikelin bitişik olabildiği dillerde sözlük kökünü ara.
  const missing = [...new Set(glossary.map((entry) => String(entry[{tr:0,en:1,ar:2}[targetLang]] || '')).filter((term) => {
    const base = normalizeTerm(term);
    return base.length > 2 && !normalizedTarget.includes(base);
  }))].slice(0, 8);
  if (missing.length) issues.push({ kind: 'terms', expected: missing });

  if (/^\s*(?:\d+[.)]|[-•])\s+/mu.test(a)) {
    const count = (s) => (s.match(/^\s*(?:\d+[.)]|[-•])\s+/gmu) || []).length;
    if (count(a) !== count(b)) issues.push({ kind: 'list' });
  }
  return { version: 1, status: issues.length ? 'review' : 'checked', issues };
}



const NLLB = { tr: 'tur_Latn', en: 'eng_Latn', ar: 'arb_Arab' };
const IDX = { tr: 0, en: 1, ar: 2 };
const NAMES = { tr: 'Turkish', en: 'English', ar: 'Arabic' };

/** TranslateGemma resmî istem biçimi + havacılık yönergesi ve zorunlu terimler */
function gemmaPrompt(text, from, to, terms, domain) {
  const S = NAMES[from], T = NAMES[to];
  const gl = (terms || []).map((e) => `${e[IDX[from]]} = ${e[IDX[to]]}`).join('; ');
  return `<start_of_turn>user\nYou are a professional ${S} (${from}) to ${T} (${to}) translator. Your goal is to accurately convey the meaning and nuances of the original ${S} text while adhering to ${T} grammar, vocabulary, and cultural sensitivities. ` +
    (domain === 'genel' ? `Keep numbers, names, units and codes unchanged.` : `The text comes from official aviation training and operations documents: use standard ICAO/EASA aviation terminology and a formal register; keep numbers, units, codes and abbreviations unchanged.`) +
    (gl ? ` Use exactly these term translations: ${gl}.` : '') +
    `\nProduce only the ${T} translation, without any additional explanations or commentary. Please translate the following ${S} text into ${T}:\n\n\n${text}<end_of_turn>\n<start_of_turn>model\n`;
}
const AR_RE = /[؀-ۿ]/;

function detect(s) {
  s = String(s || '');
  if (AR_RE.test(s)) return 'ar';
  if (/[çğıöşüÇĞİÖŞÜ]/.test(s) || /\b(ve|ile|için|bir|bu|olan|değil|gibi)\b/i.test(s)) return 'tr';
  return 'en';
}
const lower = (s, l) => String(s || '').toLocaleLowerCase(l === 'tr' ? 'tr' : l === 'en' ? 'en' : undefined);
const norm = (s, l) => lower(s, l).replace(/[“”"«»]/g, '').replace(/\s+/g, ' ').replace(/[.。!?؟]+$/, '').trim();

// sözlükte bulunsa da "zorunlu terim" sayılmayacak işlev sözcükleri / sayılar (istemi kalabalıklaştırmasın)
const STOP = new Set(('ve veya ya da ile için gibi olan her tüm bütün bir iki üç dört beş altı yedi sekiz dokuz on yüz bin ilk son yeni eski çok az daha en fazla var yok evet hayır değil kadar göre ait hakkında dahil hariç önce sonra ' +
  'and or with for such as that is every all a an the one two three four five six seven eight nine ten hundred thousand first last new old very few more most none yes no not until about including excluding before after of to in on at by ' +
  'و أو مع لـ مثل الذي كل جميع اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة مئة ألف الأول الأخير جديد قديم جداً قليل أكثر لا نعم ليس حتى حول قبل بعد في على من إلى').split(/\s+/));

class Memory {
  constructor() { this.map = { tr: new Map(), en: new Map(), ar: new Map() }; this.terms = []; this.sig = ''; }
  load(entries) { // [[tr, en, ar], ...] ya da [{tr,en,ar}]
    const list = (entries || []).map((e) => Array.isArray(e) ? e : [e.tr, e.en, e.ar]).filter((e) => e[0] && e[1] && e[2]);
    const sig = list.length + ':' + (list[0] || []).join('|') + ':' + (list[list.length - 1] || []).join('|');
    if (sig === this.sig) return; this.sig = sig;
    this.map = { tr: new Map(), en: new Map(), ar: new Map() }; this.terms = [];
    for (const e of list) {
      for (const l of ['tr', 'en', 'ar']) { const k = norm(e[IDX[l]], l); if (k && !this.map[l].has(k)) this.map[l].set(k, e); }
      if (String(e[0]).split(/\s+/).length <= 6 && !STOP.has(lower(e[0], 'tr')) && !STOP.has(lower(e[1], 'en'))) this.terms.push(e);
    }
  }
  exact(text, from, to) { const e = this.map[from].get(norm(text, from)); return e ? e[IDX[to]] : null; }
  termsIn(text, from) { // metinde geçen terimler (uzun olan önce)
    const t = ' ' + norm(text, from).replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ', hits = [];
    const sorted = this.terms.slice().sort((a, b) => String(b[IDX[from]]).length - String(a[IDX[from]]).length);
    for (const e of sorted) {
      const k = ' ' + norm(e[IDX[from]], from).replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
      if (k.trim().length > 1 && t.includes(k) && !hits.some((h) => norm(h[IDX[from]], from).includes(k.trim()))) hits.push(e);
      if (hits.length >= 40) break;
    }
    return hits;
  }
}

function sentences(text) { // satırları ve cümleleri koru; boş satırlar aynen
  return String(text).split(/(\r?\n)/).map((part) => {
    if (/^\r?\n$/.test(part) || !part.trim()) return { raw: part };
    const segs = part.match(/[^.!?؟…]+(?:[.!?؟…]+["'”’)]*\s*|$)/g) || [part];
    return { segs: segs.filter((s) => s.length) };
  });
}

function create(opts) {
  const o = Object.assign({ modelDir: null, modelId: 'nllb-200-distilled-600M', dtype: 'fp32', devices: null, ollama: true, ollamaUrl: 'http://127.0.0.1:11434', fetch: globalThis.fetch }, opts || {});
  const mem = new Memory();
  let nllbP = null, ollamaModel, ollamaChecked = 0;

  async function nllb() {
    if (!nllbP) nllbP = (async () => {
      const T = o.transformers; if (!T) throw new Error('NLLB: transformers yok');
      if (o.configureEnv) o.configureEnv(T.env); else { T.env.allowRemoteModels = false; T.env.allowLocalModels = true; T.env.localModelPath = o.modelDir; T.env.useFSCache = false; }
      const devices = o.devices || (typeof process !== 'undefined' && process.platform === 'win32' ? ['dml', 'cpu'] : ['cpu']);
      let last;
      for (const device of devices) {
        try { const p = await T.pipeline('translation', o.modelId, { dtype: o.dtype, device }); p._fcDevice = device; return p; } catch (e) { last = e; }
      }
      throw last;
    })();
    nllbP.catch(() => { nllbP = null; });
    return nllbP;
  }

  async function findOllama() {
    if (!o.ollama || !o.fetch) return null;
    if (Date.now() - ollamaChecked < 60000) return ollamaModel;
    ollamaChecked = Date.now(); ollamaModel = null;
    try {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 1500);
      const r = await o.fetch(o.ollamaUrl + '/api/tags', { signal: ac.signal }); clearTimeout(t);
      const models = ((await r.json()).models || []).map((m) => m.name);
      // çeviri için güçlü çok dilli modeller öncelikli
      const pref = [/translategemma:27b/, /translategemma:12b/, /translategemma/, /gemma3:27b/, /qwen3:32b|qwen2\.5:32b/, /aya-expanse:32b|aya:35b/, /gemma3:12b/, /qwen3:14b|qwen2\.5:14b/, /aya/, /gemma/, /qwen/, /llama3/, /mistral/];
      for (const re of pref) { const m = models.find((n) => re.test(n)); if (m) { ollamaModel = m; break; } }
    } catch (e) { ollamaModel = null; }
    return ollamaModel;
  }

  async function viaOllama(text, from, to, terms, domain) {
    const model = await findOllama(); if (!model) return null;
    const gl = terms.map((e) => `- ${e[IDX[from]]} → ${e[IDX[to]]}`).join('\n');
    const prompt = (domain === 'genel' ? `You are a professional translator. Translate the text from ${NAMES[from]} to ${NAMES[to]} naturally and accurately.\n` : `You are a certified aviation translator (ICAO, EASA, FAA terminology). Translate the text from ${NAMES[from]} to ${NAMES[to]}.\n` +
      `Use formal, official register suitable for aviation training and regulatory documents — never colloquial.\n`) +
      `Keep numbers, units, codes, call signs and abbreviations (e.g. AGL, VFR, METAR) exactly as written. Keep line breaks.\n` +
      (gl ? `Mandatory terminology (always use these translations):\n${gl}\n` : '') +
      `Output ONLY the translation, nothing else.\n\nText:\n${text}`;
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), Math.max(30000, text.length * 200));
    try {
      const r = await o.fetch(o.ollamaUrl + '/api/generate', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, prompt, stream: false, options: { temperature: 0.1 } }) });
      const j = await r.json(); const out = String(j.response || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      return out ? { text: out, engine: 'ollama:' + model } : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }

  async function viaNllb(text, from, to) {
    const p = await nllb(), parts = sentences(text), flat = [];
    for (const part of parts) if (part.segs) for (const s of part.segs) flat.push(s);
    const out = new Map();
    for (const s of flat) {
      const core = s.trim(); if (!core || out.has(core)) continue;
      const exact = mem.exact(core, from, to);
      if (exact) { out.set(core, exact); continue; }
      if (!/[\p{L}]/u.test(core)) { out.set(core, core); continue; } // yalnız sayı / sembol
      const n = core.length;
      const r = await p(core, { src_lang: NLLB[from], tgt_lang: NLLB[to], max_new_tokens: Math.min(1024, Math.round(n * 1.5) + 32), num_beams: o.beams || 1 });
      out.set(core, String((Array.isArray(r) ? r[0] : r).translation_text || '').trim());
    }
    const joined = parts.map((part) => part.raw !== undefined ? part.raw : part.segs.map((s) => {
      const core = s.trim(), lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
      return lead + (out.get(core) || core) + trail;
    }).join('')).join('');
    return { text: joined, engine: 'nllb:' + (p._fcDevice || 'cpu') };
  }

  function chunks(text, max) { // paragraf sınırında böl; satır yapısı korunur
    const paras = String(text).split(/(\n\s*\n)/), out = []; let cur = '';
    for (const p of paras) { if ((cur + p).length > max && cur) { out.push(cur); cur = ''; } cur += p; }
    if (cur) out.push(cur); return out;
  }
  async function viaLlm(text, from, to, domain) {
    if (!o.llm) return null;
    let res = '';
    for (const part of chunks(text, 1600)) {
      const lead = part.match(/^\s*/)[0], trail = part.match(/\s*$/)[0], core = part.trim();
      if (!core) { res += part; continue; }
      const ex = mem.exact(core, from, to);
      const out = ex || await o.llm.complete(gemmaPrompt(core, from, to, mem.termsIn(core, from), domain), { maxTokens: Math.min(4096, Math.round(core.length * 2) + 64) });
      if (!out || !String(out).trim()) return null;
      res += lead + String(out).replace(/<end_of_turn>[\s\S]*$/, '').trim() + trail;
    }
    return { text: res, engine: 'translategemma:' + (o.llm.name || '') };
  }

  return {
    detect,
    async translate(text, from, to, x = {}) {
      text = String(text || ''); if (!text.trim()) return { text, engine: 'bos' };
      if (!from || from === 'auto') from = detect(text);
      if (from === to) return { text, engine: 'ayni' };
      if (!NLLB[from] || !NLLB[to]) throw new Error('Desteklenmeyen dil: ' + from + ' → ' + to);
      if (x.memory) mem.load(x.memory);
      const exact = mem.exact(text, from, to); if (exact) return { text: exact, engine: 'bellek' };
      const terms = mem.termsIn(text, from);
      if (x.llm !== false && o.llm) { try { const r = await viaLlm(text, from, to, x.domain); if (r) return Object.assign(r, { terms: terms.length, review: reviewTranslation(text, r.text, from, to, terms) }); } catch (e) { /* NLLB'ye geç */ } }
      if (x.ollama !== false) { const r = await viaOllama(text, from, to, terms, x.domain); if (r) return Object.assign(r, { terms: terms.length, review: reviewTranslation(text, r.text, from, to, terms) }); }
      const r = await viaNllb(text, from, to); return Object.assign(r, { terms: terms.length, review: reviewTranslation(text, r.text, from, to, terms) });
    },
    async warm() { await nllb(); return true; },
    status: () => ({ nllbLoaded: !!nllbP, ollama: ollamaModel || null, llm: o.llm ? o.llm.name : null }),
  };
}

const FCMT_API = { create, detect, sentences, Memory, NLLB, gemmaPrompt };
if (typeof module === 'object' && module.exports) module.exports = FCMT_API; else self.FCMT = FCMT_API; // tarayıcı / Web Worker
