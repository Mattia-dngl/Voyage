// Mostra foto e PDF dentro l'app, anche senza internet.
let pdfP = null;
const pdfjs = () => pdfP ??= import(new URL('lib/pdf.min.mjs', document.baseURI).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', document.baseURI).href; return m; }, e => { pdfP = null; throw e; });
FOGLI.visore = ({ r, id }) => {
  const x = trova(r, id); $('#foglio').classList.add('intero');
  mostra(x.titolo || x.nome, h`${x.codice && h`<div class="cod-grande"><small>Codice</small><b>${x.codice}</b></div>`}${(x.file || []).map(f => h`<section class="vis" data-file="${f.id}"><div class="pagine"><p class="muto">Apro ${f.nome}…</p></div><div class="bottoni"><button class="btn chiaro mini" data-a="condividiFile" data-file="${f.id}">${ico('condividi')}Condividi</button>${x.osp ? '' : h`<button class="btn testo mini rosso" data-a="togliFile" data-r="${r}" data-id="${id}" data-file="${f.id}">${ico('cestino')}Togli</button>`}</div></section>`)}${x.link && h`<a class="btn chiaro" href="${linkFuori(x.link)}" target="_blank" rel="noopener">${ico('web')}Apri il link</a>`}`);
  for (const f of x.file || []) disegnaFile(f, $(`.vis[data-file="${f.id}"] .pagine`), x.v);
};
async function disegnaFile(f, box, v) {
  const errore = t => { if (box.isConnected) box.innerHTML = h`<p class="err">${t}</p>`; };
  let d; try { d = await leggiFile(f.id); } catch {} if (!d && f.da) try { d = await scaricaFile(v, f); } catch { return errore('Non riesco a scaricarlo. Guarda se hai internet e riprova.'); } if (!d) return errore('Questo file non è in questo telefono. Aggiungilo di nuovo.');
  if (d.tipo !== 'application/pdf') { const i = new Image(), u = URL.createObjectURL(new Blob([d.dati], { type: d.tipo })); i.alt = f.nome; i.onload = () => URL.revokeObjectURL(u); i.onerror = () => { URL.revokeObjectURL(u); errore('Non riesco a mostrare questa foto. Prova con Condividi.'); }; i.src = u; box.replaceChildren(i); return; }
  try {
    const m = await pdfjs(), base = new URL('lib/', document.baseURI).href, doc = await m.getDocument({ data: d.dati.slice(0), standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', isEvalSupported: false }).promise; box.replaceChildren();
    const larg = Math.max(280, box.clientWidth), dpr = Math.min(3, Math.max(2, devicePixelRatio || 1));
    for (let n = 1; n <= Math.min(doc.numPages, 20) && box.isConnected; n++) {
      const p = await doc.getPage(n), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: larg / v0.width * dpr }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${f.nome}, pagina ${n}`); box.append(c);
      await p.render({ canvas: c, viewport: v }).promise;
    }
    if (doc.numPages > 20) box.append(Object.assign(document.createElement('p'), { className: 'muto', textContent: 'Qui vedi le prime 20 pagine. Per le altre usa Condividi.' }));
  } catch (e) { console.error(e); errore(e?.name === 'PasswordException' ? 'Questo PDF ha una password. Aprilo con Condividi.' : 'Non riesco a mostrare questo PDF. Prova con Condividi.'); }
}
