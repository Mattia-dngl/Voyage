// Navigazione, disegno della pagina ed eventi.
const rotta = () => { const s = (location.hash || '#home').slice(1); if (s.startsWith('v-')) { const [, id, sez = '', c = ''] = s.split('-'); return { v: id, sez: SEZIONI[sez] ? sez : '', c: sez === 'assistente' ? c : '' }; } const [p, c = ''] = s.split('-'); return { p: VISTE[p] ? p : 'home', c: p === 'assistente' ? c : '' }; };
const vai = (id, sez) => { location.hash = '#v-' + id + (sez ? '-' + sez : ''); };
const notifiche = () => { const o = oggi(); return S.viaggi.flatMap(t => promemoriaDi(t, S)).filter(x => !x.fatto && x.data <= piuGiorni(o, 3)).sort((a, b) => (a.data + a.ora).localeCompare(b.data + b.ora)).filter((x, i, l) => l.findIndex(y => y.id === x.id) === i); };
const NAV = [['home', 'Viaggi', 'home'], ['assistente', 'Assistente', 'stelle'], ['impostazioni', 'Impostazioni', 'impost']];

let inCoda = false, ultima = '';
function ridisegna() { if (inCoda) return; inCoda = true; setTimeout(() => { inCoda = false; disegna(); }); }
function disegna() {
  const r = rotta(), t = r.v && trova('viaggi', r.v), chiave = (r.v ? 'v-' + r.v + '-' + r.sez : r.p) + (r.c || ''), nuova = chiave !== ultima || (modo !== 'carico' && ultima === ''), m = $('#main');
  const att = document.activeElement, tieni = m.contains(att) && att.id ? { id: att.id, a: att.selectionStart, b: att.selectionEnd } : null, scritti = nuova ? [] : [...m.querySelectorAll('input[id]:not([type=checkbox]),textarea[id]')].map(e => [e.id, e.value]);
  const scorr = nuova ? [] : [...m.querySelectorAll('.giorni,.chips,.m-giorni')].map(e => e.scrollLeft);
  const voce = (href, n, i, qui) => h`<a href="${href}" ${qui && new Html('aria-current="page"')}>${ico(i)}<span>${n}</span></a>`;
  const generali = NAV.map(([k, n, i]) => voce('#' + k, n, i, r.p === k)), sue = t ? Object.entries(SEZIONI).map(([k, [n, i]]) => [k, voce(`#v-${t.id}${k && '-' + k}`, n, i, r.sez === k)]) : [];
  $('#nav').innerHTML = h`${generali}${t ? h`<p>${t.nome}</p>${sue.map(x => x[1])}` : ''}`;
  $('#nav-giu').innerHTML = h`${t ? NEL_MENU.map(k => voce(`#v-${t.id}${k && '-' + k}`, ...SEZIONI[k], r.sez === k)) : generali}`;
  $('#indietro').innerHTML = r.c ? h`<a class="btn chiaro mini" href="${t ? `#v-${t.id}-assistente` : '#assistente'}">${ico('sx')}Conversazioni</a>` : t ? h`<a class="btn chiaro mini" href="${NEL_MENU.includes(r.sez) ? '#home' : '#v-' + t.id}">${ico('sx')}${NEL_MENU.includes(r.sez) ? 'Tutti i viaggi' : 'Torna al viaggio'}</a>` : '';
  const nn = modo === 'pronto' ? notifiche().length : 0, bn = $('.b-not'); bn.dataset.n = nn || ''; bn.hidden = !S.viaggi.length; bn.setAttribute('aria-label', nn ? `Da ricordare: ${nn}` : 'Da ricordare');
  let c;
  if (modo === 'carico') c = h`<div class="scheletro" aria-label="Carico i tuoi viaggi"><i></i><div><i></i><i></i></div></div>`;
  else if (modo === 'errore') c = vuoto('attento', 'Non riesco ad aprire i tuoi viaggi', 'Chiudi l’app e riaprila. Se stai navigando in privato, usa una finestra normale.', h`<button class="btn verde" data-a="ricarica">${ico('ricarica')}Riprova</button>`);
  else if (r.v) c = t ? vistaViaggio(t, r.sez) : vuoto('valigia', 'Questo viaggio non c’è più', 'Forse l’hai eliminato.', h`<a class="btn verde" href="#home">Torna ai viaggi</a>`);
  else c = VISTE[r.p]();
  document.body.dataset.pagina = t ? 'viaggio' : r.p; document.body.dataset.sez = t ? r.sez || 'riepilogo' : ''; document.title = t ? t.nome + ', Voyage' : 'Voyage, i miei viaggi';
  mappaBox?.remove(); m.innerHTML = h`${c}`;
  for (const [id, v] of scritti) { const e = document.getElementById(id); if (e && e.value !== v && !['chat-in', 'nuova-voce', 'conv-in'].includes(id)) e.value = v; else if (e && id === 'nuova-voce' && v) e.value = v; }
  const ch = $('#chat-in'); if (ch) altezza(ch);
  if (nuova) { m.classList.remove('entra'); void m.offsetWidth; m.classList.add('entra'); window.scrollTo(0, 0); ultima = modo === 'carico' ? '' : chiave; $('.giorni [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); if (rottaChat() && messaggi(rottaChat()).length) scendi(true); if (t) curaViaggio(t); }
  else { m.classList.remove('entra'); [...m.querySelectorAll('.giorni,.chips,.m-giorni')].forEach((e, i) => { if (scorr[i]) e.scrollLeft = scorr[i]; }); if (tieni) { const e = document.getElementById(tieni.id); if (e) { e.focus({ preventScroll: true }); try { e.setSelectionRange(tieni.a, tieni.b); } catch {} } } }
  const posto = $('#posto-mappa'); if (posto && datiMappa) accendiMappa(posto, datiMappa);
}
const altezza = x => { x.style.height = 'auto'; x.style.height = Math.min(x.scrollHeight, 160) + 'px'; };
// All'apertura di un viaggio completa quello che mancava, per esempio perché era stato creato senza internet.
async function curaViaggio(t) {
  if (!haCoord(t) && !presto('citta' + t.id, 10)) try { const l = await cercaCitta(t.destinazione), x = l.find(y => t.paese && y.paese === t.paese) || l[0], ora = trova('viaggi', t.id); if (x && ora?.destinazione === t.destinazione) t = cambia('viaggi', t.id, { lat: x.lat, lng: x.lng, fuso: x.fuso, paese: ora.paese || x.paese, ...(ora.paese || ora.fotoId ? {} : { foto: copertina(t.destinazione, x.paese) }) }); } catch {}
  aggiornaMeteo(t);
}
function cercaPunti(t) { for (const r of ['tappe', 'prenotazioni']) for (const x of di(r, t)) if (!haCoord(x) && !x.senzaPosto && !VIAGGIANO.includes(x.tipo) && x.tipo !== 'auto' && !presto('pos' + x.id, 30)) trovaPosizione(r, x.id); }

/* Azioni: data-a="nome" */
const tDi = d => trova('viaggi', d.v || d.id) || trova('viaggi', rotta().v);
const rapidi = d => /^[pq]-/.test(d.id);
const scegliFile = (accept, poi) => { const i = $('#file'); i.accept = accept; i.value = ''; i.onchange = () => { if (i.files[0]) poi(i.files[0]); }; i.click(); };
const allaMappa = () => $('.g-testa')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
const trovaTappa = id => { const t = trova('viaggi', rotta().v); return t && agenda(t, S.tappe, S.prenotazioni).find(x => x.id === id && haCoord(x)); };
function viaViaggio(t) { const salvi = []; for (const r of ['valigia', 'prenotazioni', 'documenti', 'spese', 'tappe', 'chat']) for (const x of di(r, t)) salvi.push([r, togli(r, x.id)]); salvi.push(['viaggi', togli('viaggi', t.id)]); location.hash = '#home'; avviso('Viaggio eliminato', () => salvi.forEach(([r, x]) => salva(r, x))); }
const A = {
  ...AZIONI_CONDIVIDI, ...AZIONI_RICORDO,
  apri: d => apri(d.f, { ...d }), chiudi: () => chiudi(), ricarica: () => location.reload(), vai: d => vai(d.v, d.sez),
  usaBrowser: () => { locale.nelBrowser = true; ridisegna(); },
  salta: d => { const t = trova('viaggi', d.id); cambia('viaggi', d.id, { saltati: { ...t.saltati, [d.k]: true } }); },
  vista: d => { locale.vista = d.k; ridisegna(); if (d.k === 'mappa') cercaPunti(trova('viaggi', rotta().v)); }, giorno: d => { locale.giorno[rotta().v] = d.g; locale.verso = locale.sel = ''; ridisegna(); },
  mostraPunto: d => { locale.sel = d.id; ridisegna(); setTimeout(() => { const s = mappaSegni[d.id]; if (s) mappaL.panTo(s.getLatLng()); allaMappa(); }, 60); },
  modoGiro: d => { locale.modoGiro = d.k; ridisegna(); }, modoVerso: d => { locale.modoVerso = d.k; ridisegna(); }, viaVerso: () => { locale.verso = locale.errPos = ''; ridisegna(); },
  comeArrivo: async d => {
    const x = trovaTappa(d.id); if (!x) return; if (aperto) chiudi(); if (x.data) locale.giorno[x.v] = x.data; Object.assign(locale, { vista: 'mappa', verso: d.id, sel: d.id, errPos: '', modoVerso: '' });
    if (rotta().sez !== 'programma') vai(x.v, 'programma'); ridisegna(); setTimeout(allaMappa, 80);
    try { await miaPosizione(); } catch (e) { locale.errPos = e; io = null; } ridisegna();
  },
  doveSono: async () => { avviso('Cerco dove sei…', null, 'mira'); try { await miaPosizione(); locale.vediMe = true; ridisegna(); $('#avviso').classList.remove('su'); setTimeout(() => mappaL.setView([io.lat, io.lng], Math.max(15, mappaL.getZoom())), 60); } catch (e) { avviso(e === 'permesso' ? 'Consenti la posizione nelle impostazioni del telefono e riprova.' : 'Non riesco a trovare dove sei. Riprova.', null, 'attento'); } },
  lista: d => { locale.lista = d.k; ridisegna(); }, cat: d => { locale.cat = locale.cat === d.k ? '' : d.k; ridisegna(); },
  tappa: d => rapidi(d) ? apri('dettaglio', { r: 'prenotazioni', id: d.id.slice(2) }) : apri('vediTappa', { id: d.id }),
  spostaA: d => { chiudi(); spostaTappa(d.id, d.g); }, viaTappa: d => elimina('tappe', d.id, trova('tappe', d.id).titolo),
  viaBiglietto: d => { const x = trova(d.r, d.id); elimina(d.r, d.id, x.titolo || x.nome); },
  riordina: d => { const t = tDi(d), o = ottimizza(agenda(t, S.tappe, S.prenotazioni).filter(x => x.data === d.g)); if (!o) return; o.cambi.forEach(c => cambia('tappe', c.id, { ora: c.ora })); avviso(`Fatto: ${kmTesto(o.prima - o.dopo)} in meno`, () => o.cambi.forEach(c => cambia('tappe', c.id, { ora: c.da }))); },
  archivia: d => { const t = trova('viaggi', d.id), p = !!t.archiviato; cambia('viaggi', d.id, { archiviato: !p }); chiudi(); avviso(p ? 'È tornato tra i tuoi viaggi' : 'Archiviato: lo trovi in fondo ai viaggi', () => cambia('viaggi', d.id, { archiviato: p })); },
  eliminaViaggio: d => { const t = trova('viaggi', d.id); conferma('Eliminare questo viaggio?', `Con «${t.nome}» spariscono anche programma, biglietti, spese e liste.`, 'Elimina', () => viaViaggio(t)); },
  copia: async d => { try { await navigator.clipboard.writeText(d.t); avviso('Copiato'); } catch { avviso('Non riesco a copiare: tieni premuto sul codice.', null, 'attento'); } },
  parla: d => invia(tDi(d), d.q, '', d.tit), rispondi: d => { const c = rottaChat(); invia(viaggioDi(c), d.q, c); },
  allega: d => scegliFile('image/*,application/pdf', async f => { const r = await carica(f), x = trova(d.r, d.id); if (!r || !x) return; cambia(d.r, d.id, { file: [...(x.file || []), r] }); avviso('Aggiunto'); if (aperto?.args.id === d.id) apri(aperto.nome, aperto.args); }),
  mostraFile: d => apri('visore', { r: d.r, id: d.id }),
  condividiFile: async d => { const f = await leggiFile(d.file); if (f) consegna(new File([f.dati], f.nome, { type: f.tipo })); },
  togliFile: d => { const x = trova(d.r, d.id), prima = x.file; cambia(d.r, d.id, { file: prima.filter(y => y.id !== d.file) }); fileDi(trova(d.r, d.id)) ? apri('visore', d) : chiudi(); avviso('File tolto', () => { cambia(d.r, d.id, { file: prima }); if (aperto?.nome === 'visore') apri('visore', d); }); },
  paga: d => { const p = d.id.startsWith('p-'), r = p ? 'prenotazioni' : 'spese', id = p ? d.id.slice(2) : d.id, x = trova(r, id); cambia(r, id, { pagato: true, [p ? 'dataPag' : 'data']: oggi() }); avviso('Segnata come pagata', () => cambia(r, id, p ? { pagato: false, dataPag: x.dataPag } : { pagato: false, data: x.data })); },
  salda: d => { const t = tDi(d), n = salva('spese', { v: t.id, desc: 'Soldi restituiti', importo: +d.val, valuta: t.valuta, tasso: 1, cat: 'altro', data: oggi(), pagato: true, da: d.da, tra: [d.a2], saldo: true }); avviso('Segnato', () => togli('spese', n.id)); },
  creaLista: d => { cambia('viaggi', d.v, { tipo: d.k }); const t = trova('viaggi', d.v), gia = di('valigia', t).map(x => norm(x.nome)); chiudi(); locale.lista = 'valigia'; aggiungiVoci(t, valigiaBase(t).filter(x => !gia.includes(norm(x.nome)))); if (rotta().sez !== 'valigia') vai(t.id, 'valigia'); },
  fattoP: d => { const id = d.id; if (id.startsWith('voce-')) { const x = trova('valigia', id.slice(5)); if (x) cambia('valigia', x.id, { fatto: !x.fatto }); } else { const t = trova('viaggi', d.v), k = id.slice(5); cambia('viaggi', t.id, { nascosti: { ...t.nascosti, [k]: !t.nascosti?.[k] } }); } if (aperto?.nome === 'notifiche') apri('notifiche'); },
  ics: d => {
    const t = tDi(d); let l = promemoriaDi(t, S).filter(x => !x.fatto && x.data >= oggi()); if (d.tutto) l = [...l, ...agenda(t, S.tappe, S.prenotazioni).filter(x => x.data).map(x => ({ id: 'ag-' + x.id, data: x.data, ora: x.ora, testo: x.titolo, luogo: x.indirizzo }))];
    if (!l.length) return avviso('Non c’è ancora niente da mettere nel calendario.', null, 'info');
    apri('consegna', { titolo: 'Metti nel calendario', testo: iOS ? 'Tocca il pulsante e scegli «Salva su File». Poi apri il file dall’app File: il telefono aggiunge tutto al calendario e ti avvisa all’ora giusta.' : 'Scarica il file e aprilo: il calendario aggiunge tutto e ti avvisa all’ora giusta.', bottone: iOS ? 'Salva il file' : 'Scarica il file', file: new File([ics(l)], `voyage-${norm(t.destinazione).replace(/[^a-z0-9]+/g, '-')}.ics`, { type: 'text/calendar' }) });
  },
  copiaDati: async () => { avviso('Preparo la copia…', null, 'archivio'); try { const file = await creaCopia(); $('#avviso').classList.remove('su'); apri('consegna', { titolo: 'La copia è pronta', testo: iOS ? `Tocca il pulsante e scegli «Salva su File». Dentro ci sono viaggi, foto e PDF (${pesoTesto(file.size)}).` : `Dentro ci sono viaggi, foto e PDF (${pesoTesto(file.size)}). Tienila in un posto sicuro.`, bottone: iOS ? 'Salva la copia' : 'Scarica la copia', file, poi: () => salvaProfilo({ copia: oggi() }) }); } catch (e) { console.error(e); avviso('Non riesco a preparare la copia. Riprova.', null, 'attento'); } },
  copiaPoi: () => salvaProfilo({ copiaPoi: piuGiorni(oggi(), 14) }),
  ripristina: () => scegliFile('.json,application/json', async f => { let c = null; try { c = leggiCopia(await f.text()); } catch {} if (!c) return avviso('Questo file non è una copia di Voyage.', null, 'attento'); const fai = async () => { try { await ripristina(c); location.hash = '#home'; avviso(`Fatto: ${plurale(c.dati.viaggi.length, 'viaggio ripreso', 'viaggi ripresi')}`); } catch (e) { console.error(e); avviso('Non riesco a riprendere la copia. I tuoi viaggi sono come prima.', null, 'attento'); } }; S.viaggi.length ? conferma('Sostituire i viaggi di adesso?', `La copia ha ${plurale(c.dati.viaggi.length, 'viaggio', 'viaggi')}. I viaggi che hai ora nell’app vengono cancellati.`, 'Sostituisci', fai) : fai(); }),
  creaDaChat: d => { const c = rottaChat(), x = propDi(c, +d.o, +d.i)?.dati[+d.k]; if (!x) return; const i = x.inizio >= oggi() ? x.inizio : ''; apri('viaggio', { base: { destinazione: x.destinazione, paese: x.paese, inizio: i, fine: i && piuGiorni(i, x.giorni - 1), chat: c } }); },
  chiedi: d => invia(trova('viaggi', d.v), d.q), sceglieChat: d => { chatStato.v = d.k; ridisegna(); },
  collegaA: d => { cambia('chat', d.id, { v: d.v }); chiudi(); vaiChat(d.v, d.id); avviso('Fatto: ora conosco quel viaggio'); },
  slot: d => { const s = propDi(rottaChat(), +d.o, +d.i)?.dati[0].orari[+d.k]; if (s) accettaSlot(rottaChat(), +d.o, +d.i, s); },
  slotNo: d => segnaProp(rottaChat(), +d.o, +d.i, { no: true }),
  slotAltro: d => { const c = rottaChat(), t = viaggioDi(c), x = propDi(c, +d.o, +d.i)?.dati[0]; if (!t || !x) return; modulo({ titolo: x.titolo, sotto: 'Quando lo mettiamo?', v: x.orari[0], bottone: 'Aggiungi', campi: [{ k: 'data', l: 'Che giorno?', t: 'scelta', o: Object.fromEntries(giorniViaggio(t).filter(g => g >= oggi()).map(g => [g, giornoLungo(g)])) }, { k: 'ora', l: 'A che ora?', t: 'time', req: 1, manca: 'Scegli l’ora.' }], salva(o, fd, err) { const no = slotOk(t, o.data, o.ora); if (no) { err('ora', no.replace(/^il \S+ alle/, 'Alle').replace(/^q/, 'Q').replace(/^g/, 'G') + '.'); return false; } accettaSlot(c, +d.o, +d.i, { data: o.data, ora: o.ora }); } }); if (!$('#foglio').open) $('#foglio').showModal(); },
  ferma: () => chatStato.ctl?.abort(), riprova: d => riprendi(d.id), viaChat: d => { const x = togli('chat', d.id); if (x) avviso('Conversazione eliminata', () => salva('chat', x)); },
  accetta: d => accetta(rottaChat(), +d.o, +d.i)
};
FOGLI.consegna = ({ titolo, testo, bottone, file, poi }) => { mostra(titolo, h`<p class="lead">${testo}</p>`, h`<button type="button" class="btn verde" id="dai">${ico('carica')}${bottone}</button>`); $('#dai').onclick = async () => { if (await consegna(file)) { chiudi(); poi?.(); avviso('Fatto'); } }; };

{
  document.addEventListener('click', e => {
    const l = e.target.closest('[data-lista]'); if (l) locale.lista = l.dataset.lista;
    const g = e.target.closest('[data-vedi]'); if (g?.dataset.vedi) { locale.giorno[rotta().v] = g.dataset.vedi; locale.vista = 'elenco'; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; A[b.dataset.a]?.({ ...b.dataset }, b);
  });
  $('.salta').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
  document.addEventListener('change', e => { if (e.target.dataset.c === 'spunta') cambia('valigia', e.target.dataset.id, { fatto: e.target.checked }); });
  document.addEventListener('input', e => {
    const x = e.target;
    if (x.id === 'chat-in') { chatStato.bozza[x.dataset.k] = x.value; altezza(x); }
    if (x.dataset.i === 'conv') { const n = numero(x.value); $('#conv-out').textContent = n > 0 ? 'Sono circa ' + soldi(n * cambio(x.dataset.da, x.dataset.a2, tassi()), x.dataset.a2, 2) : ''; }
  });
  document.addEventListener('submit', e => {
    const f = e.target; if (!['f-aggiungi', 'f-chat'].includes(f.id)) return; e.preventDefault();
    if (f.id === 'f-chat') return invia(f.dataset.v ? trova('viaggi', f.dataset.v) : null, $('#chat-in').value, f.dataset.c);
    const i = $('#nuova-voce'), t = trova('viaggi', rotta().v), L = locale.lista, max = Math.max(0, ...di('valigia', t).map(x => x.ord || 0)); if (!i.value.trim()) return i.focus();
    // Si possono scrivere più cose insieme, separate da una virgola: «3 maglie, spazzolino».
    i.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 30).forEach((v, k) => { const m = L === 'valigia' && v.match(/^(\d{1,2})\s+(.+)/), nome = (m ? m[2] : v).slice(0, 120); salva('valigia', { v: t.id, lista: L, cat: L === 'valigia' ? indovina(PAROLE_VALIGIA, nome, 'accessori') : '', nome: nome[0].toUpperCase() + nome.slice(1), qta: m ? Math.max(1, +m[1]) : 1, fatto: false, ord: max + k + 1 }); });
    i.value = '';
  });
  document.addEventListener('toggle', e => { const g = e.target.dataset?.apri; if (g) e.target.open ? locale.aperti.add(g) : locale.aperti.delete(g); }, true);
  document.addEventListener('keydown', e => { if (e.target.id === 'chat-in' && e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#f-chat').requestSubmit(); } });
  // Su computer le cose del programma si trascinano sui giorni in alto.
  let inMano = null; const pulisciMeta = () => document.querySelectorAll('.sopra-g').forEach(x => x.classList.remove('sopra-g')), meta = e => e.target.closest?.('.giorni [data-g]');
  document.addEventListener('dragstart', e => { const x = e.target.closest?.('[data-trascina]'); if (x) { inMano = x.dataset.trascina; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
  document.addEventListener('dragover', e => { const m = inMano && meta(e); pulisciMeta(); if (m) { e.preventDefault(); m.classList.add('sopra-g'); } });
  document.addEventListener('drop', e => { const m = inMano && meta(e), x = m && trova('tappe', inMano); if (m) e.preventDefault(); if (x && x.data !== m.dataset.g) spostaTappa(x.id, m.dataset.g); });
  document.addEventListener('dragend', () => { inMano = null; pulisciMeta(); });
  const f = $('#foglio'); f.addEventListener('close', () => { if (f.open) return; aperto = null; f.classList.remove('intero'); document.body.append($('#avviso')); $('#f-dentro').innerHTML = ''; }); f.addEventListener('mousedown', e => { if (e.target === f && !$('#mod')) chiudi(); });
  window.addEventListener('hashchange', () => { if (f.open) chiudi(); chatStato.err = ''; locale.cat = ''; if (rotta().sez !== 'programma') locale.verso = locale.errPos = ''; ridisegna(); codiceDalLink(); aggiornaOspite(trova('viaggi', rotta().v)); });
  // Quando si torna nell'app si aggiornano conto alla rovescia, meteo e cambi.
  document.addEventListener('visibilitychange', () => { if (document.hidden || modo !== 'pronto') return; ridisegna(); controllaRisposta(); controllaCondivisi(); aggiornaCambi(); const t = trova('viaggi', rotta().v); if (t) aggiornaMeteo(t); });
  setInterval(() => { if (!document.hidden && !$('#main').contains(document.activeElement)) ridisegna(); }, 60000);
  document.documentElement.classList.toggle('ios', iOS); disegna(); avvia().then(() => { if (modo !== 'pronto') return; if (trova('impostazioni', 'ponte')) togli('impostazioni', 'ponte'); tornaDaAttivazione(); riprendiSospese(); controllaCondivisi(); codiceDalLink(); });
  window.addEventListener('online', () => { ridisegna(); controllaRisposta(); controllaCondivisi(); }); window.addEventListener('offline', () => ridisegna());

  // Funziona senza internet. Quando c'è una versione nuova compare in alto il pulsante Aggiorna.
  if ('serviceWorker' in navigator && window.isSecureContext) {
const c = navigator.serviceWorker, avevo = !!c.controller; let fatto = false, reg;
    const pronta = () => { if (reg.waiting && c.controller) $('#novita').hidden = false; };
    c.addEventListener('controllerchange', () => { if (avevo && !fatto) { fatto = true; location.reload(); } });
    const cerca = () => reg ? reg.update() : Promise.reject(new Error('non pronto'));
    c.register('sw.js').then(r => {
      reg = r; pronta(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', pronta));
      document.addEventListener('visibilitychange', () => { if (!document.hidden) cerca().catch(() => {}); }); setInterval(() => cerca().catch(() => {}), 1800000);
    }).catch(() => {});
    A.aggiornaApp = async (d, b) => { if (chatStato.attesa) return avviso('Aspetta che finisca la risposta', null, 'info'); if (!reg?.waiting) return location.reload(); b.disabled = true; b.textContent = 'Aggiorno…'; await inCorso; reg.waiting.postMessage('entra'); };
    A.cercaNovita = async () => {
      avviso('Controllo…', null, 'ricarica'); try { await cerca(); } catch { return avviso('Non riesco a controllare. Guarda se hai internet.', null, 'attento'); }
      const n = reg.installing; if (n) { avviso('C’è una versione nuova, la scarico…', null, 'ricarica'); await new Promise(ok => n.addEventListener('statechange', () => n.state !== 'installing' && ok())); }
      if (reg.waiting) { pronta(); window.scrollTo(0, 0); avviso('Versione nuova pronta: tocca Aggiorna'); } else avviso(n ? 'Non sono riuscito a scaricarla. Riprova.' : 'Hai già l’ultima versione', null, n ? 'attento' : 'okc');
    };
  }
}
