/* Local CV / study draft. Online consent lasts only while this view is open. */
function sectionTranslationPanel(memory, bridge) {
  const panel = document.createElement('details');
  function control(tag, text, parent = panel) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  control('summary', 'Genel metin çevirisi');
  const direction = control('select', '');
  for (const pair of ['tr-ar','en-ar','ar-tr','ar-en']) control('option', pair, direction);
  const input = control('textarea', '');
  input.placeholder = 'Her bölümü ayrı satıra yazın';
  const label = control('label', 'Çevrimiçi modele göndermeye izin ver ');
  const consent = control('input','',label);
  consent.type = 'checkbox';
  const start = control('button','Çevir / devam et');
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
    try {
      report(mode==='offline' ? 'Yerel GGUF · qwen3.5-9b · çevrimdışı' : provider.selectedOptions[0]?.textContent+' · çevrimiçi');
      return await bridge.run({id,text,from,to,mode,token:provider.value,account:account.value,consent:consent.checked});
    } finally { signal.removeEventListener('abort',abort); }
  }
  const outputs = control('div','');
  const key = 'levanten.cv-translation.v1';
  let draft = JSON.parse(localStorage.getItem(key) || 'null');
  let controller;
  let onlineRequest;
  consent.onchange = () => { if (!consent.checked) onlineRequest?.abort(); };
  function persist() { localStorage.setItem(key, JSON.stringify(draft)); }
  function render() {
    outputs.replaceChildren();
    for (const [index,row] of draft.rows.entries()) {
      if (!row.result) continue;
      control('p',(index+1) + '. ' + row.result.source,outputs);
      const edit = control('textarea','',outputs);
      edit.value = row.result.text;
      edit.oninput = () => { row.result.text = edit.value; persist(); };
    }
    control('p', Array.from(sectionCounts(draft.rows), ([name,count]) => name + ' × ' + count).join(' · '), outputs);
  }
  if (draft) { input.value = draft.text; direction.value = draft.direction; render(); }
  cancel.onclick = () => controller?.abort();
  start.onclick = async () => {
    if (controller || !input.value.trim()) return;
    if (!draft || draft.text !== input.value || draft.direction !== direction.value) {
      draft = {text:input.value,direction:direction.value,rows:input.value.split(/\r?\n/).filter(s=>s.trim()).map(input=>({input}))};
      persist();
    }
    const [from,to] = draft.direction.split('-');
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
          const langs = ['tr','en','ar'];
          const match = memory().find(row => row[langs.indexOf(from)] === text.trim());
          if (match) report('Çeviri belleği · çevrimdışı');
          if (match) return {text:match[langs.indexOf(to)],source:'Çeviri belleği · çevrimdışı',complete:true};
          if (!bridge) throw Error('VS Code yerel model bağlantısı bekleniyor');
          return translate(text,from,to,'offline',signal,report);
        },
        save(index,result) {
          draft.rows[index].result = result;
          try { persist(); } catch(error) { delete draft.rows[index].result; throw error; }
          render();
        }
      });
      if (outcome === 'complete') status.textContent = 'Tamamlandı';
      if (outcome === 'cancelled') status.textContent = 'İptal edildi';
    } catch(error) { status.textContent = error.message; }
    finally { observer.disconnect(); controller=null; start.disabled=input.disabled=direction.disabled=false; }
  };
  return panel;
}
