// Servizi gratuiti e senza iscrizione: ricerca città e meteo (Open-Meteo), cambi (Frankfurter), posizioni (OpenStreetMap).
// Partono solo nomi di luoghi e coordinate. Senza rete l'app continua a funzionare.
async function prendi(url, ms = 9000) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } }

async function cercaCitta(q) {
  const r = await prendi('https://geocoding-api.open-meteo.com/v1/search?count=6&language=it&format=json&name=' + encodeURIComponent(q), 6000), visti = new Set();
  return (r.results || []).map(x => ({ nome: x.name, paese: ISO[x.country_code] || x.country || '', regione: x.admin1 || '', lat: x.latitude, lng: x.longitude, fuso: x.timezone || '' })).filter(x => { const k = x.nome + x.paese + x.regione; return !visti.has(k) && visti.add(k); });
}

const CIELO = c => c <= 1 ? 'sole' : c <= 48 ? 'nuvole' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'neve' : 'pioggia';
const provati = new Map(); // evita di insistere quando un servizio non risponde
const presto = (k, minuti) => { const o = Date.now(); if (o - (provati.get(k) || 0) < minuti * 6e4) return true; provati.set(k, o); return false; };
// Previsioni vere, disponibili per i prossimi 16 giorni.
async function aggiornaMeteo(t) {
  if (!haCoord(t) || !['futuro', 'corso'].includes(statoViaggio(t))) return;
  const da = t.inizio > oggi() ? t.inizio : oggi(), max = piuGiorni(oggi(), 15), a = t.fine < max ? t.fine : max;
  if (da > max || (t.meteo?.giorni && Date.now() - t.meteo.quando < 6 * 36e5) || presto('meteo' + t.id, 5)) return;
  try {
    const r = await prendi(`https://api.open-meteo.com/v1/forecast?latitude=${t.lat}&longitude=${t.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&start_date=${da}&end_date=${a}`), d = r.daily;
    const giorni = d.time.map((g, i) => ({ data: g, max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), cielo: CIELO(d.weather_code[i]), pioggia: d.precipitation_probability_max?.[i] ?? null })).filter((g, i) => d.temperature_2m_max[i] != null);
    if (giorni.length && trova('viaggi', t.id)) cambia('viaggi', t.id, { meteo: { quando: Date.now(), giorni }, fuso: t.fuso || r.timezone });
  } catch {}
}
async function aggiornaCambi() {
  const p = profilo(); if (p.tassiData === oggi() || presto('cambi', 60) || !S.viaggi.length) return;
  try { const r = await prendi('https://api.frankfurter.dev/v1/latest'), n = Object.fromEntries(VALUTE.filter(v => r.rates?.[v] > 0).map(v => [v, r.rates[v]])); if (r.base === 'EUR' && Object.keys(n).length) salvaProfilo({ tassi: { ...profilo().tassi, ...n }, tassiData: oggi() }); } catch {}
}
/* Posti: mentre si scrive cerca Photon (komoot), pensato per i suggerimenti. Nominatim si usa solo per una ricerca chiesta con un tocco, al massimo una al secondo. */
const viaDi = a => [[a.via, a.n].filter(Boolean).join(' '), a.zona, a.citta].filter((x, i, l) => x && l.indexOf(x) === i).join(', ');
// Prima i posti vicini alla destinazione. Quelli lontani solo se vicino non c'è niente.
function ordinaPosti(l, t) {
  l = l.filter(x => haCoord(x) && x.nome).map(x => ({ ...x, lontano: haCoord(t) ? km(x, t) : 0 })); const vic = l.filter(x => x.lontano < 120), visti = new Set();
  return (vic.length ? vic : l).filter(x => { const k = norm(x.nome + x.indirizzo); return !visti.has(k) && visti.add(k); }).slice(0, 5);
}
async function cercaPosti(q, t, genere) {
  const chiedi = async tag => {
    const j = await prendi(`https://photon.komoot.io/api?limit=12&q=${encodeURIComponent(haCoord(t) ? q : q + ' ' + t.destinazione)}${haCoord(t) ? `&lat=${(+t.lat).toFixed(3)}&lon=${(+t.lng).toFixed(3)}&zoom=11&location_bias_scale=0.2` : ''}${tag ? '&osm_tag=' + tag : ''}`);
    return ordinaPosti((j.features || []).map(({ properties: p, geometry: g }) => { const casa = [p.street, p.housenumber].filter(Boolean).join(' '); return { nome: p.name || casa, indirizzo: viaDi({ via: p.street || (p.type === 'street' ? p.name : ''), n: p.housenumber, zona: p.street || p.type === 'street' ? '' : p.district, citta: p.city || p.county || p.state || p.country }), lat: g.coordinates[1], lng: g.coordinates[0] }; }), t);
  };
  let l = genere ? await chiedi(genere) : []; if (!l.length || l[0].lontano >= 120) { const m = await chiedi(''); if (!l.length || (m[0] && m[0].lontano < 120)) l = m; } return l;
}
let filaPosizioni = Promise.resolve(), ultimaPosizione = 0;
function cercaMeglio(q, t) {
  const p = filaPosizioni.then(async () => {
    await new Promise(s => setTimeout(s, Math.max(0, 1100 - (Date.now() - ultimaPosizione)))); ultimaPosizione = Date.now();
    const vicino = haCoord(t) ? `&viewbox=${t.lng - .6},${t.lat + .5},${t.lng + .6},${t.lat - .5}` : '', dove = haCoord(t) ? t.destinazione : [t.destinazione, t.paese].filter(Boolean).join(', ');
    const l = await prendi(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=it${vicino}&q=${encodeURIComponent(norm(q).includes(norm(t.destinazione)) ? q : q + ', ' + dove)}`);
    return ordinaPosti((l || []).map(x => { const a = x.address || {}, via = a.road || a.pedestrian || a.footway || a.square; return { nome: x.name || [via, a.house_number].filter(Boolean).join(' ') || String(x.display_name || q).split(',')[0], indirizzo: viaDi({ via, n: a.house_number, zona: via ? '' : a.suburb || a.quarter, citta: a.city || a.town || a.village || a.municipality || a.county }), lat: +x.lat, lng: +x.lon }; }), t);
  });
  filaPosizioni = p.catch(() => {}); return p;
}
// Cerca da solo un posto già salvato. Se non lo trova lo segna, così l'app può dirlo.
async function trovaPosizione(r, id) {
  const x = trova(r, id), t = x && trova('viaggi', x.v); if (!x || !t || haCoord(x)) return;
  try {
    for (const q of [...new Set([x.indirizzo, x.titolo].filter(Boolean))]) {
      const p = (await cercaMeglio(q, t)).find(y => !haCoord(t) || y.lontano < 120), ora = trova(r, id); if (!ora || haCoord(ora)) return;
      if (p) { cambia(r, id, { lat: p.lat, lng: p.lng, indirizzo: ora.indirizzo || p.indirizzo, senzaPosto: false }); return; }
    }
    if (trova(r, id)) cambia(r, id, { senzaPosto: true });
  } catch {}
}

/* Percorsi sulle strade: servizio gratuito di FOSSGIS (OpenStreetMap), al massimo una richiesta al secondo */
const percorsi = new Map(); let filaPercorsi = Promise.resolve(), ultimoPercorso = 0;
// Restituisce subito quello che c'è: un percorso, 'attesa' oppure 'no'. Quando arriva la risposta la pagina si ridisegna.
function percorso(punti, modo) {
  const k = modo + punti.map(x => x.lng.toFixed(5) + ',' + x.lat.toFixed(5)).join(';'), c = percorsi.get(k); if (c && !(c.no && Date.now() - c.no > 60000)) return c.no ? 'no' : c.r || 'attesa';
  percorsi.set(k, {});
  filaPercorsi = filaPercorsi.then(async () => {
    await new Promise(s => setTimeout(s, Math.max(0, 1100 - (Date.now() - ultimoPercorso)))); ultimoPercorso = Date.now();
    try {
      const j = await prendi(`https://routing.openstreetmap.de/routed-${modo === 'auto' ? 'car' : 'foot'}/route/v1/driving/${k.slice(modo.length)}?overview=full&geometries=geojson&steps=false`), r = j.routes?.[0];
      if (!r?.geometry?.coordinates?.length) throw new Error('nessun percorso');
      percorsi.set(k, { r: { linea: r.geometry.coordinates.map(([a, b]) => [b, a]), km: r.distance / 1000, min: r.duration / 60, tratti: r.legs.map(l => ({ km: l.distance / 1000, min: l.duration / 60 })) } });
    } catch { percorsi.set(k, { no: Date.now() }); }
    ridisegna();
  });
  return 'attesa';
}
const tempoTesto = m => { m = Math.max(1, Math.round(m)); return m < 60 ? m + ' min' : `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 + ' min' : ''}`; };
// Dove si trova chi usa l'app: si chiede solo quando tocca un pulsante e non si salva.
let io = null;
const miaPosizione = () => new Promise((si, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => si(io = { lat: p.coords.latitude, lng: p.coords.longitude }), e => no(e.code === 1 ? 'permesso' : 'segnale'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }) : no('segnale'));
const versoUrl = (x, modo) => `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}&travelmode=${{ piedi: 'walking', auto: 'driving', mezzi: 'transit' }[modo]}`;

/* Passare un file al telefono: foglio Condividi se c'è, altrimenti si scarica */
async function consegna(file) {
  try { if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: [file] }); return true; } }
  catch (e) { if (e?.name === 'AbortError') return false; }
  const u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return true;
}
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installata = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
