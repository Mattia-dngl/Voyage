// Il viaggio in un PDF da tenere: copertina, giorni, biglietti, spese, valigia e alla fine i file allegati. Si crea tutto nel telefono, senza mandarlo a nessuno.
let creaP = null;
const pdfCrea = () => creaP ??= import(new URL('lib/pdf-crea.min.mjs', document.baseURI).href).catch(e => { creaP = null; throw e; });
const TINTE = { cielo: ['#e0eefb', '#23629f'], salvia: ['#e2efe6', '#2f5b43'], sabbia: ['#f9efdd', '#8a5d1c'], lilla: ['#ebe8fb', '#5a4cae'], pesca: ['#fde9e1', '#a84a2d'], grigio: ['#edeff3', '#4d5873'] };
const allegatiViaggio = t => [...di('prenotazioni', t).sort((a, b) => (a.data || '').localeCompare(b.data || '')), ...di('tappe', t).filter(x => x.osp && fileDi(x)), ...S.documenti.filter(d => d.v === t.id)];
const pesoViaggio = t => [...new Map(allegatiViaggio(t).flatMap(x => x.file || []).map(f => [f.id, f.peso || 0])).values()].reduce((a, b) => a + b, 0);

const inImmagine = (src, tieni) => new Promise((si, no) => { const i = new Image(), u = typeof src === 'string' ? src : URL.createObjectURL(src); i.onload = () => { si(i); if (!tieni && u !== src) setTimeout(() => URL.revokeObjectURL(u), 5000); }; i.onerror = () => no(new Error('immagine')); i.src = u; });
const inByte = (c, tipo, q) => new Promise((si, no) => c.toBlob(b => b ? b.arrayBuffer().then(si, no) : no(new Error('immagine')), tipo, q));
const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

async function creaRicordo(t) {
  const { PDFDocument, rgb, fontkit } = await pdfCrea(), L = 595.28, A = 841.89, M = 46, LM = L - M * 2, mancano = [];
  const preso = async u => { const r = await fetch(new URL(u, document.baseURI)); if (!r.ok) throw new Error(u); return r.arrayBuffer(); };
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const F = { 500: await doc.embedFont(await preso('font/figtree-500.ttf'), { subset: true }), 800: await doc.embedFont(await preso('font/figtree-800.ttf'), { subset: true }) }, noti = new Set(F[500].getCharacterSet());
  doc.setTitle(t.nome); doc.setCreator('Voyage'); doc.setLanguage('it');
  const col = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)), INK = '#14224a', TESTO = '#3f4a66', MUTO = '#5b6580', VERDE = '#2f5b43';
  const pulito = s => String(s ?? '').normalize('NFC').replace(/[\u202f\u2007\u2009]/g, ' ').replace(/[\u0000-\u001f\u200b-\u200f\u2060\ufe0f]/g, ' ');
  const sa = s => [...s].every(c => noti.has(c.codePointAt(0))), mis = tela(1, 1).getContext('2d'), car = (p, d) => `${p} ${d}px Figtree, system-ui, sans-serif`;
  const largo = (s, d, p) => { if (sa(s)) return F[p].widthOfTextAtSize(s, d); mis.font = car(p, 100); return mis.measureText(s).width * d / 100; };
  let pag, y; // y parte dall'alto
  // Una riga di testo. Alfabeti che il carattere non conosce (greco, arabo, giapponese, emoji) diventano una piccola immagine.
  async function scrivi(s, x, yy, d, p = 500, c = TESTO) {
    if (!s) return 0; const w = largo(s, d, p); if (sa(s)) { pag.drawText(s, { x, y: A - yy, size: d, font: F[p], color: col(c) }); return w; }
    const k = 4, q = tela(w * k + 8, d * 1.5 * k), g = q.getContext('2d'); g.font = car(p, d * k); g.fillStyle = c; g.textBaseline = 'alphabetic'; g.fillText(s, 0, d * 1.1 * k);
    pag.drawImage(await doc.embedPng(await inByte(q, 'image/png')), { x, y: A - yy - d * .4, width: q.width / k, height: q.height / k }); return w;
  }
  function righe(s, w, d, p = 500, max = 99) {
    const out = [];
    for (const par of String(s ?? '').split('\n').map(pulito)) {
      let r = ''; for (let parola of par.split(/\s+/).filter(Boolean)) {
        if (largo((r ? r + ' ' : '') + parola, d, p) <= w) { r += (r ? ' ' : '') + parola; continue; }
        if (r) out.push(r); r = ''; while (largo(parola, d, p) > w) { const c = [...parola]; let n = c.length; while (n > 1 && largo(c.slice(0, n).join(''), d, p) > w) n--; out.push(c.slice(0, n).join('')); parola = c.slice(n).join(''); } r = parola;
      } if (r) out.push(r);
    }
    if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/.{0,2}$/, '') + '…'; } return out;
  }
  const blocco = async (l, x, d, p, c, alt = d * 1.38) => { for (const r of l) { await scrivi(r, x, y + d * .95, d, p, c); y += alt; } };
  const tondo = (x, yy, w, h, r, c, bordo) => pag.drawSvgPath(`M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`, { x, y: A - yy, color: col(c), ...(bordo ? { borderColor: col(bordo), borderWidth: .8 } : {}) });
  const icone = new Map();
  async function icona(n, x, yy, d, c) {
    const k = n + c; if (!icone.has(k)) { const g = tela(96, 96), i = await inImmagine('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONE[n] || ICONE.pin}</svg>`)); g.getContext('2d').drawImage(i, 0, 0, 96, 96); icone.set(k, await doc.embedPng(await inByte(g, 'image/png'))); }
    pag.drawImage(icone.get(k), { x, y: A - yy - d, width: d, height: d });
  }
  const bollino = async (n, tinta, x, yy, d = 26) => { const [f, c] = TINTE[tinta] || TINTE.grigio; pag.drawCircle({ x: x + d / 2, y: A - yy - d / 2, size: d / 2, color: col(f) }); await icona(n, x + d * .24, yy + d * .24, d * .52, c); };
  const nuova = (fondo = '#fbf9f5') => { pag = doc.addPage([L, A]); pag.drawRectangle({ x: 0, y: 0, width: L, height: A, color: col(fondo) }); y = M; };
  const spazio = h => { if (y + h > A - 62) { nuova(); return true; } return false; };
  async function titolo(s, sotto) { spazio(150); if (y > M) y += 22; await scrivi(s, M, y + 22, 25, 800, INK); y += 33; if (sotto) await blocco(righe(sotto, LM, 11), M, 11, 500, MUTO); y += 10; }

  /* Copertina */
  const ag = agenda(t, S.tappe, S.prenotazioni), sp = speseDi(t, S.spese, S.prenotazioni), c = conti(t, sp), giorni = giorniViaggio(t), pren = di('prenotazioni', t);
  nuova(); {
    const w = 1240, h = Math.round(w * A / L), q = tela(w, h), g = q.getContext('2d'); let i; g.fillStyle = '#2b4a6f'; g.fillRect(0, 0, w, h);
    try { const f = t.fotoId && await leggiFile(t.fotoId); i = await inImmagine(f ? new Blob([f.dati], { type: f.tipo }) : 'img/' + (FOTO[t.foto] ? t.foto : 'ala') + '.jpg'); } catch {}
    if (i) { const k = Math.max(w / i.naturalWidth, h / i.naturalHeight); g.imageSmoothingQuality = 'high'; g.drawImage(i, (w - i.naturalWidth * k) / 2, (h - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k); }
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(12,24,58,.38)'); s.addColorStop(.28, 'rgba(12,24,58,0)'); s.addColorStop(.5, 'rgba(12,24,58,.1)'); s.addColorStop(.78, 'rgba(12,24,58,.78)'); s.addColorStop(1, 'rgba(12,24,58,.94)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    pag.drawImage(await doc.embedJpg(await inByte(q, 'image/jpeg', .86)), { x: 0, y: 0, width: L, height: A });
    await icona('aereo', M, M, 20, '#ffffff'); await scrivi('Il mio viaggio', M + 28, M + 15, 13, 800, '#ffffff');
    let d = 54; while (d > 26 && (righe(t.nome, LM, d, 800).length > 2)) d -= 4; const n = righe(t.nome, LM, d, 800, 3), con = t.persone.filter(p => p.id !== 'me').map(p => p.nome), sott = [periodo(t.inizio, t.fine), t.nome !== t.destinazione && t.destinazione, t.paese].filter(Boolean).join('  ·  ');
    y = A - 168 - n.length * d * 1.06 - (con.length ? 20 : 0); await blocco(n, M, d, 800, '#ffffff', d * 1.06); y += 10; await blocco(righe(sott, LM, 15, 500, 2), M, 15, 500, '#ffffff'); if (con.length) await blocco(righe('Con ' + con.join(', '), LM, 12.5, 500, 1), M, 12.5, 500, '#dfe7f5');
    const dati = [[giorni.length, giorni.length === 1 ? 'giorno' : 'giorni'], [ag.filter(x => x.data).length, 'cose in programma'], ...(pren.length ? [[pren.length, pren.length === 1 ? 'biglietto' : 'biglietti']] : []), ...(c.speso ? [[soldi(c.speso, t.valuta, 0), 'spesi']] : [])], pw = LM / dati.length; y = A - 92; pag.drawRectangle({ x: M, y: A - y + 12, width: LM, height: .8, color: col('#ffffff'), opacity: .45 });
    for (const [k, [a, b]] of dati.entries()) { await scrivi(pulito(String(a)), M + k * pw, y + 22, 23, 800, '#ffffff'); await scrivi(b, M + k * pw, y + 39, 10.5, 500, '#dfe7f5'); }
  }

  /* Giorno per giorno */
  const conData = ag.filter(x => x.data), idee = ag.filter(x => !x.data);
  nuova(); await titolo('Giorno per giorno', conData.length ? '' : 'In questo viaggio non c’era un programma scritto.');
  async function voce(x, ultima) {
    const [, i, tinta] = TIPI_TAPPA[x.tipo] || TIPI_TAPPA.altro, X = M + 84, W = L - M - X - 14, a = righe(x.titolo, W, 12.5, 800), b = righe(x.indirizzo, W, 10, 500, 3), n = righe(x.note, W, 10, 500, 12), h = 22 + a.length * 17 + (b.length ? 2 + b.length * 14 : 0) + (n.length ? 4 + n.length * 14 : 0);
    const nuovo = spazio(h + 8), y0 = y; if (!ultima) pag.drawRectangle({ x: M + 58.4, y: A - y0 - h - 12, width: 1.2, height: h - 16, color: col('#dcd8cf') });
    await scrivi(x.ora || '–', M, y0 + 25, 11.5, 800, INK); await bollino(x.ico || i, x.tinta || tinta, M + 46, y0 + 8); tondo(X - 2, y0, L - M - X + 2, h, 11, '#ffffff', '#e9e6df');
    y = y0 + 11; await blocco(a, X + 10, 12.5, 800, INK, 17); if (b.length) { y += 2; await blocco(b, X + 10, 10, 500, MUTO, 14); } if (n.length) { y += 4; await blocco(n, X + 10, 10, 500, TESTO, 14); } y = y0 + h + 8; return nuovo;
  }
  for (const [k, g] of giorni.entries()) {
    const l = conData.filter(x => x.data === g); if (!l.length) continue; spazio(120); y += 6;
    const e = 'Giorno ' + (k + 1), w = largo(e, 10.5, 800) + 20; tondo(M, y, w, 21, 10, VERDE); await scrivi(e, M + 10, y + 14.3, 10.5, 800, '#ffffff'); await scrivi(pulito(giornoLungo(g)), M + w + 10, y + 16, 15, 800, INK); y += 33;
    for (const [n, x] of l.entries()) await voce(x, n === l.length - 1); y += 6;
  }
  for (const x of conData.filter(x => !giorni.includes(x.data))) await voce({ ...x, note: [giornoLungo(x.data), x.note].filter(Boolean).join('\n') }, true);
  if (idee.length) { await titolo('Per la prossima volta', 'Le cose rimaste senza un giorno.'); for (const x of idee) await voce(x, true); }

  /* Biglietti e prenotazioni */
  if (pren.length) {
    await titolo('Biglietti e prenotazioni');
    for (const x of [...pren].sort((a, b) => ((a.data || '') + (a.ora || '')).localeCompare((b.data || '') + (b.ora || '')))) {
      const [nome, i, tinta] = TIPI_PREN[x.tipo] || TIPI_PREN.attivita, W = LM - 74, dati = [[x.dataFine ? periodo(x.data, x.dataFine) + (x.ora ? `, arrivo dalle ${x.ora}` : '') + (x.oraFine ? `, uscita entro le ${x.oraFine}` : '') : x.data && giornoLungo(x.data) + (x.ora ? ', ore ' + x.ora : '')], [x.indirizzo], [x.codice && 'Codice ' + x.codice], [x.prezzo > 0 && soldi(x.prezzo, x.valuta || t.valuta) + (x.pagato ? '' : ', da pagare')], [x.contatto], [x.link], [x.note]].map(z => z[0]).filter(Boolean);
      const a = righe(x.titolo, W, 13, 800), b = dati.map(z => righe(z, W, 10.5, 500, 12)), h = 36 + a.length * 18 + b.flat().length * 15; spazio(h + 9); const y0 = y; tondo(M, y0, LM, h, 13, '#ffffff', '#e9e6df'); await bollino(i, tinta, M + 14, y0 + 15, 32);
      y = y0 + 12; await blocco([nome], M + 60, 9.5, 500, MUTO, 14); await blocco(a, M + 60, 13, 800, INK, 18); for (const r of b) await blocco(r, M + 60, 10.5, 500, TESTO, 15); y = y0 + h + 9;
    }
  }

  /* Spese */
  const destra = async (s, yy, d, p, cc, x = L - M) => { s = pulito(s); await scrivi(s, x - largo(s, d, p), yy, d, p, cc); };
  if (sp.length) {
    await titolo('Quanto è costato'); spazio(90); tondo(M, y, LM, 74, 16, '#e2efe6'); await scrivi('In tutto', M + 20, y + 24, 11, 500, VERDE); await scrivi(pulito(soldi(c.tot, t.valuta)), M + 20, y + 55, 29, 800, INK);
    await destra([c.budget && `Massimo previsto ${soldi(c.budget, t.valuta)}`, c.previsto && `Ancora da pagare ${soldi(c.previsto, t.valuta)}`].filter(Boolean).join('  ·  '), y + 53, 10.5, 500, VERDE, L - M - 20); y += 90;
    for (const x of c.perCat) { const [n, i, tinta] = CAT_SPESA[x.c]; spazio(38); await bollino(i, tinta, M, y); await scrivi(n, M + 36, y + 11, 11.5, 800, INK); await destra(soldi(x.tot, t.valuta), y + 11, 11.5, 800, INK); const w = LM - 36; tondo(M + 36, y + 18, w, 7, 3.5, '#edeae3'); tondo(M + 36, y + 18, Math.max(7, w * x.tot / c.perCat[0].tot), 7, 3.5, TINTE[tinta][1]); y += 36; }
    y += 8; for (const x of [...sp].reverse()) {
      const d = righe(x.saldo ? `${nomeDi(t, x.da)} ha restituito a ${nomeDi(t, x.tra?.[0])}` : x.desc || CAT_SPESA[x.cat]?.[0], LM - 200, 10.5, 500, 2), h = d.length * 15 + 7; spazio(h); const y0 = y; pag.drawRectangle({ x: M, y: A - y0, width: LM, height: .6, color: col('#e6e2d9') });
      await scrivi(x.data ? pulito(fmt(x.data, { day: 'numeric', month: 'short' })) : '–', M, y0 + 15, 10, 500, MUTO); y = y0 + 5; await blocco(d, M + 58, 10.5, 500, TESTO, 15); await destra(soldi(x.val, t.valuta) + (x.pagato ? '' : ' (da pagare)'), y0 + 15, 10.5, 800, INK); y = y0 + h;
    }
    const par = t.persone.length > 1 ? pareggio(t, sp).mov : []; if (par.length) { y += 12; spazio(40 + par.length * 17); await scrivi('Conti ancora aperti', M, y + 12, 13, 800, INK); y += 22; for (const m of par) await blocco(righe(`${nomeDi(t, m.da) === 'Io' ? 'Devo' : nomeDi(t, m.da) + ' deve'} dare ${soldi(m.val, t.valuta)} a ${nomeDi(t, m.a) === 'Io' ? 'me' : nomeDi(t, m.a)}`, LM, 10.5), M, 10.5, 500, TESTO, 17); }
  }

  if (t.note) { await titolo('Le mie note'); for (const r of righe(t.note, LM, 11)) { spazio(17); await blocco([r], M, 11, 500, TESTO, 16); } }
  const val = di('valigia', t).filter(x => x.lista === 'valigia'); if (val.length) {
    await titolo('Cosa avevo in valigia'); const W = LM / 3; for (let k = 0; k < val.length; k += 3) { const r = val.slice(k, k + 3).map(x => righe(x.nome + (x.qta > 1 ? ' ×' + x.qta : ''), W - 24, 10.5, 500, 2)), h = Math.max(...r.map(z => z.length)) * 14 + 5; spazio(h); const y0 = y; for (const [j, z] of r.entries()) { pag.drawCircle({ x: M + j * W + 3, y: A - y0 - 8, size: 2.2, color: col('#3d7255') }); y = y0; await blocco(z, M + 12 + j * W, 10.5, 500, TESTO, 14); } y = y0 + h; }
  }

  /* Foto e PDF allegati, uno per pagina */
  const visti = new Set();
  const foglio = async x => { nuova('#ffffff'); await scrivi(righe(x.titolo || x.nome, LM, 11, 800, 1)[0] || '', M, 32, 11, 800, INK); };
  const metti = (w, h) => { const k = Math.min((L - 40) / w, (A - 92) / h, 2.5), lw = w * k, lh = h * k, o = { x: (L - lw) / 2, y: A - 46 - lh, width: lw, height: lh }; return o; };
  for (const x of allegatiViaggio(t)) for (const f of x.file || []) {
    if (visti.has(f.id)) continue; visti.add(f.id); const n = doc.getPageCount();
    try {
      let d = await leggiFile(f.id); if (!d && f.da) d = await scaricaFile(t.id, f); if (!d) throw new Error('non c’è');
      if (d.tipo === 'application/pdf') {
        let pagine; try { const o = await PDFDocument.load(d.dati); if (o.getPages().some(p => p.getRotation().angle % 360) || o.getForm().getFields().length) throw 0; pagine = await doc.embedPdf(o, o.getPageIndices()); await doc.flush(); } catch { pagine = null; }
        if (pagine) for (const p of pagine) { await foglio(x); pag.drawPage(p, metti(p.width, p.height)); }
        else { const m = await pdfjs(), base = new URL('lib/', document.baseURI).href, o = await m.getDocument({ data: d.dati.slice(0), standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', isEvalSupported: false }).promise; // PDF protetti, girati o con moduli: si copia l'immagine delle pagine
          for (let k = 1; k <= o.numPages; k++) { const p = await o.getPage(k), v = p.getViewport({ scale: 2.2 }), q = tela(v.width, v.height); await p.render({ canvas: q, viewport: v }).promise; const im = await doc.embedJpg(await inByte(q, 'image/jpeg', .9)); await foglio(x); pag.drawImage(im, metti(v.width / 2.2, v.height / 2.2)); } }
      } else { const i = await inImmagine(new Blob([d.dati], { type: d.tipo })), k = Math.min(1, 2000 / Math.max(i.naturalWidth, i.naturalHeight)), q = tela(i.naturalWidth * k, i.naturalHeight * k), g = q.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, q.width, q.height); g.drawImage(i, 0, 0, q.width, q.height); const im = await doc.embedJpg(await inByte(q, 'image/jpeg', .9)); await foglio(x); pag.drawImage(im, metti(q.width, q.height)); }
    } catch (e) { console.warn('ricordo', e?.message); while (doc.getPageCount() > n) doc.removePage(doc.getPageCount() - 1); mancano.push(f.nome || x.titolo || x.nome); }
  }

  const tot = doc.getPageCount(); for (let k = 1; k < tot; k++) { pag = doc.getPage(k); await scrivi(righe(t.nome, 300, 9, 500, 1)[0] || '', M, A - 24, 9, 500, MUTO); await destra(`${k + 1} di ${tot}`, A - 24, 9, 500, MUTO); }
  const nome = norm(t.nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'viaggio';
  return { file: new File([await doc.save()], `${nome}-${t.inizio.slice(0, 4)}.pdf`, { type: 'application/pdf' }), pagine: tot, mancano };
}

const AZIONI_RICORDO = {
  ricordo: async (d, b) => {
    const t = trova('viaggi', d.id); if (!t || b?.disabled) return; if (b) b.disabled = true; avviso('Preparo il PDF…', null, 'doc');
    try {
      const { file, pagine, mancano } = await creaRicordo(t); $('#avviso').classList.remove('su');
      const no = mancano.length ? ` Attenzione: non sono riuscito a metterci ${mancano.join(', ')}. Salva questi file a parte.` : '';
      apri('consegna', { titolo: 'Il PDF è pronto', testo: `${plurale(pagine, 'pagina', 'pagine')}, ${pesoTesto(file.size)}. ${iOS ? 'Tocca il pulsante e scegli «Salva su File».' : 'Tocca il pulsante per scaricarlo.'}${no}`, bottone: 'Salva il PDF', file, poi: () => { const ora = trova('viaggi', t.id); if (!ora) return; cambia('viaggi', t.id, { ricordo: oggi(), ricordoNo: mancano }); if (statoFine(ora)) setTimeout(() => apri('libera', { id: t.id }), 50); } });
    } catch (e) { console.error(e); avviso('Non riesco a creare il PDF. Chiudi e riapri l’app, poi riprova.', null, 'attento'); } finally { if (b) b.disabled = false; }
  },
  liberaViaggio: d => { chiudi(); viaViaggio(trova('viaggi', d.id)); }
};
const statoFine = t => t.fine < oggi();
FOGLI.libera = ({ id }) => {
  const t = trova('viaggi', id), p = pesoViaggio(t), no = t.ricordoNo || [];
  mostra('Hai salvato il PDF?', h`<p class="lead">Aprilo e guarda che ci sia tutto. Poi puoi eliminare il viaggio dall’app${p ? ` e liberare ${pesoTesto(p)}` : ''}.</p>${no.length ? h`<p class="err">Questi file non sono nel PDF: ${no.join(', ')}. Salvali prima di eliminare.</p>` : ''}<p class="muto">${condDi(t) ? 'Il codice smette di funzionare e i file spariscono anche dal server. Chi l’ha già aperto tiene la sua copia. ' : ''}Le chat con l’assistente non sono nel PDF.</p>`, h`<button type="button" class="btn chiaro" data-a="chiudi">Lo tengo ancora</button><button type="button" class="btn rosso-pieno" data-a="liberaViaggio" data-id="${id}">Ho il PDF, elimina</button>`);
};
const cartaRicordo = t => !statoFine(t) ? '' : h`<div class="card passo">${bollo('archivio', 'salvia')}<div><h2>${t.ricordo ? 'Hai già il PDF di questo viaggio' : 'Viaggio finito! Lo tieni in un PDF?'}</h2><p>${t.ricordo ? 'Se l’hai salvato, puoi eliminare il viaggio e liberare spazio.' : 'Ci metto giorni, spese, foto e biglietti. Poi puoi eliminare il viaggio e liberare spazio.'}</p></div><div class="bottoni">${t.ricordo ? h`<button class="btn chiaro" data-a="apri" data-f="libera" data-id="${t.id}">Elimina il viaggio</button><button class="btn testo" data-a="ricordo" data-id="${t.id}">Rifai il PDF</button>` : h`<button class="btn verde" data-a="ricordo" data-id="${t.id}">${ico('doc')}Crea il PDF</button>`}</div></div>`;
