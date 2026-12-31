// Dati fissi dell'app: categorie, foto, paesi.
const FOTO = {
  parigi: 'Parigi', tramonto: 'Lungosenna', santorini: 'Cupole blu', santorini2: 'Baia al tramonto', maldive: 'Spiaggia tropicale',
  atene: 'Tempio antico', borgo: 'Borgo sul mare', treno: 'Treno sulla costa', ala: 'Sopra le nuvole', louvre: 'Piramide', bistrot: 'Bistrot', hotel: 'Facciata hotel'
};
const TIPI_VIAGGIO = { citta: 'Città', mare: 'Mare', montagna: 'Montagna', natura: 'Natura', lavoro: 'Lavoro', tour: 'Tour a tappe' };
const CAT_SPESA = {
  trasporti: ['Trasporti', 'aereo', 'cielo'], alloggi: ['Alloggi', 'letto', 'salvia'], cibo: ['Cibo', 'cibo', 'sabbia'],
  attivita: ['Attività', 'ticket', 'lilla'], shopping: ['Shopping', 'borsa', 'pesca'], altro: ['Altro', 'altro', 'grigio']
};
// nome, icona, colore, categoria di spesa
const TIPI_PREN = {
  volo: ['Volo', 'aereo', 'cielo', 'trasporti'], treno: ['Treno', 'treno', 'salvia', 'trasporti'], hotel: ['Hotel o casa', 'letto', 'sabbia', 'alloggi'],
  ristorante: ['Ristorante', 'cibo', 'pesca', 'cibo'], museo: ['Museo o evento', 'ticket', 'lilla', 'attivita'], bus: ['Autobus', 'bus', 'salvia', 'trasporti'],
  nave: ['Traghetto', 'nave', 'cielo', 'trasporti'], auto: ['Auto', 'auto', 'grigio', 'trasporti'], attivita: ['Altro', 'altro', 'grigio', 'attivita']
};
const VIAGGIANO = ['volo', 'treno', 'bus', 'nave'];
const TIPI_TAPPA = {
  attrazione: ['Attrazione', 'museo', 'salvia'], ristorante: ['Ristorante', 'cibo', 'sabbia'], esperienza: ['Esperienza', 'stella', 'lilla'],
  spostamento: ['Spostamento', 'percorso', 'cielo'], relax: ['Relax', 'caffe', 'pesca'], shopping: ['Shopping', 'borsa', 'pesca'], altro: ['Altro', 'pin', 'grigio']
};
const CAT_VALIGIA = {
  documenti: ['Documenti', 'doc', 'cielo'], abbigliamento: ['Abbigliamento', 'maglia', 'sabbia'], igiene: ['Igiene', 'sapone', 'pesca'],
  tecnologia: ['Tecnologia', 'presa', 'grigio'], medicinali: ['Medicinali', 'pillola', 'salvia'], accessori: ['Accessori', 'occhiali', 'lilla']
};
const LISTE = { valigia: 'In valigia', fare: 'Da fare' };
const VALUTE = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'MVR', 'THB', 'AED', 'MAD', 'TRY', 'CZK', 'HUF', 'PLN', 'SEK', 'NOK', 'DKK', 'ISK', 'CAD', 'AUD', 'MXN', 'IDR', 'EGP', 'BRL', 'ZAR', 'VND', 'KRW', 'CNY', 'INR'];
// Quante unità di valuta per 1 euro. Indicativi: si aggiornano o si correggono dal profilo.
const TASSI_BASE = { EUR: 1, USD: 1.15, GBP: 0.87, CHF: 0.93, JPY: 175, MVR: 17.7, THB: 37.5, AED: 4.2, MAD: 10.6, TRY: 48, CZK: 24.5, HUF: 390, PLN: 4.25, SEK: 11, NOK: 11.7, DKK: 7.46, ISK: 145, CAD: 1.6, AUD: 1.75, MXN: 21, IDR: 19000, EGP: 55, BRL: 6.2, ZAR: 20, VND: 30000, KRW: 1650, CNY: 8.2, INR: 102 };

// nome: [valuta, fuso, emergenze, presa, clima, lat, lng]. clima: med, cont, nord, trop, des, sud
const UE = [['Emergenza unica', '112']];
const PAESI = {
  'Italia': ['EUR', 'Europe/Rome', UE, 'C, F, L', 'med', 41.9, 12.5],
  'Francia': ['EUR', 'Europe/Paris', [['Emergenza unica', '112'], ['Ambulanza (SAMU)', '15'], ['Polizia', '17'], ['Vigili del fuoco', '18']], 'C, E', 'cont', 48.86, 2.35],
  'Grecia': ['EUR', 'Europe/Athens', [['Emergenza unica', '112'], ['Ambulanza', '166'], ['Polizia', '100'], ['Vigili del fuoco', '199']], 'C, F', 'med', 37.98, 23.73],
  'Maldive': ['MVR', 'Indian/Maldives', [['Polizia', '119'], ['Ambulanza', '102'], ['Vigili del fuoco', '118']], 'C, D, G, J, K, L', 'trop', 4.18, 73.51],
  'Spagna': ['EUR', 'Europe/Madrid', UE, 'C, F', 'med', 40.42, -3.7],
  'Portogallo': ['EUR', 'Europe/Lisbon', UE, 'C, F', 'med', 38.72, -9.14],
  'Germania': ['EUR', 'Europe/Berlin', [['Emergenza unica', '112'], ['Polizia', '110']], 'C, F', 'cont', 52.52, 13.4],
  'Austria': ['EUR', 'Europe/Vienna', [['Emergenza unica', '112'], ['Ambulanza', '144'], ['Polizia', '133']], 'C, F', 'cont', 48.21, 16.37],
  'Svizzera': ['CHF', 'Europe/Zurich', [['Emergenza unica', '112'], ['Ambulanza', '144'], ['Polizia', '117']], 'C, J', 'cont', 46.95, 7.45],
  'Paesi Bassi': ['EUR', 'Europe/Amsterdam', UE, 'C, F', 'cont', 52.37, 4.9],
  'Belgio': ['EUR', 'Europe/Brussels', UE, 'C, E', 'cont', 50.85, 4.35],
  'Regno Unito': ['GBP', 'Europe/London', [['Emergenza', '999'], ['Emergenza (alternativo)', '112']], 'G', 'cont', 51.51, -0.13],
  'Irlanda': ['EUR', 'Europe/Dublin', [['Emergenza', '112'], ['Emergenza (alternativo)', '999']], 'G', 'cont', 53.35, -6.26],
  'Croazia': ['EUR', 'Europe/Zagreb', UE, 'C, F', 'med', 45.81, 15.98],
  'Repubblica Ceca': ['CZK', 'Europe/Prague', UE, 'C, E', 'cont', 50.08, 14.44],
  'Ungheria': ['HUF', 'Europe/Budapest', UE, 'C, F', 'cont', 47.5, 19.04],
  'Polonia': ['PLN', 'Europe/Warsaw', UE, 'C, E', 'cont', 52.23, 21.01],
  'Danimarca': ['DKK', 'Europe/Copenhagen', UE, 'C, F, K', 'nord', 55.68, 12.57],
  'Svezia': ['SEK', 'Europe/Stockholm', UE, 'C, F', 'nord', 59.33, 18.07],
  'Norvegia': ['NOK', 'Europe/Oslo', [['Ambulanza', '113'], ['Polizia', '112'], ['Vigili del fuoco', '110']], 'C, F', 'nord', 59.91, 10.75],
  'Finlandia': ['EUR', 'Europe/Helsinki', UE, 'C, F', 'nord', 60.17, 24.94],
  'Islanda': ['ISK', 'Atlantic/Reykjavik', UE, 'C, F', 'nord', 64.15, -21.94],
  'Turchia': ['TRY', 'Europe/Istanbul', UE, 'C, F', 'med', 41.01, 28.98],
  'Marocco': ['MAD', 'Africa/Casablanca', [['Polizia (città)', '19'], ['Ambulanza e pompieri', '15'], ['Gendarmeria', '177']], 'C, E', 'des', 31.63, -7.99],
  'Egitto': ['EGP', 'Africa/Cairo', [['Polizia', '122'], ['Ambulanza', '123'], ['Polizia turistica', '126']], 'C, F', 'des', 30.04, 31.24],
  'Emirati Arabi Uniti': ['AED', 'Asia/Dubai', [['Polizia', '999'], ['Ambulanza', '998'], ['Vigili del fuoco', '997']], 'G', 'des', 25.2, 55.27],
  'Stati Uniti': ['USD', 'America/New_York', [['Emergenza', '911']], 'A, B', 'cont', 40.71, -74.01],
  'Canada': ['CAD', 'America/Toronto', [['Emergenza', '911']], 'A, B', 'nord', 43.65, -79.38],
  'Messico': ['MXN', 'America/Mexico_City', [['Emergenza', '911']], 'A, B', 'trop', 19.43, -99.13],
  'Brasile': ['BRL', 'America/Sao_Paulo', [['Polizia', '190'], ['Ambulanza', '192'], ['Vigili del fuoco', '193']], 'C, N', 'trop', -22.91, -43.17],
  'Giappone': ['JPY', 'Asia/Tokyo', [['Polizia', '110'], ['Ambulanza e pompieri', '119']], 'A, B', 'cont', 35.68, 139.69],
  'Corea del Sud': ['KRW', 'Asia/Seoul', [['Polizia', '112'], ['Ambulanza e pompieri', '119']], 'C, F', 'cont', 37.57, 126.98],
  'Thailandia': ['THB', 'Asia/Bangkok', [['Polizia', '191'], ['Ambulanza', '1669'], ['Polizia turistica', '1155']], 'A, B, C, O', 'trop', 13.76, 100.5],
  'Indonesia': ['IDR', 'Asia/Jakarta', [['Emergenza', '112'], ['Polizia', '110'], ['Ambulanza', '118']], 'C, F', 'trop', -8.65, 115.22],
  'Vietnam': ['VND', 'Asia/Ho_Chi_Minh', [['Polizia', '113'], ['Vigili del fuoco', '114'], ['Ambulanza', '115']], 'A, C', 'trop', 21.03, 105.85],
  'Australia': ['AUD', 'Australia/Sydney', [['Emergenza', '000']], 'I', 'sud', -33.87, 151.21],
  'Sudafrica': ['ZAR', 'Africa/Johannesburg', [['Emergenza da cellulare', '112'], ['Polizia', '10111'], ['Ambulanza', '10177']], 'C, M, N', 'sud', -33.92, 18.42]
};
const ISO = { IT: 'Italia', FR: 'Francia', GR: 'Grecia', MV: 'Maldive', ES: 'Spagna', PT: 'Portogallo', DE: 'Germania', AT: 'Austria', CH: 'Svizzera', NL: 'Paesi Bassi', BE: 'Belgio', GB: 'Regno Unito', IE: 'Irlanda', HR: 'Croazia', CZ: 'Repubblica Ceca', HU: 'Ungheria', PL: 'Polonia', DK: 'Danimarca', SE: 'Svezia', NO: 'Norvegia', FI: 'Finlandia', IS: 'Islanda', TR: 'Turchia', MA: 'Marocco', EG: 'Egitto', AE: 'Emirati Arabi Uniti', US: 'Stati Uniti', CA: 'Canada', MX: 'Messico', BR: 'Brasile', JP: 'Giappone', KR: 'Corea del Sud', TH: 'Thailandia', ID: 'Indonesia', VN: 'Vietnam', AU: 'Australia', ZA: 'Sudafrica' };
const UE_CARTA = ['Italia', 'Francia', 'Grecia', 'Spagna', 'Portogallo', 'Germania', 'Austria', 'Svizzera', 'Paesi Bassi', 'Belgio', 'Croazia', 'Repubblica Ceca', 'Ungheria', 'Polonia', 'Danimarca', 'Svezia', 'Norvegia', 'Finlandia', 'Islanda', 'Irlanda'];
// Temperature tipiche (min, max) per stagione: inverno, primavera, estate, autunno. Solo orientative.
const CLIMI = { med: [[5, 13], [11, 20], [20, 31], [14, 23]], cont: [[0, 6], [7, 16], [15, 26], [8, 15]], nord: [[-6, 0], [1, 10], [11, 20], [3, 9]], trop: [[24, 31], [25, 32], [25, 32], [24, 31]], des: [[9, 20], [16, 29], [26, 40], [19, 31]], sud: [[17, 26], [12, 21], [8, 17], [12, 21]] };

// Capisce da solo categoria e tipo dalle parole, così non serve sceglierli a mano.
const PAROLE_VALIGIA = [
  ['documenti', /passaport|identit|bigliett|patente|assicuraz|tessera|contant|carta di|carte di|document|visto|soldi/],
  ['medicinali', /medicin|farmac|cerott|pillol|antidolor|tachipirin|zanzar|vitamin|collirio|disinfett|inalator/],
  ['igiene', /spazzolin|dentifric|shampoo|sapone|bagnoschium|deodorant|crema|rasoi|trucc|profum|pettin|spazzola|assorbent|fazzolett|lenti|balsamo|struccant/],
  ['tecnologia', /caric|cavo|cavett|power|cuffi|auricolar|telefon|computer|tablet|ipad|macchina fotograf|fotocamer|adattator|batteri|kindle|console|portatile/],
  ['abbigliamento', /magli|t-shirt|tshirt|pantalon|jeans|calz|scarp|mutand|intimo|reggisen|felp|giacc|giubb|cappott|vestit|gonn|camici|pigiam|costum|sandal|ciabatt|cintur|abito|short|canott|stival/]
];
const PAROLE_TAPPA = [
  ['ristorante', /pranzo|cena|colazion|brunch|aperitiv|ristorant|trattori|pizz|bistrot|mangiar|gelat|osteria|\bbar\b|caff/],
  ['spostamento', /aeroport|stazion|treno|metro\b|taxi|navetta|trasferiment|noleggi/],
  ['relax', /spiaggi|mare|terme|\bspa\b|relax|parco|piscin/], ['shopping', /shopping|mercat|negoz|outlet/],
  ['esperienza', /\btour\b(?! eiffel)|gita|escursion|lezion|concert|spettacol|crocier|battell|barca|snorkel/],
  ['attrazione', /muse|chies|cattedral|duomo|torre|tour eiffel|castell|palazz|piazza|galleria|monument|tempio|acropoli|basilic|ponte/]
];
const indovina = (l, s, altro) => l.find(([, r]) => r.test(norm(s)))?.[0] || altro;
const COPERTINE = { Francia: 'tramonto', Grecia: 'santorini', Maldive: 'maldive', Thailandia: 'maldive', Indonesia: 'maldive', Messico: 'maldive', Italia: 'borgo', Croazia: 'borgo', Spagna: 'santorini2', Portogallo: 'treno' };
const copertina = (citta, paese) => /parigi|paris/i.test(citta) ? 'parigi' : /atene/i.test(citta) ? 'atene' : COPERTINE[paese] || 'ala';
