// Stato dell'app. Tutto vive nel telefono, in IndexedDB: 'dati' tiene i documenti (raccolta/id), 'file' tiene foto e PDF.
const RACCOLTE = ['viaggi', 'valigia', 'prenotazioni', 'documenti', 'spese', 'tappe', 'chat', 'impostazioni'];
const S = Object.fromEntries(RACCOLTE.map(r => [r, []]));
let modo = 'carico'; // carico | pronto | errore
const nuovoId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');
const trova = (r, id) => S[r].find(x => x.id === id);

let dbP = null;
const chiediDb = q => new Promise((si, no) => { q.onsuccess = () => si(q.result); q.onerror = () => no(q.error); });
function apriDb() {
  return dbP ??= new Promise((si, no) => {
    const q = indexedDB.open('voyage', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('dati'); q.result.createObjectStore('file'); };
    q.onsuccess = () => { const d = q.result; d.onclose = () => { dbP = null; }; d.onversionchange = () => { d.close(); dbP = null; }; si(d); };
    q.onerror = () => { dbP = null; no(q.error); };
  });
}
// Una transazione. Safari a volte chiude il database quando l'app resta in sottofondo: si riapre e si riprova una volta.
async function tx(negozio, tipo, fai, ancora = true) {
  try {
    const t = (await apriDb()).transaction(negozio, tipo), r = await fai(t.objectStore(negozio));
    if (tipo === 'readwrite') await new Promise((si, no) => { t.oncomplete = si; t.onerror = t.onabort = () => no(t.error); });
    return r;
  } catch (e) { if (ancora && e?.name !== 'QuotaExceededError') { dbP = null; return tx(negozio, tipo, fai, false); } throw e; }
}
const canale = 'BroadcastChannel' in window ? new BroadcastChannel('voyage') : null;
let inCorso = Promise.resolve();
function scrivi(r, id, val) {
  if (['viaggi', 'tappe', 'prenotazioni'].includes(r)) daSincronizzare(); const k = r + '/' + id, copia = val && JSON.parse(JSON.stringify(val));
  inCorso = inCorso.then(() => tx('dati', 'readwrite', s => { copia ? s.put(copia, k) : s.delete(k); })).then(() => canale?.postMessage('cambiato'), e => { console.error(e); avviso(e?.name === 'QuotaExceededError' ? 'Il telefono è pieno: libera un po’ di spazio e riprova.' : 'Non sono riuscito a salvare. Chiudi e riapri l’app.', null, 'attento'); });
}
function metti(r, o) { const i = S[r].findIndex(x => x.id === o.id); S[r] = i < 0 ? [...S[r], o] : S[r].map((x, k) => k === i ? o : x); }
function salva(r, o) { if (!o.id) o = { ...o, id: nuovoId() }; metti(r, o); scrivi(r, o.id, o); ridisegna(); return o; }
const cambia = (r, id, parte) => { const x = trova(r, id); return x && salva(r, { ...x, ...parte }); };
function togli(r, id) { const x = trova(r, id); S[r] = S[r].filter(y => y.id !== id); scrivi(r, id, null); ridisegna(); return x; }

async function leggiTutto() {
  const [k, v] = await tx('dati', 'readonly', s => Promise.all([chiediDb(s.getAllKeys()), chiediDb(s.getAll())]));
  const n = Object.fromEntries(RACCOLTE.map(r => [r, []]));
  k.forEach((c, i) => n[c.split('/')[0]]?.push(v[i])); n.chat = n.chat.map(sistemaChat); Object.assign(S, n);
}
// Le conversazioni di prima erano una per viaggio, senza titolo.
const sistemaChat = c => c.quando ? c : { ...c, v: c.id === 'generale' ? '' : c.id, quando: c.msgs?.at(-1)?.o || Date.now(), titolo: String(c.msgs?.find(m => m.r === 'u')?.t || 'Conversazione').slice(0, 70) };
async function avvia() {
  try { await leggiTutto(); modo = 'pronto'; } catch (e) { console.error(e); modo = 'errore'; }
  ridisegna(); if (modo === 'pronto') { pulisciFile(); aggiornaCambi(); }
}
if (canale) canale.onmessage = () => { if (modo === 'pronto') leggiTutto().then(ridisegna, () => {}); };
// Chiede al telefono di non cancellare mai i dati per fare spazio.
const proteggi = () => navigator.storage?.persist?.().catch(() => {});

/* File: restano nel telefono */
const indirizzi = new Map(); // id del file -> indirizzo temporaneo per mostrarlo
const leggiFile = id => tx('file', 'readonly', s => chiediDb(s.get(id)));
function urlFile(id) {
  if (indirizzi.has(id)) return indirizzi.get(id);
  indirizzi.set(id, ''); leggiFile(id).then(f => { if (f) { indirizzi.set(id, URL.createObjectURL(new Blob([f.dati], { type: f.tipo }))); ridisegna(); } }, () => {}); return '';
}
async function rimpicciolisci(file) {
  if (!/^image\//.test(file.type) || file.type === 'image/svg+xml') return file;
  try {
    const b = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close?.();
    const o = await new Promise(si => c.toBlob(si, 'image/jpeg', .86));
    return o && o.size < file.size ? new File([o], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
async function carica(orig) {
  const pdf = orig.type === 'application/pdf' || /\.pdf$/i.test(orig.name);
  if (!pdf && !/^image\//.test(orig.type)) { avviso('Puoi aggiungere foto o PDF.', null, 'attento'); return null; }
  if (orig.size > 40 * 1048576) { avviso('Questo file è troppo grande: al massimo 40 MB.', null, 'attento'); return null; }
  try {
    const f = pdf ? orig : await rimpicciolisci(orig), id = nuovoId(), tipo = pdf ? 'application/pdf' : f.type, dati = await f.arrayBuffer();
    await tx('file', 'readwrite', s => { s.put({ id, nome: f.name, tipo, dati, peso: f.size }, id); }); proteggi();
    return { id, nome: f.name, tipo, peso: f.size };
  } catch (e) { console.error(e); avviso(e?.name === 'QuotaExceededError' ? 'Il telefono è pieno: libera un po’ di spazio e riprova.' : 'Non riesco ad aprire questo file. Provane un altro.', null, 'attento'); return null; }
}
const fileUsati = () => new Set([...S.prenotazioni, ...S.documenti, ...S.tappe].flatMap(x => (x.file || []).map(f => f.id)).concat(S.viaggi.map(t => t.fotoId).filter(Boolean)));
// All'avvio elimina i file che non servono più a nessuno (per esempio dopo aver cancellato un viaggio).
async function pulisciFile() { try { const usati = fileUsati(), k = await tx('file', 'readonly', s => chiediDb(s.getAllKeys())), via = k.filter(x => !usati.has(x)); if (via.length) await tx('file', 'readwrite', s => { via.forEach(x => s.delete(x)); }); } catch {} }

/* Copia di sicurezza: un solo file con dati e documenti. La chiave dell'assistente resta fuori. */
const inTesto = dati => new Promise(si => { const l = new FileReader(); l.onload = () => si(l.result.split(',')[1] || ''); l.readAsDataURL(new Blob([dati])); });
const daTestoLento = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
async function creaCopia() {
  await inCorso; const parti = ['{"app":"voyage","versione":1,"quando":' + JSON.stringify(new Date().toISOString()) + ',"dati":' + JSON.stringify({ ...S, impostazioni: S.impostazioni.filter(x => ['profilo', 'condivisi'].includes(x.id)) }) + ',"file":['];
  let n = 0; for (const id of fileUsati()) { const f = await leggiFile(id); if (f) parti.push((n++ ? ',' : '') + JSON.stringify({ id, nome: f.nome, tipo: f.tipo, peso: f.peso, b64: await inTesto(f.dati) })); }
  return new File([...parti, ']}'], `voyage-copia-${oggi()}.json`, { type: 'application/json' });
}
function leggiCopia(testo) {
  let o; try { o = JSON.parse(testo); } catch { return null; }
  const d = o?.app === 'voyage' ? o.dati : o; if (!Array.isArray(d?.viaggi)) return null;
  const n = Object.fromEntries(RACCOLTE.map(r => [r, (Array.isArray(d[r]) ? d[r] : []).filter(x => x && typeof x.id === 'string')])), id = new Set(n.viaggi.map(t => t.id));
  n.viaggi = n.viaggi.filter(t => t.inizio && t.fine && t.destinazione).map(t => ({ ...t, persone: Array.isArray(t.persone) && t.persone.length ? t.persone : [{ id: 'me', nome: 'Io' }] }));
  // Copie fatte con la prima versione: promemoria, cose da comprare e preferiti trovano posto nelle liste di adesso.
  n.valigia = n.valigia.map(x => x.lista === 'acquisti' ? { ...x, lista: 'fare' } : x).concat((d.promemoria || []).map(x => ({ id: x.id, v: x.v, lista: 'fare', nome: x.testo, qta: 1, fatto: !!x.fatto, scadenza: x.data, ora: x.ora })));
  n.tappe = n.tappe.concat((d.preferiti || []).filter(x => id.has(x.v)).map(x => ({ id: x.id, v: x.v, titolo: x.nome, tipo: x.tipo, data: '', ora: '', indirizzo: x.zona || '', note: x.note || '', lat: x.lat, lng: x.lng })));
  if (o.app !== 'voyage') for (const r of ['prenotazioni', 'documenti']) n[r] = n[r].map(x => ({ ...x, file: [] }));
  n.impostazioni = n.impostazioni.filter(x => ['profilo', 'condivisi'].includes(x.id));
  return { dati: n, file: (Array.isArray(o.file) ? o.file : []).filter(f => f?.id && typeof f.b64 === 'string') };
}
async function ripristina({ dati, file }) {
  await inCorso; const pronti = []; for (const f of file) pronti.push({ id: f.id, nome: String(f.nome), tipo: /^image\/(jpeg|png|webp|gif|heic)$/.test(f.tipo) ? f.tipo : 'application/pdf', peso: f.peso, dati: daTestoLento(f.b64) });
  await tx('file', 'readwrite', s => { pronti.forEach(f => s.put(f, f.id)); });
  const chiave = trova('impostazioni', 'ai');
  await tx('dati', 'readwrite', s => { s.clear(); for (const r of RACCOLTE) for (const x of dati[r]) s.put(x, r + '/' + x.id); if (chiave) s.put(chiave, 'impostazioni/ai'); });
  indirizzi.forEach(u => u && URL.revokeObjectURL(u)); indirizzi.clear(); await leggiTutto(); ridisegna();
}

const profilo = () => ({ nome: '', valuta: 'EUR', preferenze: '', ...trova('impostazioni', 'profilo') });
const tassi = () => ({ ...TASSI_BASE, ...profilo().tassi });
const salvaProfilo = p => salva('impostazioni', { ...profilo(), ...p, id: 'profilo' });
const chiaveAI = () => trova('impostazioni', 'ai')?.chiave || '';
const nomeDi = (t, id) => id === 'me' ? 'Io' : t.persone.find(p => p.id === id)?.nome || '?';
const di = (r, t) => S[r].filter(x => x.v === t.id);
const ordinati = () => [...S.viaggi].sort((a, b) => a.inizio.localeCompare(b.inizio));
