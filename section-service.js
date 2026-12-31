'use strict';
const fs = require('node:fs');
const path = require('node:path');

function models(groups) {
  const result = [];
  for (const group of groups) {
    if (group.vendor !== 'customendpoint') continue;
    for (const entry of group.models || []) {
      let url;
      try { url = new URL(entry.url); } catch { continue; }
      if (url.username || url.password || url.search || url.hash || !entry.id) continue;
      const loopback = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
      const local = loopback && url.port === '18234' && entry.id === 'qwen3.5-9b' && url.protocol === 'http:';
      if (!local && (loopback || url.protocol !== 'https:')) continue;
      result.push({id:entry.id, url:url.href, origin:url.origin, local, token:JSON.stringify([url.href,entry.id])});
    }
  }
  return result;
}

function install({app, ipcMain, safeStorage, trusted}) {
  const catalog = () => models(JSON.parse(fs.readFileSync(path.join(app.getPath('appData'),'Code/User/chatLanguageModels.json'),'utf8').replace(/^\uFEFF/,'')));
  const active = new Map();
  const keyFile = path.join(app.getPath('userData'),'translation-accounts.json');
  const readKeys = () => fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile,'utf8')) : {};
  const bind = (name, callback) => ipcMain.handle('sections:'+name,(event, payload) => {
    if (!trusted(event)) throw Error('Geçersiz pencere');
    return callback(payload,event);
  });
  const remote = token => catalog().find(m => !m.local && m.token === token);
  bind('list', () => catalog().filter(m=>!m.local).map(({token,id,origin})=>({token,id,origin})));
  bind('key', ({token,account,key}) => {
    const model = remote(token);
    if (!model || !key || !safeStorage.isEncryptionAvailable()) throw Error('Anahtar saklanamadı');
    const keys = readKeys();
    keys[JSON.stringify([model.origin,account])] = safeStorage.encryptString(key).toString('base64');
    fs.writeFileSync(keyFile+'.tmp', JSON.stringify(keys));
    fs.renameSync(keyFile+'.tmp',keyFile);
  });
  bind('cancel', id => { active.get(id)?.abort(); });
  bind('run', async ({id,mode,token,account,consent,from,to,text,study,language}, event) => {
    const model = mode === 'offline' ? catalog().find(m=>m.local) : consent === true && remote(token);
    if (!model || !['tr-ar','en-ar','ar-tr','ar-en'].includes(from+'-'+to)) throw Error('Uygun VS Code hizmeti bekleniyor');
    const controller = new AbortController();
    active.set(id,controller);
    try {
      const headers = {'Content-Type':'application/json'};
      if (!model.local) {
        const encrypted = readKeys()[JSON.stringify([model.origin,account])];
        if (encrypted) headers.Authorization = 'Bearer '+safeStorage.decryptString(Buffer.from(encrypted,'base64'));
      }
      const source = id => [model.origin,id,model.local?'çevrimdışı':'çevrimiçi'].join(' · ');
      let instruction = 'Translate from '+from+' to '+to+'. Return only the complete translation.';
      if (study) {
        const noteLanguage = {tr:'Turkish',en:'English',ar:'Arabic'}[language] || 'Turkish';
        instruction += to === 'ar'
          ? ' Give vocalized Syrian Idlib dialect and Modern Standard Arabic. Return only JSON with string fields ar, fusha, note.'
          : ' Interpret Syrian dialect naturally. Return only JSON with string fields translation, note.';
        instruction += ' Write the usage note in '+noteLanguage+'.';
      }
      event.sender?.send('sections:progress',{requestId:id,source:source(model.id)});
      const response = await fetch(model.url,{method:'POST',headers, redirect:'error',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(model.local ? 180000 : 60000)]),
        body:JSON.stringify({model:model.id, messages:[
          {role:'system',content:instruction},
          {role:'user',content:text}]})});
      if (!response.ok) throw Error('Hizmet yanıtı '+response.status);
      const data = await response.json();
      const choice = data.choices?.[0];
      const content = choice?.message?.content;
      const result = {text:content, complete:choice?.finish_reason === 'stop', source:source(data.model || model.id)};
      if (study && result.complete) {
        const value = JSON.parse(content.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));
        result.text = to === 'ar' ? value.ar : value.translation;
        result.dialect = to === 'ar';
        if (result.dialect) {
          if (typeof value.fusha !== 'string' || !value.fusha.trim()) throw Error('Fasih karşılık eksik');
          result.fusha = value.fusha;
        }
        if (typeof value.note === 'string') result.note = value.note;
      }
      return result;
    } finally { active.delete(id); }
  });
}
module.exports = {install,models};
