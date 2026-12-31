// Mattoni dell'interfaccia: html sicuro, icone, avvisi, fogli con moduli.
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const val = x => x instanceof Html ? x.s : Array.isArray(x) ? x.map(val).join('') : x === false || x == null ? '' : esc(x);
// Negli attributi aria- «false» va scritto per intero, altrove sparisce.
const h = (p, ...v) => new Html(p.reduce((s, t, i) => s + (v[i - 1] === false && /aria-\w+="$/.test(p[i - 1]) ? 'false' : val(v[i - 1])) + t));
const $ = (s, r = document) => r.querySelector(s);
const ico = (n, c = '') => new Html(`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONE[n] || ICONE.pin}</svg>`);
const bollo = (n, tinta) => h`<span class="bollo ${tinta}">${ico(n)}</span>`;
const fotoDi = t => (t.fotoId && urlFile(t.fotoId)) || 'img/' + (FOTO[t.foto] ? t.foto : 'ala') + '.jpg';
const anello = (p, sub, cl = '') => h`<div class="anello ${cl}" role="img" aria-label="${p}%${sub ? ' ' + sub : ''}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><circle class="v" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${Math.max(0, Math.min(100, p))} 100"/></svg><div><b>${p}%</b>${sub && h`<small>${sub}</small>`}</div></div>`;
const barra = (p, cl = '') => h`<div class="barra ${cl}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div>`;
const vuoto = (i, tit, txt, btn) => h`<div class="vuoto">${bollo(i, 'cielo')}<b>${tit}</b><p>${txt}</p>${btn}</div>`;
const plurale = (n, s, p) => n + ' ' + (n === 1 ? s : p);
const mappaUrl = x => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(haCoord(x) ? x.lat + ',' + x.lng : [x.titolo || x.nome, x.indirizzo].filter(Boolean).join(', '));
const linkFuori = u => /^https?:\/\//i.test(u || '') ? u : '#';
const telefono = s => 'tel:' + String(s).replace(/[^+\d]/g, '');

/* Avviso in basso, con Annulla quando serve */
let avvisoT;
function avviso(testo, annulla, icona = 'okc') {
  const a = $('#avviso'); clearTimeout(avvisoT);
  a.innerHTML = h`${ico(icona)}<span>${testo}</span>${annulla && h`<button type="button" class="annulla">Annulla</button>`}`;
  if (annulla) $('.annulla', a).onclick = () => { annulla(); a.classList.remove('su'); };
  // Un foglio aperto sta sopra a tutto: l'avviso va mostrato lì dentro.
  ($('#foglio').open ? $('#foglio') : document.body).append(a);
  requestAnimationFrame(() => a.classList.add('su')); avvisoT = setTimeout(() => a.classList.remove('su'), annulla ? 7000 : 3600);
}
function elimina(r, id, nome) { const x = togli(r, id); chiudi(); if (x) avviso(`${nome || 'Elemento'}: eliminato`, () => salva(r, x)); }

/* Foglio: pannello laterale su computer, dal basso su telefono */
let aperto = null; // { nome, args } per riaprirlo dopo un aggiornamento della pagina
const FOGLI = {};
function apri(nome, args = {}, valori) {
  const f = $('#foglio'); aperto = { nome, args };
  FOGLI[nome](args);
  if (valori) for (const [k, v] of Object.entries(valori)) { const e = f.querySelector(`[name="${CSS.escape(k)}"]`); if (e && e.type !== 'file' && e.type !== 'checkbox' && e.type !== 'radio') { e.value = v; } }
  if (!f.open) { f.showModal(); f.querySelector('.f-corpo')?.scrollTo(0, 0); }
}
function chiudi() { const f = $('#foglio'); if (f.open) { document.body.append($('#avviso')); f.close(); } aperto = null; }
function mostra(titolo, corpo, piede, sotto) {
  $('#f-dentro').innerHTML = h`<header><div><h2 id="f-tit">${titolo}</h2>${sotto && h`<p>${sotto}</p>`}</div><button type="button" class="tondo" data-a="chiudi" aria-label="Chiudi">${ico('x')}</button></header><div class="f-corpo">${corpo}</div>${piede && h`<footer>${piede}</footer>`}`;
}
/* campi: { k, l, t, o, req, meta, aiuto, ph, min, step } */
function campo(c, v) {
  const id = 'c-' + c.k, x = v?.[c.k] ?? c.def ?? '', req = c.req ? new Html('required') : '';
  let e;
  if (c.t === 'scelta') e = h`<select id="${id}" name="${c.k}">${Object.entries(c.o).map(([k, n]) => h`<option value="${k}" ${String(x) === k && new Html('selected')}>${Array.isArray(n) ? n[0] : n}</option>`)}</select>`;
  else if (c.t === 'pillole') return h`<fieldset class="campo"><legend>${c.l}</legend><div class="pillole">${Object.entries(c.o).map(([k, n]) => h`<label><input type="radio" name="${c.k}" id="${id}-${k}" value="${k}" ${String(x) === k && new Html('checked')}><span>${Array.isArray(n) && ico(n[1])}${Array.isArray(n) ? n[0] : n}</span></label>`)}</div></fieldset>`;
  else if (c.t === 'piu') return h`<fieldset class="campo"><legend>${c.l}</legend><div class="pillole">${Object.entries(c.o).map(([k, n]) => h`<label><input type="checkbox" name="${c.k}" id="${id}-${k}" value="${k}" ${(x || []).includes(k) && new Html('checked')}><span>${n}</span></label>`)}</div>${c.aiuto && h`<small>${c.aiuto}</small>`}</fieldset>`;
  else if (c.t === 'si') return h`<label class="interr"><input type="checkbox" id="${id}" name="${c.k}" ${x && new Html('checked')}><span class="leva"></span><span>${c.l}${c.aiuto && h`<small>${c.aiuto}</small>`}</span></label>`;
  else if (c.t === 'citta') return h`<div class="campo"><label for="${id}">${c.l}</label><input id="${id}" name="${c.k}" type="text" value="${x}" placeholder="${c.ph}" autocomplete="off" autocapitalize="words" enterkeyhint="done" required><div class="citta" id="citta" role="group" aria-label="Città trovate" aria-live="polite"></div><small class="err" id="${id}-err" role="alert"></small></div>`;
  else if (c.t === 'posto') return h`<div class="campo"><label for="${id}">${c.l}</label><input id="${id}" name="${c.k}" type="text" value="${x}" placeholder="${c.ph}" autocomplete="off" enterkeyhint="done" required><small class="err" id="${id}-err" role="alert"></small><div class="citta" id="posto" role="group" aria-label="Posto sulla mappa" aria-live="polite"></div></div><div class="campo" id="riga-via" hidden><label for="c-indirizzo">In che via è? <i>se la sai</i></label><input id="c-indirizzo" name="indirizzo" type="text" value="${v?.indirizzo || ''}" placeholder="Es. Via Roma 10" autocomplete="off" enterkeyhint="done"><div class="citta" id="posto-via" role="group" aria-label="Vie trovate" aria-live="polite"></div></div>`;
  else if (c.t === 'file') return h`<div class="campo"><label for="${id}">${c.l}</label><label class="prendi-file" for="${id}">${ico('foto')}<span id="${id}-nome">${c.ph || 'Scegli foto o PDF'}</span></label><input type="file" id="${id}" class="nascosto" accept="${c.solo || 'image/*,application/pdf'}">${c.aiuto && h`<small>${c.aiuto}</small>`}</div>`;
  else if (c.t === 'foto') return h`<fieldset class="campo"><legend>${c.l}</legend><div class="foto-scelta">${Object.entries(FOTO).map(([k, n]) => h`<label><input type="radio" name="${c.k}" id="${id}-${k}" value="${k}" ${x === k && new Html('checked')}><img src="img/${k}.jpg" alt="${n}" loading="lazy"></label>`)}</div></fieldset>`;
  else if (c.t === 'html') return c.html;
  else if (c.t === 'testo') e = h`<textarea id="${id}" name="${c.k}" rows="${c.righe || 3}" placeholder="${c.ph}">${x}</textarea>`;
  else e = h`<input id="${id}" name="${c.k}" type="${c.t === 'num' ? 'text' : c.t || 'text'}" ${c.t === 'num' && new Html('inputmode="decimal"')} ${['date', 'time'].includes(c.t) && !x && new Html('class="senza"')} value="${c.t === 'num' && x !== '' ? String(x).replace('.', ',') : x}" placeholder="${c.ph}" autocomplete="off" enterkeyhint="done" ${req}>`;
  return h`<div class="campo ${c.meta && 'meta'}"><label for="${id}">${c.l}${c.facolt && h` <i>se vuoi</i>`}</label>${e}${c.aiuto && h`<small>${c.aiuto}</small>`}<small class="err" id="${id}-err" role="alert"></small></div>`;
}
const numero = s => { let x = String(s ?? '').trim().replace(/\s|€/g, ''); if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ''); return x === '' ? NaN : Number(x); };
// campi: quelli indispensabili. altri: tutto il resto, chiuso finché non serve.
function modulo({ titolo, sotto, campi, altri = [], v, salva: fatto, bottone = 'Salva', via, pronto, aperti }) {
  const tutti = [...campi, ...altri];
  mostra(titolo, h`<form id="mod" novalidate><div class="campi">${campi.map(c => campo(c, v))}</div>${altri.length ? h`<details class="altri" ${aperti && new Html('open')}><summary>${ico('piu')}Altri dettagli <i>se vuoi</i></summary><div class="campi">${altri.map(c => campo(c, v))}</div></details>` : ''}</form>`, h`${via && h`<button type="button" class="btn testo rosso" id="via">${ico('cestino')}Elimina</button>`}<button class="btn verde" form="mod">${bottone}</button>`, sotto);
  if (via) $('#via').onclick = via;
  const f = $('#mod');
  const errore = (k, m) => { const e = $('#c-' + k + '-err'); if (e) { e.textContent = m; const i = $('#c-' + k); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', e.id); const d = i.closest('details'); if (d) d.open = true; i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); } };
  f.addEventListener('input', e => { const i = e.target; if (['date', 'time'].includes(i.type)) i.classList.toggle('senza', !i.value); if (i.getAttribute('aria-invalid')) { i.removeAttribute('aria-invalid'); const x = $('#' + i.id + '-err'); if (x) x.textContent = ''; } });
  f.addEventListener('change', e => { if (e.target.type === 'file') { const n = $('#' + e.target.id + '-nome'); if (e.target.files[0]) { n.textContent = e.target.files[0].name; n.parentElement.classList.add('preso'); } } });
  f.onsubmit = async ev => {
    ev.preventDefault(); const o = {}, fd = new FormData(f); let primo = null;
    for (const c of tutti) {
      if (c.t === 'html' || c.t === 'file') continue;
      if (c.t === 'si') o[c.k] = fd.has(c.k); else if (c.t === 'piu') o[c.k] = fd.getAll(c.k); else o[c.k] = String(fd.get(c.k) ?? '').trim();
      let m = '';
      if (c.req && !o[c.k]) m = c.manca || 'Manca questo.';
      if (c.t === 'num') { const n = numero(o[c.k]); if (o[c.k] && !Number.isFinite(n)) m = 'Scrivi solo un numero, per esempio 24,50.'; else if (n < 0) m = 'Il numero non può essere negativo.'; o[c.k] = Number.isFinite(n) ? n : ''; }
      if (m) primo ??= [c.k, m];
    }
    if (primo) return errore(...primo);
    const b = $('footer .verde'); if (b.disabled) return; b.disabled = true;
    try { const r = await fatto(o, fd, errore); if (r !== false) chiudi(); } finally { b.disabled = false; }
  };
  pronto?.(f);
}
// Ricerca guidata: si scrive il nome, si tocca il posto giusto e la via si compila da sola. Dice sempre se il posto è stato trovato.
function guidaPosto(f, t, x, genere) {
  const nome = f.titolo, via = f.indirizzo, box = $('#posto'), box2 = $('#posto-via'), riga = $('#riga-via'), parole = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 3);
  let scelta = haCoord(x) ? { nome: x.titolo, indirizzo: x.indirizzo, lat: x.lat, lng: x.lng } : null, giro = 0, attesa, trovati = [], cercato = '', guasto = false;
  const righe = (b, l, coda) => { b.l = l; b.innerHTML = h`<small>È uno di questi? Toccalo.</small>${l.map((y, k) => h`<button type="button" data-k="${k}">${ico('pin')}<span><b>${y.nome}</b><small>${y.indirizzo}${y.lontano > 60 && ` · a ${kmTesto(y.lontano)} da ${t.destinazione}`}</small></span></button>`)}${coda && h`<button type="button" class="altro-p" data-no="1">${ico('x')}<span>Non è tra questi</span></button>`}`; };
  const preso = () => { riga.hidden = true; box2.innerHTML = ''; box.innerHTML = h`<div class="preso-p">${ico('okc')}<span><b>Trovato sulla mappa</b><small>${scelta.indirizzo || scelta.nome}</small></span><button type="button" class="btn chiaro mini" data-cambia="1">Cambia</button></div>`; };
  const manca = () => { riga.hidden = false; box.innerHTML = h`<div class="manca-p">${ico('info')}<span><b>${guasto ? 'Adesso non riesco a cercare' : 'Non l’ho trovato'}</b><small>${guasto ? 'Guarda se hai internet. Puoi salvare lo stesso: lo cerco io più tardi.' : 'Scrivi la via qui sotto. Oppure salva lo stesso: resta nel programma, ma non sulla mappa.'}</small></span></div><button type="button" data-meglio="1">${ico('cerca')}<span><b>Cerca meglio</b><small>Provo in un altro modo</small></span></button>`; };
  const cerca = (i, b, meglio) => {
    clearTimeout(attesa); const q = i.value.trim(), mio = ++giro; if (q.length < 3) { b.innerHTML = ''; if (b === box) { trovati = []; cercato = ''; } return; }
    const vai = async () => {
      if (!b.innerHTML || meglio) b.innerHTML = h`<p class="cerco">${ico('cerca')}Cerco…</p>`; let l = [], ko = false; try { l = await (meglio ? cercaMeglio(q, t) : cercaPosti(q, t, b === box ? genere : '')); } catch { ko = true; }
      if (mio !== giro || !b.isConnected) return; guasto = ko; if (b === box) { trovati = l; cercato = ko ? '' : q; }
      if (l.length) righe(b, l, b === box); else if (b === box) manca(); else b.innerHTML = h`<small>${ko ? 'Adesso non riesco a cercare.' : 'Questa via non la trovo. Controlla come è scritta.'}</small>${meglio ? '' : h`<button type="button" data-meglio="1">${ico('cerca')}<span><b>Cerca meglio</b></span></button>`}`;
    }; if (meglio) vai(); else attesa = setTimeout(vai, 450);
  };
  const tocca = (b, i) => e => {
    const k = e.target.closest('button'); if (!k) return;
    if (k.dataset.k) { giro++; clearTimeout(attesa); const y = b.l[+k.dataset.k]; if (i === nome && norm(y.nome).includes(norm(i.value.trim()))) nome.value = y.nome; via.value = y.indirizzo; scelta = { ...y, nome: nome.value }; nome.dispatchEvent(new Event('change')); preso(); }
    else if (k.dataset.cambia) { scelta = null; via.value = ''; box.innerHTML = ''; cerca(nome, box); }
    else if (k.dataset.no) { trovati = []; guasto = false; manca(); via.focus(); }
    else if (k.dataset.meglio) cerca(i, b, true);
  };
  box.onclick = tocca(box, nome); box2.onclick = tocca(box2, via);
  nome.addEventListener('input', () => { if (scelta) { const p = parole(scelta.nome); if (!p.length || parole(nome.value).some(w => p.includes(w))) return; scelta = null; via.value = ''; } cerca(nome, box); });
  via.addEventListener('input', () => cerca(via, box2));
  if (scelta) preso(); else if (x?.senzaPosto) manca(); else if (nome.value) { riga.hidden = !via.value; cerca(nome, box); }
  // Se il nome è scritto uguale a un solo posto trovato, vale come scelto.
  return () => { const q = nome.value.trim(), u = trovati.filter(y => norm(y.nome) === norm(q) && y.lontano < 120); giro++; clearTimeout(attesa); const s = scelta || (!via.value.trim() && u.length === 1 ? u[0] : null); return { scelta: s, visto: !!cercato && norm(cercato) === norm(q) && !via.value.trim() }; };
}
function conferma(titolo, testo, bottone, fai) {
  mostra(titolo, h`<p class="lead">${testo}</p>`, h`<button type="button" class="btn chiaro" data-a="chiudi">No, torna indietro</button><button type="button" class="btn rosso-pieno" id="si">${bottone}</button>`);
  $('#si').onclick = () => { chiudi(); fai(); };
  if (!$('#foglio').open) $('#foglio').showModal();
}
