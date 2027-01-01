// Condividere il programma con un codice. Su Supabase va solo quello che si vede qui in pacchetto(): mai note, codici di prenotazione o prezzi. Foto e PDF dei biglietti: js/allegati.js.
const SB = 'https://swkmpwbpgrvtodjqqwtd.supabase.co/rest/v1/rpc/', SB_PUBBLICA = 'sb_publishable_NNeEwX9U-Dsas5Oyvq8dgA_tgBlsYF1'; // chiave pubblica: permette solo le funzioni in supabase/
async function rpc(nome, corpo, ms = 12000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(SB + nome, { method: 'POST', signal: c.signal, headers: { apikey: SB_PUBBLICA, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
const codiceBello = c => c.slice(0, 4) + '-' + c.slice(4);
const linkCodice = c => location.origin + location.pathname + '#codice-' + c;
// Accetta il codice, il link o il messaggio intero incollato.
function leggiCodice(s) { s = String(s || ''); const m = s.match(/codice-([a-z0-9]{8})\b/i) || s.match(/(?:^|[^a-z0-9])([a-z0-9]{4})[\s-]?([a-z0-9]{4})(?![a-z0-9])/i); const c = m ? (m[1] + (m[2] || '')).toUpperCase() : ''; return /^[A-HJ-NP-Z2-9]{8}$/.test(c) ? c : ''; }

/* Chi condivide. Codice e chiave per modificarlo restano in impostazioni/condivisi. */
const condivisi = () => { const l = trova('impostazioni', 'condivisi')?.l; return Array.isArray(l) ? l : []; };
const scriviCondivisi = l => l.length ? salva('impostazioni', { id: 'condivisi', l }) : togli('impostazioni', 'condivisi');
const cambiaCond = (codice, parte) => scriviCondivisi(condivisi().map(e => e.codice === codice ? { ...e, ...parte } : e));
const condDi = t => condivisi().find(e => e.v === t.id);
function pacchetto(t, e) {
  const { bigl } = e;
  const num = x => Number.isFinite(x) ? x : null;
  return { v: 1, da: taglia(profilo().nome, 40), viaggio: { nome: t.nome, destinazione: t.destinazione, paese: t.paese || '', inizio: t.inizio, fine: t.fine, lat: num(t.lat), lng: num(t.lng), fuso: t.fuso || '', foto: t.foto || '', tipo: t.tipo || '' },
    tappe: agenda(t, S.tappe, bigl ? S.prenotazioni : []).slice(0, 400).map(x => ({ id: x.id.replace(/[^a-z0-9]/gi, ''), titolo: taglia(x.titolo), tipo: x.pren ? trova('prenotazioni', x.pren)?.tipo || 'attivita' : x.tipo || 'altro', p: !!x.pren, data: x.data || '', ora: x.ora || '', indirizzo: taglia(x.indirizzo), lat: num(x.lat), lng: num(x.lng), ...(x.pren ? allegatiPer(x.pren, e) : {}) })) };
}
const impronta = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
async function creaCodice(t, bigl) {
  const chiave = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join(''), p = pacchetto(t, { bigl }), codice = await rpc('condividi', { p_chiave: chiave, p_contenuto: p, p_fine: t.fine });
  if (!/^[A-Z2-9]{8}$/.test(codice)) throw new Error('codice'); scriviCondivisi([...condivisi().filter(e => e.v !== t.id), { v: t.id, codice, chiave, bigl, h: impronta(JSON.stringify(p)), visto: Date.now() }]); mandaAllegati();
}
// Le modifiche partono da sole qualche secondo dopo l'ultimo tocco, oppure appena torna internet.
let attesaSync, syncAperta = false;
function daSincronizzare(ms = 3000) { if (!condivisi().length) return; clearTimeout(attesaSync); attesaSync = setTimeout(sincronizza, ms); }
async function sincronizza() {
  if (modo !== 'pronto' || !navigator.onLine) return; if (syncAperta) return daSincronizzare(2000); syncAperta = true; let ancora = false;
  try {
    for (const e of condivisi()) {
      const t = trova('viaggi', e.v);
      if (!t) { // viaggio eliminato: si aspetta il tempo di «Annulla», poi il codice si spegne
        if (!e.via) { cambiaCond(e.codice, { via: Date.now() }); ancora = true; } else if (Date.now() - e.via < 12000) ancora = true; else { await rpc('chiudi_condivisione', { p_codice: e.codice, p_chiave: e.chiave }); if (!trova('viaggi', e.v)) scriviCondivisi(condivisi().filter(x => x.codice !== e.codice)); }
        continue;
      }
      if (e.via) cambiaCond(e.codice, { via: 0 });
      const p = pacchetto(t, e), h = impronta(JSON.stringify(p)); if (h === e.h && Date.now() - (e.visto || 0) < 864e5) continue;
      if (await rpc('aggiorna_condivisione', { p_codice: e.codice, p_chiave: e.chiave, p_contenuto: p, p_fine: t.fine })) cambiaCond(e.codice, { h, visto: Date.now() });
      else { scriviCondivisi(condivisi().filter(x => x.codice !== e.codice)); avviso(`Il codice di «${taglia(t.nome, 30)}» è scaduto. Se serve, creane uno nuovo.`, null, 'info'); }
    }
  } catch { ancora = false; } finally { syncAperta = false; }
  if (ancora) daSincronizzare(13000); mandaAllegati();
}
FOGLI.condividi = ({ id }) => {
  const t = trova('viaggi', id), e = condDi(t), cosa = 'Chi ha il codice vede giorni, orari, posti e le foto e i PDF dei biglietti. Se cambi qualcosa, lo vede anche lui da solo. Non vede note, spese e quello che hai in «Documenti».', campo = v => ({ k: 'bigl', l: 'Fai vedere anche voli, hotel e biglietti', t: 'si', aiuto: 'Anche le loro foto e i PDF.' });
  if (!e) return modulo({ titolo: 'Condividi il programma', bottone: 'Crea il codice', v: { bigl: true }, campi: [{ t: 'html', html: h`<p class="lead">${cosa}</p>` }, campo()], async salva(o) {
    try { await creaCodice(t, o.bigl); } catch (x) { console.error(x); avviso('Non riesco a creare il codice. Guarda se hai internet e riprova.', null, 'attento'); return false; }
    setTimeout(() => apri('condividi', { id }), 0); } });
  mostra('Condividi il programma', h`<div class="codice"><small>Il codice di ${t.nome}</small><b>${codiceBello(e.codice)}</b></div><p class="muto">${cosa}</p><div class="menu"><button data-a="copia" data-t="${codiceBello(e.codice)}">${ico('copia')}Copia solo il codice</button><button data-a="condBigl" data-id="${id}">${ico(e.bigl ? 'okc' : 'ticket')}<span>${e.bigl ? 'Voli, hotel e biglietti si vedono' : 'Voli, hotel e biglietti non si vedono'}<small>Tocca per ${e.bigl ? 'nasconderli' : 'mostrarli'}</small></span></button>${e.bigl ? h`<button data-a="condAlleg" data-id="${id}">${ico(biglVisti(e) ? 'okc' : 'foto')}<span>${biglVisti(e) ? 'Foto e PDF dei biglietti si vedono' : 'Foto e PDF dei biglietti non si vedono'}<small>${biglVisti(e) && statoAllegati(t, e).manca ? `Ne ho mandati ${statoAllegati(t, e).su} di ${statoAllegati(t, e).tot}: tieni aperta l’app. ` : ''}Tocca per ${biglVisti(e) ? 'nasconderli' : 'mostrarli'}</small></span></button>` : ''}<button class="rosso" data-a="condFine" data-id="${id}">${ico('x')}Smetti di condividere</button></div>`, h`<button type="button" class="btn verde" data-a="condManda" data-id="${id}">${ico('condividi')}Manda a qualcuno</button>`);
};
const AZIONI_CONDIVIDI = {
  condManda: async d => {
    const t = trova('viaggi', d.id), e = condDi(t), testo = `Ti mando il programma di ${t.nome}: ${linkCodice(e.codice)}\nSe hai già Voyage, tocca «Ho un codice» e scrivi ${codiceBello(e.codice)}`;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ text: testo }); } catch (x) { if (x?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(testo); avviso('Messaggio copiato: incollalo dove vuoi'); } catch { avviso('Non riesco a copiare: manda il codice che vedi qui.', null, 'attento'); }
  },
  condBigl: d => { const e = condDi(trova('viaggi', d.id)); cambiaCond(e.codice, { bigl: !e.bigl }); apri('condividi', { id: d.id }); daSincronizzare(300); },
  condAlleg: d => { const e = condDi(trova('viaggi', d.id)); cambiaCond(e.codice, { alleg: !biglVisti(e), no: [] }); apri('condividi', { id: d.id }); daSincronizzare(300); },
  condFine: d => { const t = trova('viaggi', d.id), e = condDi(t); conferma('Smettere di condividere?', 'Il codice non funziona più. Chi l’ha già usato tiene il programma com’è adesso, ma non riceve più le modifiche.', 'Smetti', async () => { try { await rpc('chiudi_condivisione', { p_codice: e.codice, p_chiave: e.chiave }); scriviCondivisi(condivisi().filter(x => x.codice !== e.codice)); avviso('Il codice non funziona più'); } catch { avviso('Non ci sono riuscito. Guarda se hai internet e riprova.', null, 'attento'); } }); },
  haCodice: () => { locale.nelBrowser = true; ridisegna(); apri('codice'); },
  ospAgg: d => aggiornaOspite(trova('viaggi', d.id), true)
};

/* Chi riceve il codice. Il viaggio diventa suo nel telefono; le cose arrivate dal codice (osp) le cambia solo chi le ha messe. */
function controllaPacchetto(c) {
  const v = c?.viaggio, g = x => typeof x === 'string' && dataOk(x) ? x : '', num = (x, m) => Number.isFinite(x) && Math.abs(x) <= m ? x : null;
  if (!v?.destinazione || !g(v.inizio) || !g(v.fine) || v.fine < v.inizio || diff(v.inizio, v.fine) > 119) throw new Error('pacchetto');
  return { da: taglia(c.da, 40), viaggio: { nome: taglia(v.nome || v.destinazione, 80), destinazione: taglia(v.destinazione, 80), paese: taglia(v.paese, 60), inizio: v.inizio, fine: v.fine, lat: num(v.lat, 90), lng: num(v.lng, 180), fuso: taglia(v.fuso, 50), foto: Object.hasOwn(FOTO, v.foto) ? v.foto : copertina(taglia(v.destinazione), v.paese), tipo: Object.hasOwn(TIPI_VIAGGIO, v.tipo) ? v.tipo : '' },
    tappe: (Array.isArray(c.tappe) ? c.tappe : []).slice(0, 400).filter(x => x?.titolo && /^[a-z0-9]{1,40}$/i.test(x.id)).map(x => { const pr = x.p && Object.hasOwn(TIPI_PREN, x.tipo) ? TIPI_PREN[x.tipo] : null; return { id: x.id, titolo: taglia(x.titolo), tipo: !x.p && Object.hasOwn(TIPI_TAPPA, x.tipo) ? x.tipo : VIAGGIANO.includes(x.tipo) ? 'spostamento' : 'altro', ...(pr ? { ico: pr[1], tinta: pr[2] } : {}), data: g(x.data), ora: oraOk(x.ora), indirizzo: taglia(x.indirizzo), lat: num(x.lat, 90), lng: num(x.lng, 180), ...controllaAllegati(x) }; }) };
}
function applicaPacchetto(codice, r, t) {
  const { da, viaggio, tappe } = controllaPacchetto(r.contenuto), ospite = { codice, agg: r.aggiornato, da }, spostato = t && (t.inizio !== viaggio.inizio || t.destinazione !== viaggio.destinazione || t.fine !== viaggio.fine);
  const n = salva('viaggi', { archiviato: false, note: '', budget: 0, valuta: profilo().valuta, persone: [{ id: 'me', nome: 'Io' }], fotoId: null, meteo: null, ...t, ...viaggio, ...(t?.fotoId ? { foto: t.foto } : {}), ...(spostato ? { meteo: null } : {}), ospite });
  const nuove = new Map(tappe.map(x => [n.id + x.id, { stato: 'decisa', durata: 0, note: '', ...x, ...(x.file ? { file: x.file.map(f => ({ ...f, id: n.id + f.id, da: f.id })) } : {}), id: n.id + x.id, v: n.id, osp: true, senzaPosto: x.lat == null }]));
  for (const x of di('tappe', n)) if (x.osp && !nuove.has(x.id)) togli('tappe', x.id);
  for (const [id, x] of nuove) if (JSON.stringify(trova('tappe', id)) !== JSON.stringify(x)) salva('tappe', x);
  scaricaAllegati(n); return n;
}
async function aggiornaOspite(t, chiesto) {
  const o = t?.ospite; if (!o || (o.finito && !chiesto) || (!chiesto && presto('osp' + t.id, 1))) return;
  try {
    const r = await rpc('leggi_condivisione', { p_codice: o.codice }), ora = trova('viaggi', t.id); if (!ora?.ospite) return;
    if (!r) { cambia('viaggi', t.id, { ospite: { ...ora.ospite, finito: true } }); if (chiesto) avviso('Il codice non è più attivo', null, 'info'); return; }
    if (r.aggiornato !== ora.ospite.agg || ora.ospite.finito) { applicaPacchetto(o.codice, r, ora); avviso('Il programma è stato aggiornato'); } else { if (chiesto) avviso('Hai già l’ultima versione'); scaricaAllegati(ora); }
  } catch { if (chiesto) avviso('Non riesco a controllare. Guarda se hai internet.', null, 'attento'); }
}
// Restituisce '' se è andata bene, altrimenti cosa dire.
async function entraConCodice(s) {
  const c = leggiCodice(s); if (!c) return 'Il codice ha 8 tra lettere e numeri, per esempio ABCD-2345.';
  const mio = condivisi().find(e => e.codice === c); if (mio && trova('viaggi', mio.v)) { vai(mio.v, 'programma'); avviso('Questo viaggio è tuo'); return ''; }
  const gia = S.viaggi.find(x => x.ospite?.codice === c); let r; try { r = await rpc('leggi_condivisione', { p_codice: c }); } catch { return 'Non riesco a cercarlo. Guarda se hai internet e riprova.'; }
  if (!r) return 'Questo codice non esiste o non è più attivo. Controlla come è scritto.';
  let n; try { n = applicaPacchetto(c, r, gia); } catch { return 'Non riesco ad aprire questo viaggio. Chiedi un codice nuovo.'; }
  proteggi(); aggiornaMeteo(n); vai(n.id, 'programma'); avviso(gia ? 'Programma aggiornato' : 'Fatto: il viaggio è tra i tuoi'); return '';
}
FOGLI.codice = ({ codice = '', errore = '' } = {}) => modulo({ titolo: 'Hai ricevuto un codice?', bottone: 'Apri il viaggio', v: { codice }, campi: [{ k: 'codice', l: 'Scrivilo o incollalo qui', req: 1, ph: 'ABCD-2345', manca: 'Scrivi il codice.' }, { t: 'html', html: h`<p class="nota">Vedi il programma e lo ricevi aggiornato. Valigia, biglietti e spese che aggiungi tu restano solo tuoi.</p>` }],
  pronto: f => { const i = f.codice; i.autocapitalize = 'characters'; i.spellcheck = false; if (errore) $('#c-codice-err').textContent = errore; setTimeout(() => i.focus(), 350); },
  async salva(o, fd, err) { const e = await entraConCodice(o.codice); if (e) { err('codice', e); return false; } } });
// Apertura dal link ricevuto.
async function codiceDalLink() {
  const m = location.hash.match(/^#codice-(.+)/); if (!m || modo !== 'pronto') return; history.replaceState(null, '', '#home'); locale.nelBrowser = true; ridisegna();
  avviso('Apro il viaggio…', null, 'ricarica'); const e = await entraConCodice('codice-' + m[1]); if (e) apri('codice', { codice: m[1].slice(0, 20), errore: e });
}
// Ogni volta che si apre o si torna nell'app.
function controllaCondivisi() { if (modo !== 'pronto') return; daSincronizzare(500); const t = trova('viaggi', rotta().v); if (t?.ospite) aggiornaOspite(t); }

/* Pezzi da mostrare nel Programma */
const rigaCondiviso = t => t.ospite ? h`<div class="cond-r">${ico('persone')}<p><b>${t.ospite.da ? `Il programma è di ${t.ospite.da}` : 'Programma ricevuto con un codice'}</b><small>${t.ospite.finito ? 'Non si aggiorna più: resta com’è adesso.' : 'Si aggiorna da solo. Puoi aggiungere cose tue.'}</small></p><button class="tondo mini" data-a="ospAgg" data-id="${t.id}" aria-label="Controlla se è cambiato">${ico('ricarica')}</button></div>`
  : condDi(t) ? h`<button class="cond-r" data-a="apri" data-f="condividi" data-id="${t.id}">${ico('persone')}<p><b>Lo stai condividendo</b><small>Codice ${codiceBello(condDi(t).codice)}${statoAllegati(t, condDi(t)).manca ? `. Allegati mandati: ${statoAllegati(t, condDi(t)).su} di ${statoAllegati(t, condDi(t)).tot}` : ''}</small></p>${ico('dx')}</button>` : '';
