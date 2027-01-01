// Foto e PDF dei biglietti di un viaggio condiviso. Chi condivide li manda su Supabase a pezzi; chi ha il codice li scarica e li tiene nel telefono.
// Partono solo i file dei biglietti di quel viaggio, mai quelli in «Documenti» (carta d'identità, passaporto).
const PEZZO = 524288, MAX_ALLEGATO = 20 * 1048576;
const biglVisti = e => !!e?.bigl && e.alleg !== false;
const allegatiDi = (t, e) => biglVisti(e) ? [...new Map(di('prenotazioni', t).filter(p => p.data).flatMap(p => p.file || []).filter(f => f.peso <= MAX_ALLEGATO).map(f => [f.id, f])).values()] : [];
// Quello che si vede nel programma: solo i file già arrivati sul server.
function allegatiPer(pren, e) {
  const p = biglVisti(e) && trova('prenotazioni', pren); if (!p) return {};
  const file = (p.file || []).filter(f => e.su?.includes(f.id)).slice(0, 10).map(f => ({ id: f.id, nome: taglia(f.nome, 80), tipo: f.tipo, peso: f.peso }));
  return { ...(file.length ? { file } : {}), ...(p.link ? { link: taglia(p.link, 500) } : {}) };
}
const statoAllegati = (t, e) => { const l = allegatiDi(t, e), su = l.filter(f => e.su?.includes(f.id)).length, no = l.filter(f => e.no?.includes(f.id)).length; return { tot: l.length, su, no, manca: l.length - su - no }; };

let allegAperti = false, allegAncora = false;
async function mandaAllegati() {
  if (modo !== 'pronto' || !navigator.onLine) return; if (allegAperti) { allegAncora = true; return; } allegAperti = true; allegAncora = false;
  const ora = c => condivisi().find(x => x.codice === c);
  try {
    for (const { codice, v } of condivisi()) {
      const t = trova('viaggi', v); let e = ora(codice); if (!t || !e || e.via) continue;
      const l = allegatiDi(t, e), ids = l.map(f => f.id);
      if (e.su?.some(x => !ids.includes(x))) { await rpc('tieni_allegati', { p_codice: codice, p_chiave: e.chiave, p_id: ids }); cambiaCond(codice, { su: (ora(codice)?.su || []).filter(x => ids.includes(x)) }); }
      for (const f of l) {
        e = ora(codice); if (!e) break; if (e.su?.includes(f.id) || e.no?.includes(f.id) || !allegatiDi(t, e).some(x => x.id === f.id)) continue;
        const d = await leggiFile(f.id); if (!d) continue;
        const parti = Math.max(1, Math.ceil(d.dati.byteLength / PEZZO)); let r = 'ok';
        for (let n = 0; n < parti && r === 'ok'; n++) r = await rpc('carica_allegato', { p_codice: codice, p_chiave: e.chiave, p_id: f.id, p_n: n, p_parti: parti, p_dati: await inTesto(d.dati.slice(n * PEZZO, (n + 1) * PEZZO)) }, 60000);
        if (r === 'no') break;
        const adesso = ora(codice); if (!adesso) break;
        if (r === 'pieno') { cambiaCond(codice, { no: [...(adesso.no || []), f.id] }); avviso(`Non c’è più posto per condividere «${taglia(f.nome, 30)}». Nel tuo telefono resta.`, null, 'attento'); continue; }
        cambiaCond(codice, { su: [...(adesso.su || []), f.id] }); daSincronizzare(300);
      }
    }
  } catch (x) { console.warn('allegati', x?.message); } // si riprova alla prossima apertura
  finally { allegAperti = false; }
  if (allegAncora) mandaAllegati();
}

/* Chi ha ricevuto il codice */
function controllaAllegati(x) {
  const file = (Array.isArray(x.file) ? x.file : []).filter(f => /^[a-z0-9]{6,40}$/.test(f?.id)).slice(0, 10).map(f => ({ id: f.id, nome: taglia(f.nome, 80) || 'File', tipo: /^image\/(jpeg|png|webp|gif|heic|heif)$/.test(f.tipo) ? f.tipo : 'application/pdf', peso: Number.isFinite(f.peso) ? f.peso : 0 }));
  return { ...(file.length ? { file } : {}), ...(typeof x.link === 'string' && linkFuori(x.link) !== '#' ? { link: taglia(x.link, 500) } : {}) };
}
const scarichi = new Map();
function scaricaFile(v, f) {
  if (!scarichi.has(f.id)) scarichi.set(f.id, (async () => {
    const gia = await leggiFile(f.id); if (gia) return gia;
    const codice = trova('viaggi', v)?.ospite?.codice, pezzi = []; let parti = 1;
    for (let n = 0; n < parti; n++) { const r = await rpc('leggi_allegato', { p_codice: codice, p_id: f.da, p_n: n }, 60000); if (!r) throw new Error('allegato mancante'); parti = Math.min(40, r.parti); pezzi.push(daTestoLento(r.dati)); }
    const dati = await new Blob(pezzi).arrayBuffer(), o = { id: f.id, nome: f.nome, tipo: f.tipo, dati, peso: dati.byteLength };
    await tx('file', 'readwrite', s => { s.put(o, f.id); }); return o;
  })().finally(() => scarichi.delete(f.id)));
  return scarichi.get(f.id);
}
// Li scarica subito, così si aprono anche senza internet.
async function scaricaAllegati(t) {
  if (!t?.ospite || t.ospite.finito || !navigator.onLine) return;
  try { const ci = new Set(await tx('file', 'readonly', s => chiediDb(s.getAllKeys()))); for (const f of new Map(di('tappe', t).filter(x => x.osp).flatMap(x => x.file || []).map(f => [f.id, f])).values()) if (!ci.has(f.id)) await scaricaFile(t.id, f); } catch (x) { console.warn('allegati', x?.message); }
}
const ricevuti = t => [...new Map(di('tappe', t).filter(x => x.osp && fileDi(x)).sort((a, b) => (a.data + a.ora).localeCompare(b.data + b.ora)).reverse().map(x => [(x.file || []).map(f => f.id).join() + (x.link || ''), x])).values()].reverse();
const cardRicevuto = x => h`<article class="card pren"><button class="pr-testa" data-a="apri" data-f="vediTappa" data-id="${x.id}">${bollo(x.ico || 'ticket', x.tinta || 'lilla')}<span><small>Ricevuto</small><b>${x.titolo}</b><small>${x.data ? giornoBreve(x.data) + (x.ora ? ', ore ' + x.ora : '') : ''}</small></span>${ico('dx')}</button><div class="pr-piede"><button class="btn verde" data-a="mostraFile" data-r="tappe" data-id="${x.id}">${ico('ticket')}Mostra biglietto</button></div></article>`;
