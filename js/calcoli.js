// Funzioni pure: date, soldi, avanzamento, percorsi, promemoria. Nessun accesso alla pagina.
const GG = 864e5;
const data = s => new Date(s + 'T12:00:00');
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const oggi = () => iso(new Date());
const oraAdesso = () => new Date().toTimeString().slice(0, 5);
const piuGiorni = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((data(b) - data(a)) / GG);
const fmt = (s, o) => data(s).toLocaleDateString('it-IT', o);
const giornoLungo = s => { const t = fmt(s, { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const giornoBreve = s => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
function periodo(a, b) {
  const A = data(a), B = data(b), m = d => d.toLocaleDateString('it-IT', { month: 'short' }), y = B.getFullYear();
  if (A.getFullYear() !== y) return `${A.getDate()} ${m(A)} ${A.getFullYear()} – ${B.getDate()} ${m(B)} ${y}`;
  return A.getMonth() === B.getMonth() ? `${A.getDate()} – ${B.getDate()} ${m(B)} ${y}` : `${A.getDate()} ${m(A)} – ${B.getDate()} ${m(B)} ${y}`;
}
const giorniViaggio = t => Array.from({ length: Math.max(1, Math.min(120, diff(t.inizio, t.fine) + 1)) }, (_, i) => piuGiorni(t.inizio, i));
function statoViaggio(t, o = oggi()) {
  if (t.archiviato) return 'archiviato';
  return o < t.inizio ? 'futuro' : o > t.fine ? 'passato' : 'corso';
}
function quando(t, o = oggi()) {
  const s = statoViaggio(t, o), n = diff(o, t.inizio);
  if (s === 'futuro') return n === 1 ? 'Domani si parte' : `Tra ${n} giorni`;
  if (s === 'corso') return `Giorno ${1 - n} di ${diff(t.inizio, t.fine) + 1}`;
  return s === 'archiviato' ? 'Archiviato' : 'Concluso';
}

/* Soldi */
const soldi = (n, v = 'EUR', dec) => {
  const intero = Math.abs(n - Math.round(n)) < 0.005;
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: v, minimumFractionDigits: dec ?? (intero ? 0 : 2), maximumFractionDigits: dec ?? (intero ? 0 : 2), useGrouping: 'always' }).format(n);
};
// tassi: unità per 1 euro. Restituisce quanto vale 1 unità di "da" nella valuta "a".
const cambio = (da, a, tassi) => (tassi[a] || 1) / (tassi[da] || 1);
// Le prenotazioni con un prezzo diventano spese da sole: così non si scrivono due volte.
function speseDi(t, spese, pren) {
  const mie = spese.filter(x => x.v === t.id).map(x => ({ ...x }));
  const daPren = pren.filter(p => p.v === t.id && +p.prezzo > 0).map(p => ({
    id: 'p-' + p.id, pren: p.id, v: t.id, desc: p.titolo, importo: +p.prezzo, valuta: p.valuta || t.valuta, tasso: p.tasso || 1,
    cat: TIPI_PREN[p.tipo]?.[3] || 'altro', data: p.dataPag || p.data, pagato: !!p.pagato, da: p.pagatoDa || 'me', tra: p.tra
  }));
  return [...mie, ...daPren].map(x => ({ ...x, val: (+x.importo || 0) * (x.tasso || 1) })).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
}
function conti(t, lista) {
  const vere = lista.filter(x => !x.saldo), som = (l) => l.reduce((s, x) => s + x.val, 0);
  const speso = som(vere.filter(x => x.pagato)), previsto = som(vere.filter(x => !x.pagato)), budget = +t.budget || 0;
  const perCat = Object.keys(CAT_SPESA).map(c => ({ c, tot: som(vere.filter(x => x.cat === c)), pag: som(vere.filter(x => x.cat === c && x.pagato)) })).filter(x => x.tot > 0).sort((a, b) => b.tot - a.tot);
  return { speso, previsto, budget, residuo: budget - speso - previsto, tot: speso + previsto, perCat, perc: budget ? Math.round(speso / budget * 100) : 0 };
}
// Chi deve dare soldi a chi: saldi in centesimi, poi il minor numero di passaggi.
function pareggio(t, lista) {
  const ids = t.persone.map(p => p.id), s = Object.fromEntries(ids.map(i => [i, 0]));
  for (const x of lista) {
    if (!x.pagato) continue;
    const da = ids.includes(x.da) ? x.da : 'me', tra = (x.tra?.length ? x.tra : ids).filter(i => ids.includes(i));
    if (!tra.length) continue;
    const c = Math.round(x.val * 100), q = Math.floor(c / tra.length);
    s[da] += c;
    tra.forEach((i, k) => { s[i] -= q + (k < c - q * tra.length ? 1 : 0); });
  }
  const deb = ids.filter(i => s[i] < 0).map(i => ({ i, v: -s[i] })).sort((a, b) => b.v - a.v), cre = ids.filter(i => s[i] > 0).map(i => ({ i, v: s[i] })).sort((a, b) => b.v - a.v), mov = [];
  for (let a = 0, b = 0; a < deb.length && b < cre.length;) {
    const v = Math.min(deb[a].v, cre[b].v);
    if (v >= 1) mov.push({ da: deb[a].i, a: cre[b].i, val: v / 100 });
    deb[a].v -= v; cre[b].v -= v;
    if (deb[a].v < 1) a++;
    if (cre[b].v < 1) b++;
  }
  return { saldi: Object.fromEntries(ids.map(i => [i, s[i] / 100])), mov };
}

/* Itinerario */
// Tappe scritte a mano + quelle che arrivano dalle prenotazioni.
function agenda(t, tappe, pren) {
  const out = tappe.filter(x => x.v === t.id).map(x => ({ ...x }));
  for (const p of pren) {
    if (p.v !== t.id || !p.data) continue;
    const [nome, ico, tinta] = TIPI_PREN[p.tipo] || TIPI_PREN.attivita;
    const base = { v: t.id, pren: p.id, ico, tinta, stato: p.stato === 'confermata' ? 'prenotata' : 'attesa', indirizzo: p.indirizzo, lat: p.lat, lng: p.lng, note: p.note, tipoNome: nome, codice: p.codice };
    if (p.tipo === 'hotel') {
      out.push({ ...base, id: 'p-' + p.id, data: p.data, ora: p.ora, titolo: 'Arrivo: ' + p.titolo });
      if (p.dataFine) out.push({ ...base, id: 'q-' + p.id, data: p.dataFine, ora: p.oraFine, titolo: 'Si lascia: ' + p.titolo });
    } else out.push({ ...base, id: 'p-' + p.id, data: p.data, ora: p.ora, fine: p.oraFine, titolo: p.titolo });
  }
  return out.sort((a, b) => ((a.data || '9') + (a.ora || '99')).localeCompare((b.data || '9') + (b.ora || '99')));
}
const haCoord = x => Number.isFinite(x?.lat) && Number.isFinite(x?.lng);
function km(a, b) {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const lungo = l => l.slice(1).reduce((s, x, i) => s + km(l[i], x), 0);
const kmTesto = n => n < 1 ? Math.round(n * 1000 / 10) * 10 + ' m' : n.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' km';
// Riordina solo le tappe libere: prenotazioni e pasti restano al loro orario.
function ottimizza(giorno) {
  const l = giorno.filter(haCoord), liberi = l.map((x, i) => i).filter(i => !l[i].pren && !l[i].osp && l[i].stato !== 'prenotata' && l[i].tipo !== 'ristorante' && l[i].ora);
  if (liberi.length < 2) return null;
  const prima = lungo(l), cose = liberi.map(i => l[i]);
  let best = { d: prima, p: cose };
  const prova = p => { const s = l.slice(); liberi.forEach((i, k) => { s[i] = p[k]; }); const d = lungo(s); if (d < best.d - 0.01) best = { d, p: p.slice() }; };
  if (cose.length <= 7) (function perm(a, n) { if (n === a.length) return prova(a); for (let i = n; i < a.length; i++) { [a[n], a[i]] = [a[i], a[n]]; perm(a, n + 1); [a[n], a[i]] = [a[i], a[n]]; } })(cose.slice(), 0);
  else for (let giro = 0, p = cose.slice(); giro < 4; giro++, p = best.p.slice()) for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) prova([...p.slice(0, i), ...p.slice(i, j + 1).reverse(), ...p.slice(j + 1)]);
  const orari = liberi.map(i => l[i].ora), cambi = best.p.map((x, k) => ({ id: x.id, titolo: x.titolo, da: x.ora, ora: orari[k] })).filter(c => c.da !== c.ora);
  return { prima, dopo: best.d, cambi };
}

/* Cose da ricordare: quelle scritte in «Da fare» con una data, più quelle dedotte dai biglietti */
function promemoriaDi(t, S, o = oggi()) {
  const out = [], nas = t.nascosti || {}, st = statoViaggio(t, o);
  if (st === 'passato' || st === 'archiviato') return out;
  for (const x of S.valigia) if (x.v === t.id && x.lista === 'fare' && x.scadenza) out.push({ id: 'voce-' + x.id, v: t.id, data: x.scadenza, ora: x.ora || '09:00', testo: x.nome, ico: 'lista', sez: 'valigia', fatto: !!x.fatto });
  // Un avviso automatico già passato non serve più.
  const add = (id, data, ora, testo, ico, sez) => { if (data >= o) out.push({ id: 'auto-' + id, auto: true, v: t.id, data, ora, testo, ico, sez, fatto: !!nas[id] }); };
  for (const p of S.prenotazioni) {
    if (p.v !== t.id || !p.data) continue;
    if (p.tipo === 'volo') add('ck-' + p.id, piuGiorni(p.data, -1), '10:00', 'Fai il check-in online: ' + p.titolo, 'aereo', 'biglietti');
    if (!p.ora || p.tipo === 'hotel') continue;
    const [hh, mm] = p.ora.split(':').map(Number), prima = p.tipo === 'volo' ? 3 : 1;
    // Per un volo di notte l'avviso cade il giorno prima.
    add('pr-' + p.id, hh >= prima ? p.data : piuGiorni(p.data, -1), String((hh - prima + 24) % 24).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), (p.tipo === 'volo' ? 'Vai in aeroporto: ' : 'Tra un’ora: ') + p.titolo, TIPI_PREN[p.tipo]?.[1] || 'ticket', 'biglietti');
  }
  if (st === 'futuro') {
    const v = S.valigia.filter(x => x.v === t.id && x.lista === 'valigia');
    if (!v.length || v.some(x => !x.fatto)) add('valigia', piuGiorni(t.inizio, -2), '19:00', 'Finisci la valigia', 'valigia', 'valigia');
    add('doc', piuGiorni(t.inizio, -3), '19:00', 'Controlla documenti e biglietti', 'doc', 'biglietti');
  }
  for (const d of S.documenti) if (d.scadenza && (d.v === t.id || !d.v) && d.scadenza < piuGiorni(t.fine, 180)) add('sc-' + d.id, o, '09:00', `${d.nome}: scade il ${fmt(d.scadenza, { day: 'numeric', month: 'long', year: 'numeric' })}. Controlla se basta per entrare in ${t.paese || t.destinazione}`, 'attento', 'biglietti');
  return out.sort((a, b) => (a.data + a.ora).localeCompare(b.data + b.ora));
}

/* Clima e valigia */
function climaDi(t) {
  if (t.clima) return t.clima;
  const z = PAESI[t.paese]?.[4]; if (!z) return null;
  const [min, max] = CLIMI[z][Math.floor(((data(t.inizio).getMonth() + 1) % 12) / 3)];
  return { min, max, nota: 'Valori tipici della stagione per ' + t.paese };
}
function valigiaBase(t) {
  const n = diff(t.inizio, t.fine) + 1, c = climaDi(t) || { min: 12, max: 22 }, P = PAESI[t.paese], g = Math.min(n, 8), r = [];
  const a = (cat, nome, qta = 1, perche = '') => r.push({ lista: 'valigia', cat, nome, qta, perche });
  a('documenti', UE_CARTA.includes(t.paese) ? 'Carta d’identità o passaporto' : 'Passaporto', 1, 'Serve per viaggiare in ' + (t.paese || 'questo paese'));
  a('documenti', 'Biglietti');
  a('documenti', UE_CARTA.includes(t.paese) ? 'Tessera sanitaria europea' : 'Assicurazione sanitaria', 1, 'Copre le cure all’estero');
  a('documenti', 'Carte di pagamento e un po’ di contanti');
  a('abbigliamento', 'Intimo', g + 1, n > 8 ? 'Per una settimana, poi si lava' : ''); a('abbigliamento', 'Calze', c.min > 22 ? 3 : g);
  a('abbigliamento', 'T-shirt o maglie', Math.min(g, 7)); a('abbigliamento', c.max >= 24 ? 'Pantaloncini' : 'Pantaloni', Math.max(2, Math.ceil(n / 3)));
  a('abbigliamento', 'Scarpe comode'); a('abbigliamento', 'Pigiama');
  if (c.min < 8) { a('abbigliamento', 'Giacca pesante', 1, `Minime intorno a ${c.min}°`); a('abbigliamento', 'Maglione', 2); a('accessori', 'Sciarpa, guanti e berretto', 1, 'Fa freddo la sera'); }
  else if (c.min < 18) a('abbigliamento', 'Giacca leggera o felpa', 1, `Le sere scendono a ${c.min}°`);
  if (c.max >= 26 || t.tipo === 'mare') { a('igiene', 'Crema solare'); a('accessori', 'Occhiali da sole'); a('accessori', 'Cappello'); }
  if (t.tipo === 'mare') { a('abbigliamento', 'Costume', 2); a('accessori', 'Telo mare'); a('accessori', 'Ciabatte'); }
  if (t.tipo === 'montagna' || t.tipo === 'natura') { a('abbigliamento', 'Scarponcini'); a('accessori', 'Borraccia'); a('medicinali', 'Cerotti per vesciche'); }
  if (t.tipo === 'lavoro') { a('abbigliamento', 'Abito o camicie', 2); a('tecnologia', 'Computer e alimentatore'); }
  a('igiene', 'Spazzolino e dentifricio'); a('igiene', 'Deodorante'); a('igiene', 'Shampoo e bagnoschiuma da viaggio', 1, 'Nel bagaglio a mano: massimo 100 ml');
  a('tecnologia', 'Caricabatterie telefono'); a('tecnologia', 'Power bank', 1, 'Solo nel bagaglio a mano');
  if (P && !/[CF]/.test(P[3])) a('tecnologia', `Adattatore (presa ${P[3]})`, 1, 'Le prese sono diverse dalle nostre');
  a('medicinali', 'Medicine personali'); a('medicinali', 'Antidolorifico e cerotti');
  if (P?.[4] === 'trop') a('medicinali', 'Repellente per zanzare');
  a('accessori', 'Ombrello compatto'); a('accessori', 'Borsa pieghevole');
  return r;
}
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* Calendario .ics, con avviso sul telefono */
function ics(voci) {
  const e = s => String(s || '').replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), dt = (d, o) => d.replace(/-/g, '') + 'T' + (o || '09:00').replace(':', '') + '00';
  const righe = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Voyage//IT', 'CALSCALE:GREGORIAN'];
  for (const v of voci) righe.push('BEGIN:VEVENT', 'UID:' + v.id + '@voyage', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + dt(v.data, v.ora), 'DURATION:PT30M', 'SUMMARY:' + e(v.testo), ...(v.luogo ? ['LOCATION:' + e(v.luogo)] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(v.testo), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  const enc = new TextEncoder(), piega = r => { let o = '', n = 0; for (const c of r) { const b = enc.encode(c).length; if (n + b > 73) { o += '\r\n '; n = 1; } o += c; n += b; } return o; };
  return [...righe, 'END:VCALENDAR'].map(piega).join('\r\n') + '\r\n';
}
if (typeof module !== 'undefined') module.exports = { conti, pareggio, ottimizza, lungo, periodo, quando, ics, valigiaBase, climaDi, speseDi, agenda, soldi, statoViaggio, cambio, promemoriaDi };
