// Foto e PDF restano solo nel telefono: chi ha il codice vede il programma, non i file.
// Fino al 2 gennaio 2027 i file dei biglietti condivisi andavano su Supabase: qui si puliscono i resti, una volta per codice.
async function svuotaServer() {
  if (modo !== 'pronto' || !navigator.onLine) return;
  for (const e of condivisi().filter(x => !x.soloQui)) {
    try { await rpc('tieni_allegati', { p_codice: e.codice, p_chiave: e.chiave, p_id: [] }); } catch (x) { if (x?.message !== 'HTTP 404') continue; } // 404: la funzione non c'è più, quindi nemmeno i file
    cambiaCond(e.codice, { soloQui: true, su: undefined, no: undefined, alleg: undefined });
  }
}
// Chi aveva già scaricato i file li tiene nel suo telefono; quelli mai arrivati non si possono più scaricare e si tolgono dall'elenco.
async function tieniRicevuti(t) {
  const l = t?.ospite ? di('tappe', t).filter(x => x.osp && x.file?.length) : []; if (!l.length) return;
  try { const ci = new Set(await tx('file', 'readonly', s => chiediDb(s.getAllKeys()))); for (const x of l) { const file = x.file.filter(f => ci.has(f.id)); if (file.length !== x.file.length) cambia('tappe', x.id, { file }); } } catch (x) { console.warn('allegati', x?.message); }
}
const ricevuti = t => [...new Map(di('tappe', t).filter(x => x.osp && fileDi(x)).sort((a, b) => (a.data + a.ora).localeCompare(b.data + b.ora)).reverse().map(x => [(x.file || []).map(f => f.id).join() + (x.link || ''), x])).values()].reverse();
const cardRicevuto = x => h`<article class="card pren"><button class="pr-testa" data-a="apri" data-f="vediTappa" data-id="${x.id}">${bollo(x.ico || 'ticket', x.tinta || 'lilla')}<span><small>Ricevuto</small><b>${x.titolo}</b><small>${x.data ? giornoBreve(x.data) + (x.ora ? ', ore ' + x.ora : '') : ''}</small></span>${ico('dx')}</button><div class="pr-piede"><button class="btn verde" data-a="mostraFile" data-r="tappe" data-id="${x.id}">${ico('ticket')}Mostra biglietto</button></div></article>`;
