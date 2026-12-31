const {JSDOM} = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

function translator(t, adapter, online = true, checkpoint) {
  const dom = new JSDOM('<main></main>', {url:'https://test.invalid', runScripts:'outside-only'});
  const w = dom.window;
  t.after(() => w.close());
  const load = file => require('node:vm').runInContext(fs.readFileSync(path.join(__dirname,'../www',file),'utf8'),dom.getInternalVMContext(),{filename:file});
  load('cekirdek/fc-core.js');
  const {el} = w.FC.ui;
  let progress;
  const calls = [];
  w.vscodeTranslation = {
    list:async () => [{id:'study-model',origin:'synthetic',token:'selected'}],
    onProgress:cb => { progress=cb; return () => { progress=null; }; },
    cancel:() => {},
    run:async request => {
      calls.push([request.text,request.mode]);
      progress({requestId:request.id,source:'CV simulator · '+request.mode});
      return adapter(request);
    }
  };
  w.AbortSignal = AbortSignal;
  w.AbortController = AbortController;
  if (checkpoint) w.localStorage.setItem('levanten.cv-translation.v1', checkpoint);
  w.AC = {sayfa:{},alt:()=> 'ceviri', sekmeler:()=>el('nav'), t:x=>x, lang:()=> 'tr',
    ayar:()=>({aiOnline:online}), arSatir:text=>el('span',{text}), anlamSatir:x=>el('span',{text:x.tr}),
    D:{sozluk:[],cumle:[],diyalog:[],kalip:[{tr:'Merhaba',en:'Hello',ar:'مرحبا'}],atasozu:[],deyim:[]}};
  for (const file of ['translation-sections.js','section-panel.js','yazma.js']) load(file);
  const page = w.document.querySelector('main');
  w.AC.sayfa.yazma(page);
  const find = sel => page.querySelector(sel);
  const start = find('.la-arac .primary');
  assert.equal(page.querySelectorAll('form').length,1);
  assert.equal(page.querySelectorAll('.la-ceviri-giris').length,1);
  assert.equal(start.form,find('form'));
  return {w, calls, page, find, start, input:find('.la-ceviri-giris'), status:find('[role=status]')};
}

const tick = () => new Promise(resolve => setImmediate(resolve));
test('Ana Çevir, CV satırlarını sırayla işler ve çalışan hizmeti, lehçeyi ve Fasih karşılığı gösterir', async t => {
  const lines = ['Deneme CV: dil kulübünde öğrenciyim.', 'Her hafta Arapça çalışırım.', 'Konuşma pratiği yaparım.'];
  let release;
  const ui = translator(t,async ({text,mode,study}) => {
    assert.equal(study,true);
    if (text===lines[0]) await new Promise(resolve=>{release=resolve;});
    if (text===lines[1] && mode==='online') throw Error('sentetik kesinti');
    return {text:'شامي',fusha:'فصحى',note:'Kullanım notu',dialect:true,source:'sentetik '+mode,complete:true};
  });
  await tick();
  ui.find('.la-arac button.ghost').click();
  ui.find('.la-tus-k').click();
  assert.equal(ui.input.value,'ض');
  ui.input.value=lines.join('\n');
  ui.find('[type=checkbox]').click();
  ui.start.click();
  assert.match(ui.status.textContent,/1 \/ 3 · CV simulator · online/);
  assert.equal(ui.calls.length,1);
  release();
  await tick();
  assert.deepEqual(ui.calls,[[lines[0],'online'],[lines[1],'online'],[lines[1],'offline'],[lines[2],'online']]);
  assert.equal(ui.status.textContent,'Tamamlandı');
  for (const text of ['شامي','فصحى','Kullanım notu','sentetik online × 2','sentetik offline × 1']) assert.ok(ui.page.textContent.includes(text));
});

test('Ana düğmede çevrimdışı bellek ve NLLB, iptal ve aynı taslaktan devam', async t => {
  let finish;
  const ui = translator(t,async ()=>{throw Error('yerel hizmet yok');},false);
  ui.w.FCYZ={available:()=>true,status:async()=>({mtModel:'synthetic-mt',packs:{mt:{installed:true},runtime:{installed:true}}}),
    translate:async (text,from,to,options)=>{
      assert.equal(options.ollama,false);
      assert.equal(options.llm,false);
      assert.deepEqual([from,to],['tr','ar']);
      return new Promise(resolve=>{finish=()=>resolve({text:'أتعلم',engine:'nllb:cpu'});});
    }};
  ui.find('[type=checkbox]').click();
  ui.input.value='Merhaba\nDil kursuna katıldım.';
  ui.start.click();
  await tick();
  assert.match(ui.status.textContent,/2 \/ 2 · synthetic-mt/);
  const edited=ui.find('.la-ceviri-cikti textarea');
  edited.value='مرحبا!'; edited.dispatchEvent(new ui.w.Event('input'));
  [...ui.page.querySelectorAll('button')].find(b=>b.textContent==='İptal').click();
  finish(); await tick();
  assert.equal(ui.status.textContent,'İptal edildi');
  assert.equal(ui.page.querySelectorAll('.la-ceviri-cikti textarea').length,1);
  ui.start.click(); await tick(); finish(); await tick();
  assert.deepEqual(ui.calls,[['Dil kursuna katıldım.','offline'],['Dil kursuna katıldım.','offline']]);
  assert.equal(ui.find('.la-ceviri-cikti textarea').value,'مرحبا!');
  assert.match(ui.page.textContent,/synthetic-mt · nllb:cpu · çevrimdışı × 1/);
  assert.ok(ui.page.textContent.includes('la.cv.fasihNot'));
});


test('Yeni pencere revizyonlu işi yalnız kalan satırdan çevrimdışı sürdürür', async t => {
  const key = 'levanten.cv-translation.v1';
  const result = {text:'onaylanan', source:'test', complete:true};
  const before = translator(t, ({text}) => text === 'bir' ? result : new Promise(()=>{}));
  before.input.value = 'bir\niki';
  before.start.click();
  await tick();
  const edit = before.find('.la-ceviri-cikti textarea');
  edit.value = 'düzeltme';
  edit.dispatchEvent(new before.w.Event('input'));
  const saved = before.w.localStorage.getItem(key);
  before.w.close();

  const after = translator(t, () => result, true, saved);
  await tick();
  assert.deepEqual(after.calls,[['iki','offline']]);
  const done = JSON.parse(after.w.localStorage.getItem(key));
  assert.ok(done.revision > JSON.parse(saved).revision);
  assert.equal(done.rows[0].result.text, 'düzeltme');
  assert.equal(done.state, 'complete');
  const paused = translator(t, () => result, true, JSON.stringify({...JSON.parse(saved),state:'cancelled'}));
  await tick();
  assert.deepEqual(paused.calls, []);
});
