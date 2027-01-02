// Moduli e schede che si aprono dal basso. Regola: si chiede solo quello che serve davvero, il resto sta in «Altri dettagli».
const optPersone = t => Object.fromEntries(t.persone.map(p => [p.id, nomeDi(t, p.id)]));
const optValute = Object.fromEntries(VALUTE.map(v => [v, v]));
const pulisci = (o, ...k) => { const c = { ...o }; for (const x of k) delete c[x]; return c; };
// Se cambia il testo, la posizione va cercata di nuovo.
// p: quello che dice la ricerca guidata. Se il posto non è stato scelto e non è ancora stato cercato, lo si cerca adesso.
const conPosizione = (r, n, { scelta, visto }, bene) => {
  if (scelta) { cambia(r, n.id, { lat: scelta.lat, lng: scelta.lng, indirizzo: scelta.indirizzo || '', senzaPosto: false }); return avviso(bene + ' È anche sulla mappa.'); }
  cambia(r, n.id, { lat: null, lng: null, senzaPosto: visto }); if (visto) return avviso(bene + ' Non è sulla mappa: per metterlo, aprilo e scrivi la via.', null, 'info');
  avviso(bene); trovaPosizione(r, n.id).then(() => { const x = trova(r, n.id); if (!x || aperto) return; if (haCoord(x)) avviso(`«${taglia(x.titolo, 40)}» è sulla mappa`); else if (x.senzaPosto) avviso(`Non trovo «${taglia(x.titolo, 40)}» sulla mappa: aprilo e scrivi la via.`, null, 'info'); });
};

/* Viaggio */
function leggiPersone(testo, t) {
  const vecchi = t?.persone.filter(p => p.id !== 'me') || [], nomi = [...new Set(testo.split(/[,;\n]|\s+e\s+/).map(s => s.trim()).filter(Boolean))];
  const persone = [{ id: 'me', nome: 'Io' }, ...nomi.map(n => vecchi.find(p => norm(p.nome) === norm(n)) || { id: nuovoId(), nome: n })];
  const usati = vecchi.filter(p => !persone.some(q => q.id === p.id) && (S.spese.some(x => x.v === t.id && (x.da === p.id || x.tra?.includes(p.id))) || S.prenotazioni.some(x => x.v === t.id && x.pagatoDa === p.id)));
  return usati.length ? { err: `${usati.map(p => p.nome).join(' e ')}: ci sono spese con questo nome. Cambia prima quelle.` } : { persone };
}
const altriNomi = t => t.persone.filter(p => p.id !== 'me').map(p => p.nome).join(', ');
FOGLI.viaggio = ({ id, base }) => {
  const t = id ? trova('viaggi', id) : null; let scelta = t ? { nome: t.destinazione, paese: t.paese, lat: t.lat, lng: t.lng, fuso: t.fuso } : null, giro = 0, attesa;
  modulo({
    titolo: t ? 'Modifica viaggio' : 'Nuovo viaggio', bottone: t ? 'Salva' : 'Crea viaggio', v: t ? { ...t, altri: altriNomi(t) } : { ...base },
    campi: [{ k: 'destinazione', l: 'Dove vai?', t: 'citta', req: 1, ph: 'Scrivi una città', manca: 'Scrivi dove vai.' }, { k: 'inizio', l: 'Quando parti?', t: 'date', req: 1, meta: 1, manca: 'Scegli il giorno.' }, { k: 'fine', l: 'Quando torni?', t: 'date', req: 1, meta: 1, manca: 'Scegli il giorno.' }, { t: 'html', html: h`<p id="durata" class="nota" aria-live="polite"></p>` }],
    altri: t ? [{ k: 'nome', l: 'Nome del viaggio' }, { k: 'altri', l: 'Chi viene con te?', ph: 'Giulia, Luca', aiuto: 'Separa i nomi con una virgola.' }, { k: 'valuta', l: 'In che moneta fai i conti?', t: 'scelta', o: optValute }, { k: 'foto', l: 'Foto', t: 'foto' }, { k: 'mia', l: 'Oppure una foto tua', t: 'file', solo: 'image/*', ph: 'Scegli una foto' }] : [],
    pronto(f) {
      const i = f.destinazione, box = $('#citta'), nota = () => { const a = f.inizio.value, b = f.fine.value; f.fine.min = a; $('#durata').textContent = a && b && b >= a ? 'In tutto ' + plurale(diff(a, b) + 1, 'giorno', 'giorni') : ''; };
      f.addEventListener('input', nota); nota();
      i.addEventListener('input', () => {
        scelta = null; clearTimeout(attesa); const q = i.value.trim(), mio = ++giro; if (q.length < 2) { box.innerHTML = ''; return; }
        attesa = setTimeout(async () => { let l = []; try { l = await cercaCitta(q); } catch {} if (mio !== giro || !box.isConnected) return; box.l = l; box.innerHTML = h`${l.slice(0, 4).map((x, k) => h`<button type="button" data-k="${k}">${ico('pin')}<span><b>${x.nome}</b><small>${[x.regione !== x.nome && x.regione, x.paese].filter(Boolean).join(', ')}</small></span></button>`)}`; }, 280);
      });
      box.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; giro++; clearTimeout(attesa); scelta = box.l[+b.dataset.k]; i.value = scelta.nome; box.innerHTML = h`<p>${ico('okc')}${[scelta.nome, scelta.paese].filter(Boolean).join(', ')}</p>`; };
      if (!t && !base) setTimeout(() => i.focus(), 350);
    },
    async salva(o, fd, err) {
      giro++; clearTimeout(attesa);
      if (o.fine < o.inizio) { err('fine', 'Il ritorno è prima della partenza.'); return false; }
      if (diff(o.inizio, o.fine) > 119) { err('fine', 'Al massimo 120 giorni.'); return false; }
      const p = t ? leggiPersone(o.altri, t) : { persone: [{ id: 'me', nome: 'Io' }] }; if (p.err) { err('altri', p.err); return false; }
      // Se non ha toccato un suggerimento, si prende la città più probabile con quel nome.
      if (!scelta) { try { const l = await cercaCitta(o.destinazione); scelta = (base?.paese && l.find(x => x.paese === base.paese)) || l.find(x => norm(x.nome) === norm(o.destinazione)) || l[0]; } catch {} if (scelta) scelta = { ...scelta, nome: o.destinazione }; }
      const pz = scelta || { nome: o.destinazione, paese: base?.paese }, dest = pz.nome, cambiato = !t || t.destinazione !== dest || t.paese !== (pz.paese || ''), date = !t || t.inizio !== o.inizio || t.fine !== o.fine;
      let fotoId = t && t.foto === o.foto ? t.fotoId : null; const mia = $('#c-mia')?.files[0]; if (mia) { const r = await carica(mia); if (!r) return false; fotoId = r.id; }
      const d = t ? diff(t.inizio, o.inizio) : 0, n = salva('viaggi', { archiviato: false, note: base?.note || '', budget: 0, tipo: base?.tipo || '', valuta: profilo().valuta, ...t, destinazione: dest, paese: pz.paese || '', inizio: o.inizio, fine: o.fine, nome: t ? (o.nome && !(cambiato && o.nome === t.destinazione) ? o.nome : dest) : dest, persone: p.persone, ...(t ? { valuta: o.valuta, foto: o.foto } : { foto: copertina(dest, pz.paese) }), fotoId, ...(cambiato ? { lat: pz.lat ?? null, lng: pz.lng ?? null, fuso: pz.fuso || '' } : {}), ...(cambiato || date ? { meteo: null } : {}) });
      proteggi(); aggiornaMeteo(n); aggiornaCambi();
      if (!t) { if (base?.chat && trova('chat', base.chat)) { segnaViaggio(base, n); vaiChat(n.id, base.chat); } else vai(n.id); return; }
      if (t.valuta !== n.valuta) { for (const r of ['spese', 'prenotazioni']) for (const x of di(r, n)) cambia(r, x.id, { tasso: cambio(x.valuta || t.valuta, n.valuta, tassi()) }); if (n.budget) cambia('viaggi', n.id, { budget: Math.round(n.budget * cambio(t.valuta, n.valuta, tassi())) }); }
      let k = 0; if (d) for (const x of di('tappe', t)) if (x.data) { cambia('tappe', x.id, { data: piuGiorni(x.data, d) }); k++; }
      avviso(k ? 'Ho spostato anche il programma. Controlla i biglietti.' : 'Fatto');
    }
  });
};
// Il viaggio nato da una conversazione se la porta dietro.
const segnaViaggio = (base, n) => { cambia('chat', base.chat, { v: n.id }); avviso('Viaggio creato. Possiamo continuare da qui'); };
FOGLI.menu = ({ id }) => {
  const t = trova('viaggi', id);
  mostra(t.nome, h`<div class="menu">${t.ospite ? '' : h`<button data-a="apri" data-f="condividi" data-id="${id}">${ico('condividi')}Condividi il programma</button><button data-a="apri" data-f="viaggio" data-id="${id}">${ico('matita')}Cambia date, nome o foto</button>`}<button data-a="apri" data-f="persone" data-v="${id}">${ico('persone')}Chi viene con te</button><button data-a="ics" data-v="${id}" data-tutto="1">${ico('cal')}Metti il programma nel calendario</button><button data-a="apri" data-f="duplica" data-id="${id}">${ico('copia')}Fai una copia del viaggio</button><button data-a="ricordo" data-id="${id}">${ico('doc')}Crea il PDF del viaggio</button><button data-a="archivia" data-id="${id}">${ico('archivio')}${t.archiviato ? 'Togli dagli archiviati' : 'Archivia'}</button><button class="rosso" data-a="eliminaViaggio" data-id="${id}">${ico('cestino')}Elimina viaggio</button></div>`, null, periodo(t.inizio, t.fine));
};
FOGLI.duplica = ({ id }) => {
  const t = trova('viaggi', id);
  modulo({ titolo: 'Copia del viaggio', sotto: 'Copio programma e valigia. Biglietti e spese no.', bottone: 'Crea la copia', v: {}, campi: [{ k: 'inizio', l: 'Quando parti?', t: 'date', req: 1, manca: 'Scegli il giorno.', aiuto: `Dura ${plurale(diff(t.inizio, t.fine) + 1, 'giorno', 'giorni')}, come l’altro.` }],
    salva(o) {
      const d = diff(t.inizio, o.inizio), n = salva('viaggi', { ...t, id: nuovoId(), nome: t.nome + ' (copia)', inizio: o.inizio, fine: piuGiorni(t.fine, d), archiviato: false, meteo: null, nascosti: {}, saltati: {}, ospite: null, ricordo: null, ricordoNo: null });
      for (const x of di('tappe', t)) salva('tappe', { ...x, osp: false, file: [], link: '', id: nuovoId(), v: n.id, data: x.data ? piuGiorni(x.data, d) : '' });
      for (const x of di('valigia', t)) salva('valigia', { ...x, id: nuovoId(), v: n.id, fatto: false, scadenza: x.scadenza ? piuGiorni(x.scadenza, d) : '' });
      vai(n.id); avviso('Copia creata');
    } });
};
FOGLI.persone = ({ v }) => { const t = trova('viaggi', v); modulo({ titolo: 'Chi viene con te?', sotto: 'Serve per dividere le spese.', v: { altri: altriNomi(t) }, campi: [{ k: 'altri', l: 'Nomi', ph: 'Giulia, Luca', aiuto: 'Tu ci sei già. Separa i nomi con una virgola.' }], salva(o, fd, err) { const p = leggiPersone(o.altri, t); if (p.err) { err('altri', p.err); return false; } cambia('viaggi', v, p); avviso(p.persone.length > 1 ? `Siete in ${p.persone.length}` : 'Viaggi da solo o da sola'); } }); };
FOGLI.budget = ({ v }) => { const t = trova('viaggi', v); modulo({ titolo: 'Quanto vuoi spendere al massimo?', v: { budget: t.budget || '' }, campi: [{ k: 'budget', l: `Per tutto il viaggio, in ${t.valuta}`, t: 'num', ph: '800', aiuto: t.persone.length > 1 ? 'In tutto, contando tutte le persone.' : '' }], salva(o) { cambia('viaggi', v, { budget: +o.budget || 0 }); avviso(o.budget ? 'Ti dico io quanto resta' : 'Massimo tolto'); } }); };
FOGLI.note = ({ id }) => { const t = trova('viaggi', id); modulo({ titolo: 'Note', sotto: t.nome, v: t, campi: [{ k: 'note', l: 'Cose da ricordare', t: 'testo', righe: 9, ph: 'Codice del portone 1234\nMetro linea 3 dall’aeroporto' }], salva(o) { cambia('viaggi', id, o); avviso('Salvato'); } }); };

/* Programma */
const optGiorni = t => ({ ...Object.fromEntries(giorniViaggio(t).map(d => [d, giornoLungo(d)])), '': 'Non lo so ancora' });
FOGLI.tappa = ({ id, v, data: g }) => {
  const x = id ? trova('tappe', id) : null, t = trova('viaggi', x?.v || v); let posto;
  modulo({
    titolo: x ? 'Modifica' : 'Cosa vuoi fare?', v: x || { data: g ?? giornoScelto(t) }, aperti: !!x?.note,
    campi: [{ k: 'titolo', l: x ? 'Cosa' : 'Scrivi il nome: la via la cerco io', t: 'posto', req: 1, ph: 'Es. Tour Eiffel', manca: 'Scrivi cosa vuoi fare.' }, { k: 'data', l: 'Che giorno?', t: 'scelta', o: optGiorni(t) }, { k: 'ora', l: 'A che ora?', t: 'time', facolt: 1 }],
    pronto: f => { posto = guidaPosto(f, t, x, ''); },
    altri: [{ k: 'note', l: 'Note', t: 'testo', righe: 2 }],
    via: x && (() => elimina('tappe', id, x.titolo)),
    salva(o, fd) {
      const p = posto(), n = salva('tappe', { stato: 'decisa', durata: 0, lat: null, lng: null, ...x, ...o, indirizzo: String(fd.get('indirizzo') || '').trim(), v: t.id, tipo: x && x.titolo === o.titolo ? x.tipo : indovina(PAROLE_TAPPA, o.titolo, 'altro') });
      if (o.data) locale.giorno[t.id] = o.data; conPosizione('tappe', n, p, x ? 'Fatto.' : o.data ? `Aggiunto a ${giornoLungo(o.data).toLowerCase()}.` : 'Aggiunto. Il giorno lo scegli quando vuoi.');
      if (rotta().sez !== 'programma') vai(t.id, 'programma');
    }
  });
};
FOGLI.sposta = ({ id }) => {
  const x = trova('tappe', id), t = trova('viaggi', x.v), ag = agenda(t, S.tappe, S.prenotazioni);
  mostra('Che giorno?', h`<div class="menu">${giorniViaggio(t).map(d => { const n = ag.filter(a => a.data === d && a.id !== id).length; return h`<button data-a="spostaA" data-id="${id}" data-g="${d}" ${d === x.data && new Html('aria-current="true"')}>${ico(d === x.data ? 'okc' : 'cal')}<span>${giornoLungo(d)}<small>${n ? plurale(n, 'cosa in programma', 'cose in programma') : 'libero'}</small></span></button>`; })}${x.data ? h`<button data-a="spostaA" data-id="${id}" data-g="">${ico('altro')}Non lo so ancora</button>` : ''}</div>`, null, x.titolo);
};
function spostaTappa(id, d) { const x = trova('tappe', id), p = { data: x.data }; cambia('tappe', id, { data: d }); if (d) locale.giorno[x.v] = d; avviso(d ? 'Spostato a ' + giornoLungo(d).toLowerCase() : 'Tolto dal giorno', () => cambia('tappe', id, p)); }
FOGLI.vediTappa = ({ id }) => {
  const x = trova('tappe', id);
  mostra(x.titolo, h`${x.osp && fileDi(x) ? h`<button class="btn verde grosso" data-a="mostraFile" data-r="tappe" data-id="${id}">${ico('ticket')}Mostra biglietto</button>` : ''}<dl class="dati"><div><dt>Quando</dt><dd>${x.data ? giornoLungo(x.data) + (x.ora ? ', ore ' + x.ora : '') : 'Da decidere'}</dd></div>${x.indirizzo && h`<div><dt>Dove</dt><dd>${x.indirizzo}</dd></div>`}</dl>${x.note && h`<p class="pre">${x.note}</p>`}<div class="menu">${haCoord(x) && x.data ? h`<button data-a="comeArrivo" data-id="${id}">${ico('percorso')}Come ci arrivo</button>` : h`<a href="${mappaUrl(x)}" target="_blank" rel="noopener">${ico('percorso')}Portami qui</a>`}${x.osp ? '' : h`<button data-a="apri" data-f="sposta" data-id="${id}">${ico('sposta')}Cambia giorno</button><button data-a="apri" data-f="tappa" data-id="${id}">${ico('matita')}Modifica</button><button data-a="apri" data-f="prenotazione" data-v="${x.v}" data-da="${id}">${ico('ticket')}Ho il biglietto</button><button class="rosso" data-a="viaTappa" data-id="${id}">${ico('cestino')}Elimina</button>`}</div>${x.osp && h`<p class="nota">Questa cosa arriva dal codice: la cambia solo chi ti ha mandato il viaggio.</p>`}`);
};

/* Biglietti e documenti */
FOGLI.scegliBiglietto = ({ v }) => mostra('Cosa vuoi salvare?', h`<div class="scelte">${Object.entries(TIPI_PREN).map(([k, [n, i, c]]) => h`<button data-a="apri" data-f="prenotazione" data-v="${v}" data-tipo="${k}">${bollo(i, c)}<b>${n}</b></button>`)}<button class="largo" data-a="apri" data-f="documento" data-v="${v}">${bollo('doc', 'cielo')}<b>Documento<small>Passaporto, assicurazione, patente</small></b></button></div>`);
const CAMPO_FILE = { k: 'file', l: 'Foto o PDF', t: 'file', aiuto: 'Resta solo nel tuo telefono.' };
const CAMPO_LINK = { k: 'link', l: 'Oppure un link', ph: 'https://…', aiuto: 'Per esempio un file su iCloud Drive: non occupa spazio, ma serve internet.' };
const linkOk = (o, err) => { if (!o.link) return true; if (!/^https?:\/\//i.test(o.link)) o.link = 'https://' + o.link; try { new URL(o.link); if (/\s/.test(o.link)) throw 0; return true; } catch { err('link', 'Questo link non sembra giusto.'); return false; } };
async function fileScelto(x) { const f = $('#c-file')?.files[0]; if (!f) return x?.file || []; const r = await carica(f); return r ? [...(x?.file || []), r] : null; }
FOGLI.prenotazione = ({ id, v, tipo, da }) => {
  const x = id ? trova('prenotazioni', id) : null, t = trova('viaggi', x?.v || v), tp = da ? trova('tappe', da) : null, k = x?.tipo || tipo || (tp?.tipo === 'ristorante' ? 'ristorante' : tp?.tipo === 'attrazione' ? 'museo' : 'attivita'), viag = VIAGGIANO.includes(k), hot = k === 'hotel', auto = k === 'auto', luogo = !viag && !auto, [a, b] = (x?.titolo || '').split(' → ');
  let posto; modulo({
    pronto: f => { if (luogo) posto = guidaPosto(f, t, x || tp, hot ? 'tourism' : k === 'ristorante' ? 'amenity' : ''); },
    titolo: x ? 'Modifica' : TIPI_PREN[k][0], v: x ? { ...x, da: a, a: b, titolo: x.titolo } : { data: hot || auto || viag ? t.inizio : tp?.data || giornoScelto(t), dataFine: hot || auto ? t.fine : '', ora: tp?.ora, titolo: tp?.titolo, indirizzo: tp?.indirizzo, pagato: true, pagatoDa: 'me', valuta: t.valuta }, aperti: !!x,
    campi: [...(viag ? [{ k: 'da', l: 'Da dove?', req: 1, meta: 1, ph: 'Milano', manca: 'Scrivi da dove parti.' }, { k: 'a', l: 'A dove?', req: 1, meta: 1, ph: t.destinazione, manca: 'Scrivi dove arrivi.' }] : [{ k: 'titolo', ...(luogo ? { t: 'posto' } : {}), l: hot ? 'Come si chiama? La via la cerco io' : k === 'ristorante' ? 'Quale ristorante?' : auto ? 'Con chi la noleggi?' : 'Che cos’è?', req: 1, ph: hot ? 'Es. Hotel Aurora' : k === 'museo' ? 'Es. Museo del Louvre' : '', manca: 'Scrivi il nome.' }]),
      ...(hot || auto ? [{ k: 'data', l: hot ? 'Quando arrivi?' : 'Quando la prendi?', t: 'date', req: 1, meta: 1, manca: 'Scegli il giorno.' }, { k: 'dataFine', l: hot ? 'Quando vai via?' : 'Quando la riporti?', t: 'date', req: 1, meta: 1, manca: 'Scegli il giorno.' }] : [{ k: 'data', l: 'Che giorno?', t: 'date', req: 1, meta: 1, manca: 'Scegli il giorno.' }, { k: 'ora', l: 'A che ora?', t: 'time', meta: 1 }]), { ...CAMPO_FILE, aiuto: 'Gli altri lo vedono solo se condividi il viaggio.' }],
    altri: [{ k: 'codice', l: 'Codice di prenotazione' }, { k: 'prezzo', l: 'Quanto costa?', t: 'num', meta: 1, ph: '120', aiuto: 'Entra da solo nelle spese.' }, { k: 'valuta', l: 'Moneta', t: 'scelta', o: optValute, meta: 1 }, { k: 'pagato', l: 'L’ho già pagato', t: 'si' }, ...(t.persone.length > 1 ? [{ k: 'pagatoDa', l: 'Chi ha pagato?', t: 'pillole', o: optPersone(t) }] : []), ...(hot ? [{ k: 'ora', l: 'Ora di arrivo', t: 'time', meta: 1 }, { k: 'oraFine', l: 'Ora di uscita', t: 'time', meta: 1 }] : []), ...(auto ? [{ k: 'indirizzo', l: 'Indirizzo' }] : []), { k: 'contatto', l: 'Telefono', t: 'tel' }, CAMPO_LINK, { k: 'note', l: 'Note', t: 'testo', righe: 2 }],
    via: x && (() => elimina('prenotazioni', id, x.titolo)),
    async salva(o, fd, err) {
      if (o.dataFine && o.dataFine < o.data) { err('dataFine', 'Questo giorno è prima dell’altro.'); return false; } if (!linkOk(o, err)) return false;
      const file = await fileScelto(x); if (!file) return false; if (luogo) o.indirizzo = String(fd.get('indirizzo') || '').trim(); const p = luogo && posto(), titolo = viag ? `${o.da} → ${o.a}` : o.titolo;
      const n = salva('prenotazioni', { tra: [], lat: null, lng: null, indirizzo: '', ...x, ...pulisci(o, 'da', 'a'), titolo, file, tipo: k, v: t.id, stato: 'confermata', prezzo: +o.prezzo || 0, pagatoDa: o.pagatoDa || x?.pagatoDa || 'me', dataPag: x?.dataPag || (oggi() < t.inizio ? oggi() : o.data < oggi() ? o.data : oggi()), tasso: x && x.valuta === o.valuta ? x.tasso : cambio(o.valuta, t.valuta, tassi()) });
      if (tp) togli('tappe', da); const bene = x ? 'Fatto.' : 'Salvato. Lo trovi anche nel programma.'; if (luogo) conPosizione('prenotazioni', n, p, bene); else avviso(bene); if (rotta().sez !== 'biglietti') vai(t.id, 'biglietti');
    }
  });
};
FOGLI.documento = ({ id, v }) => {
  const x = id ? trova('documenti', id) : null;
  modulo({ titolo: x ? 'Modifica documento' : 'Documento', sotto: 'Lo ritrovi in tutti i viaggi.', v: x || {}, aperti: !!(x?.link || x?.note), campi: [{ k: 'nome', l: 'Che documento è?', req: 1, ph: 'Es. Passaporto', manca: 'Scrivi che documento è.' }, { k: 'scadenza', l: 'Quando scade?', t: 'date', facolt: 1, aiuto: 'Ti avviso se scade troppo presto per partire.' }, CAMPO_FILE], altri: [CAMPO_LINK, { k: 'note', l: 'Note', t: 'testo', righe: 2 }],
    via: x && (() => elimina('documenti', id, x.nome)),
    async salva(o, fd, err) { if (!linkOk(o, err)) return false; const file = await fileScelto(x); if (!file) return false; salva('documenti', { v: '', ...x, ...o, file }); avviso('Documento salvato'); if (v && rotta().sez !== 'biglietti') vai(v, 'biglietti'); } });
};
FOGLI.dettaglio = ({ r = 'prenotazioni', id }) => {
  const x = trova(r, id), doc = r === 'documenti', t = trova('viaggi', x.v), hot = x.dataFine;
  mostra(x.titolo || x.nome, h`${fileDi(x) ? h`<button class="btn verde grosso" data-a="mostraFile" data-r="${r}" data-id="${id}">${ico('ticket')}${doc ? 'Mostra documento' : 'Mostra biglietto'}</button>` : ''}${x.codice && h`<div class="cod-grande"><small>Codice</small><b>${x.codice}</b><button class="btn chiaro mini" data-a="copia" data-t="${x.codice}">${ico('copia')}Copia</button></div>`}
  <dl class="dati">${doc ? (x.scadenza ? h`<div><dt>Scade il</dt><dd>${fmt(x.scadenza, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>` : '') : h`<div><dt>Quando</dt><dd>${hot ? `${periodo(x.data, x.dataFine)}${x.tipo === 'hotel' ? ', ' + plurale(diff(x.data, x.dataFine), 'notte', 'notti') : ''}` : giornoLungo(x.data) + (x.ora ? ', ore ' + x.ora : '')}</dd></div>${hot && x.ora ? h`<div><dt>Arrivo</dt><dd>dalle ${x.ora}</dd></div>` : ''}${hot && x.oraFine ? h`<div><dt>Uscita</dt><dd>entro le ${x.oraFine}</dd></div>` : ''}${x.prezzo ? h`<div><dt>Prezzo</dt><dd>${soldi(x.prezzo, x.valuta)}<small>${x.pagato ? (t.persone.length > 1 ? 'ha pagato ' + nomeDi(t, x.pagatoDa) : 'pagato') : 'da pagare'}</small></dd></div>` : ''}`}</dl>${x.note && h`<p class="pre">${x.note}</p>`}
  <div class="menu">${!doc && !VIAGGIANO.includes(x.tipo) ? h`<a href="${mappaUrl(x)}" target="_blank" rel="noopener">${ico('percorso')}Portami qui${x.indirizzo && h`<small>${x.indirizzo}</small>`}</a>` : ''}${x.contatto && h`<a href="${telefono(x.contatto)}">${ico('tel')}Chiama ${x.contatto}</a>`}<button data-a="allega" data-r="${r}" data-id="${id}">${ico('foto')}Aggiungi foto o PDF</button><button data-a="apri" data-f="${doc ? 'documento' : 'prenotazione'}" data-id="${id}">${ico('matita')}Modifica</button><button class="rosso" data-a="viaBiglietto" data-r="${r}" data-id="${id}">${ico('cestino')}Elimina</button></div>`, null, doc ? 'Documento' : TIPI_PREN[x.tipo]?.[0]);
};

/* Spese */
FOGLI.spesa = ({ id, v }) => {
  const x = id ? trova('spese', id) : null, t = trova('viaggi', x?.v || v), loc = PAESI[t.paese]?.[0], due = loc && loc !== t.valuta && VALUTE.includes(loc) ? { [loc]: loc, [t.valuta]: t.valuta } : null, tutti = t.persone.map(p => p.id), gr = t.persone.length > 1;
  modulo({
    titolo: x ? 'Modifica spesa' : 'Quanto hai speso?', v: x ? { ...x, tra: x.tra?.length ? x.tra : tutti, dapagare: !x.pagato } : { cat: 'cibo', valuta: due && statoViaggio(t) === 'corso' ? loc : t.valuta, data: oggi(), da: 'me', tra: tutti }, aperti: !!x && (!x.pagato || (x.tra?.length || tutti.length) !== tutti.length),
    campi: [{ k: 'importo', l: x ? 'Quanto' : 'Scrivi il numero', t: 'num', req: 1, ph: '0,00', manca: 'Scrivi quanto hai speso.' }, ...(due ? [{ k: 'valuta', l: 'In che moneta?', t: 'pillole', o: x && !due[x.valuta] ? { ...due, [x.valuta]: x.valuta } : due }] : []), { t: 'html', html: h`<p id="ante" class="nota" aria-live="polite"></p>` }, { k: 'cat', l: 'Per cosa?', t: 'pillole', o: CAT_SPESA }, ...(gr ? [{ k: 'da', l: 'Chi ha pagato?', t: 'pillole', o: optPersone(t) }] : [])],
    altri: [{ k: 'desc', l: 'Cosa hai comprato?', ph: 'Es. Pranzo al mercato' }, { k: 'data', l: 'Che giorno?', t: 'date', req: 1, manca: 'Scegli il giorno.' }, ...(due ? [] : [{ k: 'valuta', l: 'Moneta', t: 'scelta', o: optValute }]), ...(gr ? [{ k: 'tra', l: 'Per chi era?', t: 'piu', o: optPersone(t) }] : []), { k: 'dapagare', l: 'Non l’ho ancora pagata', t: 'si' }],
    pronto: f => { const a = () => { const n = numero(f.importo.value), va = new FormData(f).get('valuta'); $('#ante').textContent = va !== t.valuta && n > 0 ? `Sono circa ${soldi(n * (x?.valuta === va ? x.tasso : cambio(va, t.valuta, tassi())), t.valuta)}` : ''; }; f.addEventListener('input', a); a(); f.importo.classList.add('gigante'); if (!x) setTimeout(() => f.importo.focus(), 350); },
    via: x && (() => elimina('spese', id, x.desc)),
    salva(o, fd, err) {
      if (!(o.importo > 0)) { err('importo', 'Scrivi un numero più grande di zero.'); return false; }
      const prima = conti(t, speseDi(t, S.spese, S.prenotazioni)).residuo;
      salva('spese', { da: 'me', ...x, ...pulisci(o, 'dapagare'), desc: o.desc || CAT_SPESA[o.cat][0], pagato: !o.dapagare, v: t.id, tasso: x && x.valuta === o.valuta ? x.tasso : cambio(o.valuta, t.valuta, tassi()), tra: !gr || !o.tra.length || o.tra.length === tutti.length ? [] : o.tra });
      const dopo = conti(t, speseDi(t, S.spese, S.prenotazioni)).residuo, su = t.budget && prima >= 0 && dopo < 0; avviso(su ? `Attenzione: ora spendi ${soldi(-dopo, t.valuta)} più del previsto` : 'Spesa salvata', null, su ? 'attento' : 'okc');
      if (!x && rotta().v && !['spese', ''].includes(rotta().sez)) vai(t.id, 'spese');
    }
  });
};
FOGLI.saldo = ({ id }) => { const x = trova('spese', id), t = trova('viaggi', x.v); conferma('Soldi restituiti', `${nomeDi(t, x.da)} ha dato ${soldi(x.importo, x.valuta)} a ${nomeDi(t, x.tra[0])}. Se è un errore puoi toglierlo.`, 'Togli', () => elimina('spese', id, 'Soldi restituiti')); };

/* Valigia */
FOGLI.voce = ({ id }) => {
  const x = trova('valigia', id), val = x.lista === 'valigia';
  modulo({ titolo: 'Modifica', v: x, campi: [{ k: 'nome', l: 'Cosa', req: 1, manca: 'Scrivi un nome.' }, val ? { k: 'qta', l: 'Quanti?', t: 'num' } : { k: 'scadenza', l: 'Entro quando?', t: 'date', facolt: 1, aiuto: 'Lo trovi tra le cose da ricordare.' }], via: () => elimina('valigia', id, x.nome), salva(o) { salva('valigia', { ...x, ...o, cat: x.nome === o.nome ? x.cat : indovina(PAROLE_VALIGIA, o.nome, x.cat || 'accessori'), qta: Math.max(1, Math.round(+o.qta || x.qta || 1)) }); } });
};
FOGLI.creaLista = ({ v }) => mostra('Che viaggio è?', h`<div class="scelte">${[['citta', 'Città', 'citta', 'cielo'], ['mare', 'Mare', 'onda', 'cielo'], ['montagna', 'Montagna', 'monte', 'salvia'], ['natura', 'Natura', 'albero', 'salvia'], ['lavoro', 'Lavoro', 'lavoro', 'grigio'], ['tour', 'Un po’ di tutto', 'bussola', 'sabbia']].map(([k, n, i, c]) => h`<button data-a="creaLista" data-v="${v}" data-k="${k}">${bollo(i, c)}<b>${n}</b></button>`)}</div>`, null, 'Così scelgo le cose giuste.');
FOGLI.scegliVoci = ({ v, voci }) => {
  const t = trova('viaggi', v), gia = di('valigia', t).map(x => norm(x.nome)), l = voci.filter(x => !gia.includes(norm(x.nome)));
  mostra(l.length ? 'Forse ti mancano' : 'Hai già tutto', l.length ? h`<form id="mod" class="scegli">${l.map((x, i) => h`<label class="spunta"><input type="checkbox" name="i" value="${i}" checked><span class="q">${ico('ok')}</span><span class="n">${x.nome}${x.qta > 1 ? h` <i>×${x.qta}</i>` : ''}${x.perche && h`<small>${x.perche}</small>`}</span></label>`)}</form>` : h`<p class="lead">La tua lista è completa.</p>`, l.length ? h`<button class="btn verde" form="mod">${ico('piu')}Aggiungi</button>` : null, l.length ? 'Togli la spunta a quello che non ti serve.' : '');
  if (l.length) $('#mod').onsubmit = e => { e.preventDefault(); const s = new FormData(e.target).getAll('i').map(i => l[i]); chiudi(); if (s.length) aggiungiVoci(t, s); };
};
function aggiungiVoci(t, voci) {
  const max = Math.max(0, ...di('valigia', t).map(x => x.ord || 0));
  const nuovi = voci.map((x, i) => salva('valigia', { v: t.id, lista: LISTE[x.lista] ? x.lista : 'valigia', cat: CAT_VALIGIA[x.cat] ? x.cat : indovina(PAROLE_VALIGIA, x.nome, 'accessori'), nome: String(x.nome).slice(0, 120), qta: Math.max(1, Math.round(+x.qta || 1)), fatto: false, scadenza: x.scadenza || '', ord: max + i + 1 }));
  avviso(plurale(nuovi.length, 'cosa aggiunta', 'cose aggiunte'), () => nuovi.forEach(x => togli('valigia', x.id))); return nuovi;
}

/* Il resto */
FOGLI.profilo = () => modulo({ titolo: 'Preferenze', v: profilo(), campi: [{ k: 'valuta', l: 'La tua moneta', t: 'scelta', o: optValute }, { k: 'preferenze', l: 'Come ti piace viaggiare?', t: 'testo', righe: 3, ph: 'Es. dormo fino a tardi, mi piace camminare, sono vegetariano', aiuto: 'L’assistente ne tiene conto.' }], salva(o) { salvaProfilo(o); avviso('Fatto'); } });
FOGLI.chiave = () => {
  const c = chiaveAI();
  modulo({
    titolo: 'Attiva l’assistente', sotto: 'È gratis e non serve la carta.', v: {}, bottone: 'Attiva gratis', via: c ? () => conferma('Spegnere l’assistente?', 'Viaggi e conversazioni restano.', 'Spegni', () => { togli('impostazioni', 'ai'); avviso('Assistente spento'); }) : null,
    campi: [{ t: 'html', html: h`<ol class="passi"><li><i>1</i><span>Tocca «Attiva gratis»: si apre OpenRouter.</span></li><li><i>2</i><span>Entra, per esempio con Google, e autorizza Voyage.</span></li><li><i>3</i><span>Torni qui da solo e puoi scrivere.</span></li></ol><p class="nota">Hai fino a 50 richieste al giorno, e una domanda può usarne più di una. Le domande e i dati del viaggio vanno a OpenRouter e al modello che risponde, che potrebbe usarli per migliorarsi. Codici, note, foto e PDF no. Non scrivere cose private in chat.</p>` }],
    altri: [{ k: 'chiave', l: 'Ho già una chiave', t: 'password', ph: 'sk-…', aiuto: 'Di OpenRouter, oppure di Claude o ChatGPT, che si pagano a parte. Resta in questo telefono.' }],
    pronto: () => $('#c-chiave').addEventListener('input', e => { $('#foglio footer .verde').textContent = e.target.value ? 'Usa questa chiave' : 'Attiva gratis'; }),
    async salva(o, fd, err) {
      if (!o.chiave) { try { await attivaGratis(); } catch (e) { console.error(e); avviso('Non riesco ad aprire OpenRouter. Riprova.', null, 'attento'); } return false; }
      const k = o.chiave.replace(/\s/g, ''); if (!/^sk-[\w-]{16,}$/.test(k) || /^sk-ant-(admin|oat)/.test(k)) { err('chiave', 'Non è la chiave giusta. Ricopiala tutta.'); return false; }
      const no = await provaChiave(k); if (no) { err('chiave', no === 'rete' ? 'Non riesco a controllarla: guarda se hai internet e riprova.' : 'Questa chiave non funziona. Creane una nuova.'); return false; }
      chiaveSalvata(k);
    }
  });
};
FOGLI.notifiche = () => { const l = notifiche(); mostra('Da ricordare', l.length ? h`<div class="nots">${l.map(x => rigaPromemoria(x, S.viaggi.length > 1))}</div>` : vuoto('campana', 'Tutto tranquillo', 'Qui trovi quello che devi fare nei prossimi giorni.')); };
