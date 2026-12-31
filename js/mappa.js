// Mappa con le strade (Leaflet e OpenStreetMap). Il riquadro resta lo stesso quando la pagina si ridisegna.
const COLORI = ['#3d7255', '#2f6fb3', '#b0692a', '#7a5bb0', '#b34c62', '#2b7f86', '#80702a', '#556078'];
let mappaL = null, mappaBox = null, mappaStrati = null, mappaChiave = '';
const mappaTappe = () => h`<div class="mappa" id="posto-mappa"></div>`;
function accendiMappa(posto, punti, perc, centro) {
  const p = punti.filter(haCoord);
  if (!mappaBox) {
    mappaBox = document.createElement('div'); mappaBox.className = 'mappa-l'; posto.append(mappaBox);
    mappaL = L.map(mappaBox, { zoomControl: false, attributionControl: true }); mappaL.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'topright', zoomInTitle: 'Ingrandisci', zoomOutTitle: 'Riduci' }).addTo(mappaL);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>' }).addTo(mappaL);
    mappaStrati = L.layerGroup().addTo(mappaL);
  } else posto.append(mappaBox);
  const k = JSON.stringify([p.map(x => [x.id, x.lat, x.lng, x.n, x.titolo, x.sotto]), centro]);
  if (k !== mappaChiave) {
    mappaChiave = k; mappaStrati.clearLayers();
    perc.forEach(l => { const r = l.filter(haCoord); if (r.length > 1) L.polyline(r.map(x => [x.lat, x.lng]), { color: r[0].colore, weight: 4, opacity: .75, dashArray: '2 9' }).addTo(mappaStrati); });
    for (const x of p) L.marker([x.lat, x.lng], { icon: L.divIcon({ className: 'punto', html: `<i style="background:${x.colore}">${esc(x.n)}</i>`, iconSize: [44, 44], iconAnchor: [22, 22] }), title: x.titolo, alt: x.titolo, keyboard: true })
      .bindPopup(String(h`<b>${x.titolo}</b><small>${x.sotto}</small><a class="btn chiaro mini" href="${mappaUrl(x)}" target="_blank" rel="noopener">${ico('percorso')}Portami qui</a>`), { offset: [0, -8] }).addTo(mappaStrati);
    // L'inquadratura ignora i punti molto lontani, come un aeroporto, se ne restano almeno due vicini.
    const med = a => [...a].sort((u, v) => u - v)[a.length >> 1], c = p.length ? { lat: med(p.map(x => x.lat)), lng: med(p.map(x => x.lng)) } : null, vic = p.filter(x => km(x, c) < Math.max(6, 4 * med(p.map(y => km(y, c))))), base = vic.length > 1 ? vic : p;
    mappaL.invalidateSize();
    if (base.length > 1) mappaL.fitBounds(base.map(x => [x.lat, x.lng]), { padding: [44, 44], maxZoom: 16, animate: false }); else if (base.length) mappaL.setView([base[0].lat, base[0].lng], 15, { animate: false }); else if (centro) mappaL.setView(centro, 12, { animate: false }); else mappaL.setView([42, 12.5], 4, { animate: false });
  } else mappaL.invalidateSize();
}
