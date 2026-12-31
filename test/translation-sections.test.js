const test = require('node:test');
const assert = require('node:assert/strict');
const {translateSections, sectionCounts} = require('../www/translation-sections');
const answer = (text, source) => ({text, source, complete:true});
test('Kesinti, sonraki bölümde dönüş, sıra ve düzeltme', async () => {
  const rows = ['a','b','c'].map(input => ({input}));
  rows[0].result = answer('elle', 'düzeltme');
  const saved = [];
  const options = {
    signal:new AbortController().signal, permitted:()=>true, progress:()=>{},
    online:async input => { if(input==='b') throw Error('timeout'); return answer(input,'online'); },
    local:async input => answer(input,'offline'),
    save:async index => saved.push(index)
  };
  assert.equal(await translateSections(rows, options),'complete');
  assert.deepEqual(saved,[1,2]);
  assert.equal(rows[0].result.text,'elle');
  assert.deepEqual([...sectionCounts(rows)],[['düzeltme',1],['offline',1],['online',1]]);
});
test('İzin geri alma, çevrimdışı bekleme ve iptal', async () => {
  const rows = [{input:'a'}];
  const controller = new AbortController();
  let allowed = true, requests = 0;
  const options = {
    signal:controller.signal, permitted:()=>allowed, progress:()=>{},
    online:async () => { requests++; allowed=false; return answer('late','online'); },
    local:async () => ({complete:false}), save:async () => assert.fail()
  };
  assert.equal(await translateSections(rows,options),'waiting');
  assert.equal(await translateSections(rows,options),'waiting');
  options.local = async () => { controller.abort(); return answer('late','offline'); };
  assert.equal(await translateSections(rows,options),'cancelled');
  assert.equal(requests,1);
  assert.equal(rows[0].result,undefined);
});
test('VS Code kataloğu her çağrıda okunur ve çevrimdışı istek yalnız belirtilen GGUF modeline gider', async t => {
  const { install } = require('../section-service');
  const fs = require('node:fs');
  const path = require('node:path');
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'la-sections-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const dir = path.join(root,'Code','User');
  fs.mkdirSync(dir,{recursive:true});
  const remote = {id:'synthetic',url:'https://example.invalid/v1/chat/completions'};
  const local = {id:'qwen3.5-9b',url:'http://127.0.0.1:18234/v1/chat/completions'};
  const configure = models => fs.writeFileSync(path.join(dir,'chatLanguageModels.json'),JSON.stringify([{vendor:'customendpoint',models}]));
  configure([remote,local]);
  const handlers = {};
  install({app:{getPath:()=>root},trusted:()=>true,ipcMain:{handle:(name,fn)=>handlers[name]=fn}});
  const run = opts=>handlers['sections:run']({}, {id:'test',from:'en',to:'ar',text:'example',...opts});
  const [item] = handlers['sections:list']({});
  await assert.rejects(run({mode:'online',token:item.token,consent:false}));
  t.mock.method(global,'fetch',async url=>{
    assert.equal(url,local.url);
    return {ok:true,json:async()=>({model:local.id,choices:[{message:{content:'مثال'},finish_reason:'stop'}]})};
  });
  const result = await run({mode:'offline'});
  assert.equal(result.complete,true);
  assert.match(result.source,/qwen3.5-9b/);
  const events = [];
  t.mock.method(global,'fetch',async (url,options) => {
    assert.equal(url, remote.url);
    const body = JSON.parse(options.body);
    assert.match(body.messages[0].content,/Idlib/);
    assert.equal(body.messages[1].content,'I study Arabic at a language club.');
    return {ok:true,json:async()=>({model:'synthetic-serving-model',choices:[{finish_reason:'stop',
      message:{content:JSON.stringify({ar:'بتعلّم عربي',fusha:'أتعلم العربية',note:'Study example'})}}]})};
  });
  const study = await handlers['sections:run']({sender:{send:(channel,payload)=>events.push([channel,payload])}},
    {id:'study',mode:'online',consent:true,token:item.token,from:'en',to:'ar',text:'I study Arabic at a language club.',study:true});
  assert.deepEqual(events,[['sections:progress',{requestId:'study',source:'https://example.invalid · synthetic · çevrimiçi'}]]);
  assert.equal(study.fusha,'أتعلم العربية');
  assert.equal(study.text,'بتعلّم عربي');
  assert.match(study.source,/synthetic-serving-model/);
  configure([remote]);
  await assert.rejects(run({mode:'offline'}));
});
