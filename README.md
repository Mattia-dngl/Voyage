# Voyage

App per organizzare i viaggi: programma, valigia, biglietti, spese, informazioni utili e un assistente facoltativo. È una pagina web che si installa sul telefono e funziona anche senza internet.

## Dove stanno i dati

Solo nel telefono (o nel browser) di chi la usa. In questo repository non c'è nessun dato personale. Le foto e i PDF dei biglietti vengono copiati nella memoria dell'app e si aprono anche senza internet. Solo se condividi un viaggio con un codice, una copia del programma e dei file dei suoi biglietti va su Supabase, finché non smetti di condividere; i file in «Documenti» non partono mai. Chi cambia telefono usa **Impostazioni, Salva una copia** e poi **Riprendi una copia**.

## Il PDF del viaggio

A viaggio finito l'app propone di creare un PDF con copertina, giorni, biglietti, spese, valigia e file allegati (`js/ricordo.js`, con pdf-lib). Si crea nel telefono. Dopo averlo salvato si può eliminare il viaggio: si libera spazio anche su Supabase, perché il codice condiviso viene chiuso.

## Installarla

- **iPhone:** apri l'indirizzo con Safari, tocca Condividi, poi «Aggiungi alla schermata Home». Usa sempre l'app dalla sua icona.
- **Android e computer:** dal menu del browser scegli «Installa app».

## Servizi esterni

| Servizio | A cosa serve | Cosa riceve |
| --- | --- | --- |
| Open-Meteo | ricerca città e meteo | nome della città, posizione, date |
| Frankfurter | cambi | niente |
| Supabase (progetto voyage) | condividere un programma con un codice, solo se lo chiedi | giorni, orari, titoli, posti, foto e PDF dei biglietti; mai note, codici, prezzi e «Documenti» |
| Photon di komoot (photon.komoot.io) | trovare un posto mentre scrivi il nome | il nome scritto e la posizione della destinazione |
| FOSSGIS (routing.openstreetmap.de) | percorso tra le tappe e da dove sei | posizione delle tappe e, solo con «Come ci arrivo», la tua |
| OpenStreetMap (mappe e Nominatim) | mappa e posizione dei luoghi | nome o indirizzo del luogo, zona vista |
| OpenRouter (gratis) e il modello che risponde, oppure Anthropic o OpenAI, solo se attivato | assistente | domanda e dati del viaggio, senza codici, telefoni, note e file |

L'assistente è una chat dentro l'app. Senza chiave la domanda resta nella conversazione e parte da sola appena si attiva. «Attiva gratis» apre OpenRouter, dove chi usa l'app entra con il suo account e autorizza Voyage (OAuth PKCE): si usano solo modelli gratuiti, fino a 50 richieste al giorno. In alternativa si può incollare una chiave Claude (`sk-ant-`) o ChatGPT (`sk-`), a pagamento. La chiave resta nel telefono, non entra nelle copie e non va mai scritta nel codice. Il modello si cambia in `js/ai-rete.js`.

## Modificarla

HTML, CSS e JavaScript senza compilazione. Dopo ogni modifica lancia `node strumenti/versione.mjs`, che aggiorna la versione in `sw.js`: senza questo passo i telefoni continuano a usare la versione vecchia. Per provarla in locale basta un server statico, per esempio `python3 -m http.server`.

In `prove/` ci sono le prove automatiche con Playwright, che usano servizi finti (i percorsi in cima ai file vanno adattati).

## Licenze di terzi

Leaflet, PDF.js, Figtree e la libreria di Anthropic in `licenze/`; icone Lucide (ISC). Mappe © OpenStreetMap contributors.

Quando esce una versione nuova l'app la scarica e mostra in alto il pulsante **Aggiorna**. I dati nel telefono non cambiano.
