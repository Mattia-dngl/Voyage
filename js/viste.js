// Schermate generali: i tuoi viaggi, impostazioni.
const prossimo = () => { const l = ordinati(); return l.find(t => statoViaggio(t) === 'corso') || l.find(t => statoViaggio(t) === 'futuro'); };
const tagStato = t => h`<span class="tag ${statoViaggio(t)}">${quando(t)}</span>`;
const cardViaggio = t => h`<article class="card viaggio"><a href="#v-${t.id}" class="copri" aria-label="Apri ${t.nome}"></a><div class="foto"><img src="${fotoDi(t)}" alt="" loading="lazy">${tagStato(t)}</div><div class="dentro"><h3>${t.nome}</h3><p class="riga">${ico('cal')}${periodo(t.inizio, t.fine)}</p></div></article>`;
const VISTE = {};
const guidaInstalla = () => iOS
  ? h`<ol class="passi"><li><i>1</i><span>Apri questa pagina con <b>Safari</b> e tocca ${ico('condividi')} <b>Condividi</b>.</span></li><li><i>2</i><span>Scorri e tocca <b>Aggiungi alla schermata Home</b>.</span></li><li><i>3</i><span>Chiudi Safari e apri <b>Voyage</b> dalla sua icona.</span></li></ol>`
  : h`<ol class="passi"><li><i>1</i><span>Apri il menu del browser (di solito i tre puntini).</span></li><li><i>2</i><span>Tocca <b>Installa app</b> o <b>Aggiungi a schermata Home</b>.</span></li><li><i>3</i><span>Apri <b>Voyage</b> dalla sua icona.</span></li></ol>`;
// Su iPhone i dati di Safari e quelli dell'icona sono separati, e Safari può cancellarli: meglio installarla prima di cominciare.
const daInstallare = () => iOS && !installata() && !S.viaggi.length && !locale.nelBrowser;

VISTE.home = () => {
  if (daInstallare()) return h`<section class="card pad benvenuto"><img src="icone/icona-192.png" alt="" width="84" height="84"><h1>Prima mettila sul telefono</h1><p>Bastano tre tocchi. Così Voyage si apre come un’app e i tuoi viaggi non si perdono.</p>${guidaInstalla()}<button class="btn chiaro" data-a="haCodice">${ico('persone')}Ho un codice</button><button class="btn testo" data-a="usaBrowser">Continua senza installarla</button></section>`;
  if (!S.viaggi.length) return h`<section class="eroe primo"><div class="testo"><h1>Dove vai di bello?</h1><p>Dimmi la città e le date. Al resto pensiamo un passo alla volta.</p><button class="btn verde grosso" data-a="apri" data-f="viaggio">${ico('piu')}Crea un viaggio</button></div><img src="img/santorini.jpg" alt=""></section><button class="btn chiaro centra" data-a="haCodice">${ico('persone')}Ho un codice</button><button class="btn testo centra" data-a="ripristina">Hai già una copia salvata? Riprendila da qui</button>`;
  const l = ordinati(), st = s => l.filter(t => statoViaggio(t) === s), p = prossimo(), altri = [...st('corso'), ...st('futuro')].filter(t => t !== p), pas = st('passato').reverse(), arc = st('archiviato');
  return h`<div class="testata"><h1>I tuoi viaggi</h1><button class="btn verde" data-a="apri" data-f="viaggio">${ico('piu')}Nuovo viaggio</button></div>
  ${avvisoCopia()}
  ${p ? h`<a class="grande-v" href="#v-${p.id}"><img src="${fotoDi(p)}" alt=""><span class="velo"></span><span class="gv">${tagStato(p)}<b>${p.nome}</b><small>${ico('cal')}${periodo(p.inizio, p.fine)}</small></span><span class="btn chiaro">Apri${ico('freccia')}</span></a>` : h`<p class="muto">Nessuna partenza in vista.</p>`}
  ${(x => x ? h`<div class="consiglio">${ico('archivio')}<p><b>«${x.nome}» è finito.</b> Tienilo in un PDF, poi puoi liberare spazio.</p><a class="btn verde mini" href="#v-${x.id}">Guarda</a></div>` : '')(pas.find(t => !t.ricordo))}
  ${altri.length ? h`<section><div class="titolo"><h2>Più avanti</h2></div><div class="griglia g3">${altri.map(cardViaggio)}</div></section>` : ''}
  ${pas.length ? h`<section><div class="titolo"><h2>Già fatti</h2></div><div class="griglia g3">${pas.map(cardViaggio)}</div></section>` : ''}
  ${arc.length ? h`<details class="piega" data-apri="arch" ${locale.aperti.has('arch') && new Html('open')}><summary>${ico('archivio')}Archiviati (${arc.length})${ico('giu')}</summary><div class="griglia g3">${arc.map(cardViaggio)}</div></details>` : ''}
  <button class="btn testo centra" data-a="haCodice">${ico('persone')}Ho un codice</button>`;
};
// I dati stanno solo nel telefono: ogni tanto conviene ricordare di farne una copia.
function avvisoCopia() {
  const p = profilo(), n = RACCOLTE.reduce((s, r) => s + S[r].length, 0); if (n < 12 || (p.copia && diff(p.copia, oggi()) < 30) || (p.copiaPoi && p.copiaPoi > oggi())) return '';
  return h`<div class="consiglio">${ico('archivio')}<p><b>Fai una copia dei tuoi viaggi.</b> Sono solo in questo telefono: se lo perdi, con la copia li ritrovi.</p><button class="btn verde mini" data-a="copiaDati">Salva la copia</button><button class="btn testo mini" data-a="copiaPoi">Più tardi</button></div>`;
}
const pesoTesto = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' MB';
VISTE.impostazioni = () => {
  const p = profilo(), f = [...S.prenotazioni, ...S.documenti].flatMap(x => x.file || []), k = chiaveAI();
  return h`<h1>Impostazioni</h1><div class="griglia g2 alto">
  <div class="card pad"><h2>I tuoi dati</h2><p class="muto">Viaggi, foto e PDF stanno solo in questo telefono. Se condividi un viaggio con un codice, una copia del programma e dei file dei biglietti va su Supabase finché non smetti. I file in «Documenti» non partono mai. ${f.length ? `Hai ${plurale(f.length, 'file', 'file')}, ${pesoTesto(f.reduce((s, x) => s + (x.peso || 0), 0))} in tutto.` : ''}</p><p class="muto">${p.copia ? 'Ultima copia: ' + fmt(p.copia, { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Non hai ancora fatto una copia.'}</p><div class="menu"><button data-a="copiaDati">${ico('carica')}<span>Salva una copia<small>Un file da tenere in File o iCloud</small></span></button><button data-a="ripristina">${ico('ripristina')}<span>Riprendi una copia<small>Per un telefono nuovo</small></span></button></div></div>
  <div class="card pad"><h2>Assistente</h2><p class="muto">${k ? `Attivo: ${nomeAI()}. Risponde qui, in chat.` : 'È gratis. Lo attivi una volta e ti risponde sempre qui, in chat.'}</p><button class="btn chiaro" data-a="apri" data-f="chiave">${ico(k ? 'matita' : 'stelle')}${k ? 'Cambia o spegni' : 'Attiva gratis'}</button></div>
  <div class="card pad"><h2>Preferenze</h2><dl class="dati"><div><dt>Moneta</dt><dd>${p.valuta}</dd></div><div><dt>Come ti piace viaggiare</dt><dd>${p.preferenze || 'Non l’hai ancora scritto'}</dd></div></dl><button class="btn chiaro" data-a="apri" data-f="profilo">${ico('matita')}Modifica</button></div>
  <div class="card pad"><h2>Aggiornamenti</h2><p class="muto">Quando c’è una versione nuova compare in alto il tasto Aggiorna.</p><button class="btn chiaro" data-a="cercaNovita">${ico('ricarica')}Controlla adesso</button></div>
  ${installata() ? '' : h`<div class="card pad"><h2>Metti Voyage nella schermata Home</h2>${guidaInstalla()}${iOS && S.viaggi.length ? h`<p class="nota">Prima salva una copia: l’app con l’icona parte vuota e la riprendi da lì.</p>` : ''}</div>`}</div>
  <p class="nota">Città e meteo: Open-Meteo e GeoNames. Cambi: Frankfurter. Mappe e luoghi: © OpenStreetMap contributors. Ricerca dei posti: Photon di komoot. Percorsi: FOSSGIS, che riceve anche la tua posizione se tocchi «Come ci arrivo». A questi servizi arrivano solo nomi di luoghi e posizioni, mai i tuoi documenti.</p>`;
};
