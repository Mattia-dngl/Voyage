// Mappa con le strade (Leaflet e OpenStreetMap). Il riquadro resta lo stesso quando la pagina si ridisegna.
const COLORI = ['#3d7255', '#2f6fb3', '#b0692a', '#7a5bb0', '#b34c62', '#2b7f86', '#80702a', '#556078'];
let mappaL = null, mappaBox = null, mappaStrati = null, mappaChiave = '', mappaVista = '', mappaSegni = {};
const mappaTappe = () => h`<div class="mappa-box"><div class="mappa" id="posto-mappa"></div><button class="tondo mira" data-a="doveSono" aria-label="Dove sono">${ico('mira')}</button></div>`;
// d: { punti, linee: [{ l, tipo }], sel, io, centro }. tipo: 'strada' (percorso vero) o 'circa' (in linea d'aria).
function accendiMappa(posto, d) {
  const p = d.punti;
  if (!mappaBox) {
    mappaBox = document.createElement('div'); mappaBox.className = 'mappa-l'; posto.append(mappaBox);
    mappaL = L.map(mappaBox, { zoomControl: false, attributionControl: true }); mappaL.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'topright', zoomInTitle: 'Ingrandisci', zoomOutTitle: 'Riduci' }).addTo(mappaL);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">Percorsi FOSSGIS</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Correggi la mappa</a>' }).addTo(mappaL);
    mappaStrati = L.layerGroup().addTo(mappaL);
  } else posto.append(mappaBox);
  mappaL.invalidateSize();
  const k = JSON.stringify([p.map(x => [x.id, x.lat, x.lng, x.n, x.titolo, x.sotto, x.spento]), d.linee.map(x => [x.tipo, x.l.length, x.l[0], x.l.at(-1)]), d.sel, d.io]);
  if (k !== mappaChiave) {
    mappaChiave = k; mappaStrati.clearLayers(); mappaSegni = {};
    for (const { l, tipo } of d.linee) {
      if (tipo === 'strada') L.polyline(l, { color: '#fff', weight: 9, opacity: .95, interactive: false }).addTo(mappaStrati);
      L.polyline(l, { color: d.verso ? COLORI[1] : COLORI[0], weight: tipo === 'strada' ? 5 : 4, opacity: tipo === 'strada' ? 1 : .7, dashArray: tipo === 'strada' ? null : '2 9', interactive: false }).addTo(mappaStrati);
    }
    if (d.io) L.marker([d.io.lat, d.io.lng], { icon: L.divIcon({ className: 'io', html: '<i></i>', iconSize: [26, 26], iconAnchor: [13, 13] }), title: 'Tu sei qui', alt: 'Tu sei qui', interactive: false, keyboard: false }).addTo(mappaStrati);
    for (const x of p) mappaSegni[x.id] = L.marker([x.lat, x.lng], { icon: L.divIcon({ className: `punto ${x.id === d.sel ? 'scelto' : ''} ${x.spento ? 'spento' : ''}`, html: `<i style="background:${x.colore}">${esc(x.n)}</i>`, iconSize: [44, 44], iconAnchor: [22, 22] }), title: x.titolo, alt: `${x.n}. ${x.titolo}`, keyboard: true, zIndexOffset: x.id === d.sel ? 1000 : 0 }).on('click', () => { locale.sel = x.id; ridisegna(); }).addTo(mappaStrati);
  }
  // Si inquadra di nuovo solo quando cambia quello che si guarda, così chi sposta la mappa non la vede saltare.
  const v = JSON.stringify([p.map(x => [x.id, x.lat, x.lng]), d.vista, d.centro]); if (v === mappaVista) return; mappaVista = v;
  // I punti molto lontani, come un aeroporto, restano fuori se ne rimangono almeno due vicini.
  const med = a => [...a].sort((u, w) => u - w)[a.length >> 1], c = p.length ? { lat: med(p.map(x => x.lat)), lng: med(p.map(x => x.lng)) } : null, vic = p.filter(x => km(x, c) < Math.max(6, 4 * med(p.map(y => km(y, c)))));
  const base = d.inquadra || (vic.length > 1 ? vic : p);
  if (base.length > 1) mappaL.fitBounds(base.map(x => [x.lat, x.lng]), { padding: [44, 44], maxZoom: 17, animate: false }); else if (base.length) mappaL.setView([base[0].lat, base[0].lng], 15, { animate: false }); else if (d.centro) mappaL.setView(d.centro, 12, { animate: false }); else mappaL.setView([42, 12.5], 4, { animate: false });
}
