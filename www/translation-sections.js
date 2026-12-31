/* Sequential translation with one durable checkpoint per accepted section.
   Adapters report the serving model and reject incomplete responses. */
'use strict';
async function translateSections(rows, options) {
  const { signal, permitted, online, local, save, progress } = options;
  for (const [index, row] of rows.entries()) {
    if (signal.aborted) return 'cancelled';
    if (row.result) continue;
    const routes = permitted() ? [online, local] : [local];
    for (const route of routes) {
      if (signal.aborted) return 'cancelled';
      if (route === online && !permitted()) continue;
      let result;
      try {
        result = await route(row.input, signal, source => progress(index, source));
        if (!result || typeof result.text !== 'string' || !result.text.trim() ||
            !result.source || result.complete !== true) throw Error('Eksik çeviri');
      } catch (error) {
        if (signal.aborted) return 'cancelled';
        if (route === online) continue;
        progress(index, error.message);
        return 'waiting';
      }
      if (signal.aborted) return 'cancelled';
      if (route === online && !permitted()) continue;
      if (!row.result) {
        await save(index, result);
        row.result = result;
      }
      break;
    }
  }
  return 'complete';
}

function sectionCounts(rows) {
  const counts = new Map();
  for (const { result } of rows) {
    if (result) counts.set(result.source, (counts.get(result.source) || 0) + 1);
  }
  return counts;
}
if (typeof module !== 'undefined' && module.exports)
  module.exports = { translateSections, sectionCounts };
