/* Local CV / study draft. Online consent lasts only while this view is open. */
function bindSectionTranslation({panel, direction, input, start, outputs, memory, bridge, archive}) {
  function control(tag, text, parent = panel) {
    const node = document.createElement(tag);
    if (tag === 'button') node.type = 'button';
    node.textContent = text;
    parent.append(node);
    return node;
  }
  const label = control('label', 'Çevrimiçi modele göndermeye izin ver ');
  const consent = control('input','',label);
  consent.type = 'checkbox';
  const cancel = control('button','İptal');
  const status = control('p','');
  status.setAttribute('role','status');
  const provider = control('select','',control('label','Çevrimiçi hizmet '));
  const account = control('input','',control('label','Hesap '));
  account.value = localStorage.getItem('translation-account') || '';
  account.onchange = () => localStorage.setItem('translation-account',account.value);
  const secret = control('input','',control('label','Sağlayıcı anahtarı '));
  secret.type = 'password';
  const storeKey = control('button','Anahtarı kaydet');
  storeKey.onclick = async () => {
    try { await bridge.key({token:provider.value,account:account.value,key:secret.value}); secret.value=''; status.textContent='Anahtar kaydedildi'; }
    catch { status.textContent='Anahtar kaydedilemedi'; }
  };
  bridge?.list().then(items => {
    for (const item of items) control('option',item.origin+' · '+item.id,provider).value=item.token;
    const saved = localStorage.getItem('translation-model');
    const selected = items.find(m=>m.token===saved) || items.find(m=>m.id==='DeepSeek-V4.1-Flash-1214-UNCENSORED') || items[0];
    if (selected) provider.value=selected.token;
  }).catch(()=>{ status.textContent='VS Code model listesi okunamadı'; });
  provider.onchange = () => { consent.checked=false; onlineRequest?.abort(); localStorage.setItem('translation-model',provider.value); };
  async function translate(text,from,to,mode,signal,report) {
    signal.throwIfAborted();
    const id = crypto.randomUUID();
    const abort = () => bridge.cancel(id);
    signal.addEventListener('abort',abort,{once:true});
    const unsubscribe = bridge.onProgress(({requestId, source}) => {
      if (requestId === id && !signal.aborted) report(source);
    });
    try {
      return await bridge.run({id,text,from,to,mode,token:provider.value,account:account.value,
        consent:consent.checked,study:true,language:AC.lang()});
    } finally { unsubscribe(); signal.removeEventListener('abort',abort); }
  }
  panel.append(outputs);
  const examples = control('div','');
  const key = 'levanten.cv-translation.v1';
  let stored = localStorage.getItem(key);
  let draft = JSON.parse(stored || 'null');
  let controller;
  let onlineRequest;
  consent.onchange = () => { if (!consent.checked) onlineRequest?.abort(); };
  function persist() {
    if (localStorage.getItem(key) !== stored) {
      controller?.abort();
      throw Error('Taslak başka bir pencerede değişti. Çeviri formunu yeniden açın.');
    }
    const next = JSON.stringify({...draft, revision:(draft.revision || 0) + 1});
    localStorage.setItem(key, next);
    draft.revision = (draft.revision || 0) + 1;
    stored = next;
  }
  function render() {
    outputs.replaceChildren();
    for (const [index,row] of draft.rows.entries()) {
      if (!row.result) continue;
      control('p',(index+1) + '. ' + row.result.source,outputs);
      if (row.result.dialect) outputs.append(AC.arSatir(row.result.text, {buyuk:true}));
      if (row.result.fusha) control('p', AC.t('la.k.fusha') + ' · ' + row.result.fusha, outputs);
      if (row.result.note) control('p', row.result.note, outputs);
      const edit = control('textarea','',outputs);
      edit.value = row.result.text;
      edit.oninput = () => { row.result.text = edit.value; persist(); };
      if (row.result.dialect) edit.onchange = render;
    }
    control('p', Array.from(sectionCounts(draft.rows), ([name,count]) => name + ' × ' + count).join(' · '), outputs);
  }
  if (draft) { input.value = draft.text; direction.value = draft.direction; render(); }
  cancel.onclick = () => {
    controller?.abort();
    if (draft) { draft.state = 'cancelled'; persist(); }
  };
  panel.onsubmit = async event => {
    event.preventDefault();
    if (controller || !input.value.trim()) return;
    if (!draft || draft.text !== input.value || draft.direction !== direction.value) {
      draft = {text:input.value,direction:direction.value,rows:input.value.split(/\r?\n/).filter(s=>s.trim()).map(input=>({input}))};
      persist();
      render();
    }
    draft.state = 'running';
    persist();
    const [from,to] = draft.direction.split('-');
    examples.replaceChildren();
    controller = new AbortController();
    const running = controller;
    const observer = new MutationObserver(() => { if (!panel.isConnected) running.abort(); });
    observer.observe(document.body,{childList:true,subtree:true});
    start.disabled = input.disabled = direction.disabled = true;
    const permitted = () => panel.isConnected && consent.checked && AC.ayar().aiOnline !== false && navigator.onLine !== false;
    const progress = (index, source) => { status.textContent = (index+1)+' / '+draft.rows.length+' · '+source; };
    try {
      const outcome = await translateSections(draft.rows,{
        signal:running.signal, permitted, progress,
        online: async (text,signal,report) => {
          if (!bridge) throw Error('VS Code hizmeti bağlı değil');
          onlineRequest = new AbortController();
          const request = AbortSignal.any([signal, onlineRequest.signal, AbortSignal.timeout(60000)]);
          try {
            return await translate(text,from,to,'online',request,report);
          } finally { onlineRequest = null; }
        },
        local: async (text,signal,report) => {
          signal.throwIfAborted();
          const hits = archive(text,from);
          if (hits.length) {
            control('h4',AC.t('la.cv.arsivden'),examples);
            for (const hit of hits) {
              const example = control('div','',examples);
              example.append(AC.arSatir(hit.ar,{kucuk:true}),AC.anlamSatir(hit));
            }
          }
          const langs = ['tr','en','ar'];
          const match = memory().find(row => row[langs.indexOf(from)] === text.trim());
          if (match) report('Çeviri belleği · çevrimdışı');
          if (match) return {text:match[langs.indexOf(to)],source:'Çeviri belleği · çevrimdışı',complete:true};
          try {
            if (!bridge) throw Error('VS Code yerel model bağlantısı bekleniyor');
            const result = await translate(text,from,to,'offline',signal,report);
            if (result.complete && result.text?.trim()) return result;
            throw Error('Eksik yerel çeviri');
          } catch (error) {
            signal.throwIfAborted();
            const local = window.FCYZ;
            const pack = local?.available() && await local.status();
            if (!pack?.packs?.mt?.installed || !pack.packs.runtime?.installed) throw error;
            signal.throwIfAborted();
            report(pack.mtModel + ' · çevrimdışı');
            const result = await local.translate(text,from,to,{memory:memory(),domain:'genel',llm:false,ollama:false});
            signal.throwIfAborted();
            return {text:result.text, source:(result.engine?.startsWith('nllb:') ? pack.mtModel + ' · ' + result.engine : result.engine) + ' · çevrimdışı', complete:!!result.engine,
              note:to === 'ar' && result.engine?.startsWith('nllb:') ? AC.t('la.cv.fasihNot') : ''};
          }
        },
        save(index,result) {
          draft.rows[index].result = result;
          try { persist(); } catch(error) { delete draft.rows[index].result; throw error; }
          render();
        }
      });
      if (draft.state !== 'cancelled' && (outcome !== 'cancelled' || panel.isConnected)) {
        draft.state = outcome;
        persist();
      }
      if (outcome === 'complete') status.textContent = 'Tamamlandı';
      if (outcome === 'waiting') status.textContent += ' · Devam etmek için Çevir düğmesine basın';
      if (outcome === 'cancelled') status.textContent = 'İptal edildi';
    } catch(error) { status.textContent = error.message; }
    finally { observer.disconnect(); controller=null; start.disabled=input.disabled=direction.disabled=false; }
  };
  if (draft?.state === 'running') queueMicrotask(() => {
    if (panel.isConnected && !controller) panel.requestSubmit();
  });

}
