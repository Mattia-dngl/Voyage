// Collegamento all'assistente: gratis con OpenRouter (chiave sk-or-, si ottiene con un tocco), oppure Claude (sk-ant-) o ChatGPT (sk-). Facoltativo.
// La chiave è di chi usa l'app, sta solo nel suo telefono e viaggia solo verso il servizio scelto.
const MODELLO = { claude: 'claude-opus-5-6', openai: 'gpt-5.4-mini', gratis: [ // solo modelli che non costano niente, al massimo tre per riga: se una riga non dà una risposta intera si passa alla successiva
  ['nvidia/nemotron-3.5-super-vl:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'nvidia/nemotron-3.5-lightning:free'],
  ['nvidia/nemotron-3-ultra-550b-a55b:free', 'particle-ai/particle-1:free', 'z-ai/glm-5.3:free'],
  ['openrouter/free']] };
const fornitore = (k = chiaveAI()) => k.startsWith('sk-or-') ? 'gratis' : k.startsWith('sk-ant-') ? 'claude' : 'openai';
const nomeAI = () => ({ claude: 'Claude', openai: 'ChatGPT', gratis: 'AI gratuita' })[chiaveAI() ? fornitore() : 'gratis'];
const ERR_AI = { chiave: 'La chiave non è più valida. Cambiala in Impostazioni.', credito: 'Il credito è finito. Ricaricalo sul sito dove hai creato la chiave e riprova.', troppe: 'Troppe domande di fila. Aspetta un minuto e riprova.', rete: 'Non riesco a collegarmi. Guarda se hai internet e riprova.', modello: 'La tua chiave non può usare questo modello. Controlla il tuo account.', giorno: 'Per oggi le domande gratis sono finite. Riprova domani.', occupata: 'In questo momento l’AI gratis è molto richiesta. Riprova tra un minuto.', privacy: 'Il tuo account OpenRouter blocca i modelli gratis. Apri openrouter.ai/settings/privacy, consenti i modelli gratuiti e riprova.', vuota: 'L’AI gratis non è riuscita a finire la risposta. La domanda è ancora qui: tocca di nuovo Invia.', rifiuto: 'A questa domanda non posso rispondere. Prova a scriverla in un altro modo.' };
const errAI = e => ERR_AI[e?.codice] || 'Qualcosa è andato storto. Riprova.';
const guasto = codice => Object.assign(new Error(codice), { codice });
const interrotto = () => Object.assign(new Error('interrotto'), { name: 'AbortError' });

/* Claude, con la libreria ufficiale di Anthropic */
let sdkP = null;
const sdk = () => sdkP ??= import(new URL('lib/anthropic.min.mjs', document.baseURI).href).then(m => m.default, e => { sdkP = null; throw e; });
const clienteClaude = async (k = chiaveAI()) => { const Anthropic = await sdk(); return [new Anthropic({ apiKey: k, dangerouslyAllowBrowser: true }), Anthropic]; };
function erroreClaude(e, A) {
  if (e instanceof A.APIUserAbortError) return interrotto();
  if (e instanceof A.AuthenticationError) return guasto('chiave');
  if (e instanceof A.PermissionDeniedError || e instanceof A.NotFoundError) return guasto('modello');
  if (e instanceof A.RateLimitError) return guasto('troppe');
  if (e instanceof A.APIConnectionError) return guasto('rete');
  if (e instanceof A.APIError) return guasto(e.status === 402 || /credit balance/i.test(e.message) ? 'credito' : e.status === 529 ? 'troppe' : 'altro');
  return e;
}
async function giroClaude({ istruzioni, input, strumenti: st, suTesto, segnale, forza }) {
  const [c, A] = await clienteClaude(), fonti = [], messages = [...input]; let testo = '', contenitore, stop = '';
  const usati = forza ? st.filter(s => s.name === forza) : st, tools = [...usati.map(({ esegui, parameters, ...x }) => ({ ...x, input_schema: parameters })), ...(forza ? [] : [{ type: 'web_search_20260318', name: 'web_search', max_uses: 4 }])];
  for (let giro = 0; giro < 7; giro++) {
    let r; const prima = testo ? testo + '\n\n' : ''; let vivo = '';
    try {
      const flusso = c.beta.messages.stream({ model: MODELLO.claude, max_tokens: 32000, system: istruzioni, thinking: { type: 'adaptive' }, output_config: { effort: 'low' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', tools, messages, ...(contenitore ? { container: contenitore } : {}) }, { signal: segnale });
      flusso.on('text', t => { vivo += t; suTesto?.(prima + vivo); }); r = await flusso.finalMessage();
    } catch (e) { throw erroreClaude(e, A); }
    contenitore = r.container?.id || contenitore; stop = r.stop_reason;
    const t = r.content.filter(b => b.type === 'text').map(b => b.text).join('').trim(); if (t) testo = prima + t;
    for (const b of r.content) for (const x of b.type === 'text' ? b.citations || [] : []) if (x.url && !fonti.some(f => f.url === x.url)) fonti.push({ url: x.url, title: x.title });
    if (stop === 'refusal') { suTesto?.(''); throw guasto('rifiuto'); }
    if (stop === 'pause_turn') { messages.push({ role: 'assistant', content: r.content }); continue; }
    if (stop !== 'tool_use') break;
    const esiti = r.content.filter(b => b.type === 'tool_use').map(b => { try { return { type: 'tool_result', tool_use_id: b.id, content: usati.find(s => s.name === b.name).esegui(b.input) }; } catch (e) { return { type: 'tool_result', tool_use_id: b.id, is_error: true, content: 'Errore: ' + e.message }; } });
    if (forza && esiti.some(x => !x.is_error)) break;
    messages.push({ role: 'assistant', content: r.content }, { role: 'user', content: esiti });
  }
  return { testo, fonti, tagliato: stop === 'max_tokens' };
}

/* ChatGPT */
async function richiesta(corpo, segnale, suTesto) {
  let r; try { r = await fetch('https://api.openai.com/v1/responses', { method: 'POST', signal: segnale, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + chiaveAI() }, body: JSON.stringify({ model: MODELLO.openai, stream: true, store: false, reasoning: { effort: 'low' }, include: ['reasoning.encrypted_content'], ...corpo }) }); }
  catch (e) { throw e?.name === 'AbortError' ? e : guasto('rete'); }
  if (!r.ok) { const j = await r.json().catch(() => ({})), c = j.error?.code || j.error?.type; throw guasto(r.status === 401 ? 'chiave' : c === 'insufficient_quota' ? 'credito' : r.status === 429 ? 'troppe' : [403, 404].includes(r.status) ? 'modello' : 'altro'); }
  const l = r.body.getReader(), dec = new TextDecoder(); let resto = '', testo = '', fine = null;
  const riga = s => {
    if (!s.startsWith('data:')) return; let ev; try { ev = JSON.parse(s.slice(5)); } catch { return; }
    if (ev.type === 'response.output_text.delta') { testo += ev.delta; suTesto?.(testo); }
    if (ev.type === 'response.completed' || ev.type === 'response.incomplete') fine = ev.response;
    if (ev.type === 'response.failed' || ev.type === 'error') throw guasto((ev.response?.error?.code || ev.code) === 'insufficient_quota' ? 'credito' : 'altro');
  };
  try { for (;;) { const { done, value } = await l.read(); if (done) break; resto += dec.decode(value, { stream: true }); const p = resto.split('\n'); resto = p.pop(); p.forEach(x => riga(x.trim())); } if (resto) riga(resto.trim()); }
  catch (e) { throw e?.codice || e?.name === 'AbortError' ? e : guasto('rete'); }
  if (!fine) throw guasto('rete');
  return fine;
}
async function giroOpenAI({ istruzioni, input, strumenti: st, suTesto, segnale, forza }) {
  const tools = [...st.map(({ esegui, ...x }) => ({ type: 'function', strict: false, ...x })), ...(forza ? [] : [{ type: 'web_search' }])], fonti = []; let testo = '', lista = [...input];
  for (let giro = 0; giro < 5; giro++) {
    const prima = testo ? testo + '\n\n' : '', r = await richiesta({ instructions: istruzioni, input: lista, tools, ...(forza ? { tool_choice: { type: 'function', name: forza } } : giro === 4 ? { tool_choice: 'none' } : {}) }, segnale, t => suTesto?.(prima + t));
    for (const o of r.output || []) if (o.type === 'message') for (const c of o.content || []) if (c.type === 'output_text') { testo += (testo ? '\n\n' : '') + c.text; for (const a of c.annotations || []) if (a.type === 'url_citation' && !fonti.some(f => f.url === a.url)) fonti.push({ url: a.url, title: a.title }); }
    const ch = (r.output || []).filter(o => o.type === 'function_call');
    const esiti = ch.map(c => { let out; try { out = st.find(s => s.name === c.name).esegui(JSON.parse(c.arguments || '{}')); } catch (e) { out = 'Errore: ' + e.message; } return { type: 'function_call_output', call_id: c.call_id, output: String(out) }; });
    if (!ch.length || forza) return { testo, fonti, tagliato: r.status === 'incomplete' };
    lista = [...lista, ...r.output, ...esiti];
  }
  return { testo, fonti };
}


/* AI gratis, con OpenRouter */
const OR = 'https://openrouter.ai/api/v1/';
function erroreGratis(stato, m = '') {
  return guasto(stato === 401 ? 'chiave' : /data policy|privacy/i.test(m) ? 'privacy' : stato === 402 ? 'credito' : stato === 429 ? (/per-day|per day|daily/i.test(m) ? 'giorno' : 'occupata') : stato === 403 ? 'rifiuto' : stato >= 500 || stato === 408 ? 'occupata' : [400, 404].includes(stato) ? 'modello' : 'altro');
}
async function richiestaGratis(corpo, segnale, suTesto, modelli) {
  let r; try { r = await fetch(OR + 'chat/completions', { method: 'POST', signal: segnale, referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + chiaveAI() }, body: JSON.stringify({ model: modelli[0], ...(modelli.length > 1 ? { models: modelli } : {}), stream: true, max_tokens: 16000, ...(modelli[0] === 'openrouter/free' ? {} : { reasoning: { effort: 'low' } }), ...corpo }) }); }
  catch (e) { throw e?.name === 'AbortError' ? e : guasto('rete'); }
  if (!r.ok) {
    const j = await r.json().catch(() => ({})), e = erroreGratis(r.status, [j.error?.message, j.error?.metadata?.raw].filter(Boolean).join(' '));
    if (e.codice === 'modello' && modelli.length > 1) return richiestaGratis(corpo, segnale, suTesto, MODELLO.gratis.at(-1)); // l'elenco dei modelli gratis cambia spesso
    throw e;
  }
  const l = r.body.getReader(), dec = new TextDecoder(), ch = []; let resto = '', testo = '', fine = '', chiuso = false;
  const riga = s => {
    chatStato.segno++; if (!s.startsWith('data:')) return; if (s.slice(5).trim() === '[DONE]') { chiuso = true; return; } let ev; try { ev = JSON.parse(s.slice(5)); } catch { return; }
    const c = ev.choices?.[0], err = ev.error || c?.error; if (err) throw erroreGratis(+err.code || 500, err.message);
    if (c?.delta?.content) { testo += c.delta.content; suTesto?.(testo); }
    for (const t of c?.delta?.tool_calls || []) { const x = ch[t.index ?? 0] ??= { id: '', type: 'function', function: { name: '', arguments: '' } }; if (t.id) x.id = t.id; if (t.function?.name) x.function.name = t.function.name; x.function.arguments += t.function?.arguments || ''; }
    if (c?.finish_reason) fine = c.finish_reason;
  };
  try { for (;;) { const { done, value } = await l.read(); if (done) break; resto += dec.decode(value, { stream: true }); const p = resto.split('\n'); resto = p.pop(); p.forEach(x => riga(x.trim())); } if (resto) riga(resto.trim()); }
  catch (e) { throw e?.codice || e?.name === 'AbortError' ? e : guasto('rete'); }
  if (!fine && !testo && !ch.length) throw guasto('occupata');
  if (!fine && !chiuso) throw guasto('rete'); // risposta tagliata a metà, per esempio perché il telefono si è spento
  return { testo: testo.trim(), chiamate: ch.filter(x => x?.function.name).map((x, i) => ({ ...x, id: x.id || 'c' + i })), fine };
}
// I modelli che ragionano possono consumare tutto lo spazio prima di scrivere, o chiudere senza dire niente: in quel caso si chiede a un altro.
async function rispostaGratis(corpo, segnale, suTesto) {
  for (const modelli of MODELLO.gratis) {
    const r = await richiestaGratis(corpo, segnale, suTesto, modelli), intere = r.chiamate.filter(c => { try { JSON.parse(c.function.arguments || '{}'); return true; } catch { return false; } });
    if (r.fine === 'length' ? intere.length || r.testo && !r.chiamate.length : r.testo || r.chiamate.length) return r.fine === 'length' ? { ...r, chiamate: intere } : r;
    suTesto?.('');
  }
  throw guasto('vuota');
}
async function giroGratis({ istruzioni, input, strumenti: st, suTesto, segnale }) {
  const tools = st.map(({ esegui, ...x }) => ({ type: 'function', function: x })), messages = [{ role: 'system', content: istruzioni + '\n\nNon puoi cercare sul web. Se servono orari, prezzi o eventi di oggi, di\' che vanno controllati.' }, ...input]; let testo = '', fine = '';
  for (let giro = 0; giro < 5; giro++) {
    const prima = testo ? testo + '\n\n' : '', fatto = messages.some(m => m.role === 'tool' && !/^Errore/.test(m.content)); let r;
    try { r = await rispostaGratis({ messages, tools, ...(giro === 4 ? { tool_choice: 'none' } : {}) }, segnale, t => suTesto?.(prima + t)); } catch (e) { if (e.codice === 'vuota' && (testo || fatto)) break; throw e; } // la proposta c'è già: basta quella
    fine = r.fine; if (r.testo) testo = prima + r.testo; if (!r.chiamate.length) break;
    messages.push({ role: 'assistant', content: r.testo || null, tool_calls: r.chiamate });
    for (const c of r.chiamate) { let out; try { const s = st.find(x => x.name === c.function.name); if (!s) throw new Error('strumento sconosciuto'); out = s.esegui(JSON.parse(c.function.arguments || '{}')); } catch (e) { out = 'Errore: ' + e.message; } messages.push({ role: 'tool', tool_call_id: c.id, content: String(out) }); }
  }
  return { testo, fonti: [], tagliato: fine === 'length' };
}
// Attivazione con un tocco: si entra su OpenRouter, si autorizza e si torna qui con un codice che vale una volta sola.
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function attivaGratis() {
  const v = b64(crypto.getRandomValues(new Uint8Array(48))), stato = b64(crypto.getRandomValues(new Uint8Array(12))), sfida = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  localStorage.setItem('voyage-attiva', JSON.stringify({ v, stato, dove: location.hash, quando: Date.now() }));
  location.href = 'https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: sfida, code_challenge_method: 'S256', state: stato, key_label: 'Voyage' });
}
async function tornaDaAttivazione() {
  const q = new URLSearchParams(location.search), code = q.get('code'); if (!code) return;
  let a = null; try { a = JSON.parse(localStorage.getItem('voyage-attiva')); } catch {} localStorage.removeItem('voyage-attiva');
  history.replaceState(null, '', location.pathname + (a?.dove || location.hash)); ridisegna();
  if (!a || (q.has('state') && q.get('state') !== a.stato)) return avviso('Riapri Voyage dalla schermata Home e tocca di nuovo «Attiva gratis».', null, 'attento');
  avviso('Attivo l’assistente…', null, 'stelle');
  try {
    const r = await fetch(OR + 'auth/keys', { method: 'POST', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: a.v, code_challenge_method: 'S256' }) }), k = (await r.json()).key;
    if (!r.ok || !/^sk-or-/.test(k)) throw new Error('chiave non ricevuta'); chiaveSalvata(k);
  } catch (e) { console.error(e); avviso('Non sono riuscito ad attivarlo. Riprova.', null, 'attento'); }
}
function chiaveSalvata(k) { salva('impostazioni', { id: 'ai', chiave: k }); avviso('L’assistente è attivo'); const q = rottaChat(); if (q) setTimeout(() => riprendi(q), 100); }

// Un giro completo: l'assistente può usare gli strumenti dell'app, poi conclude. forza: usa solo quello strumento e fermati.
const chiediAI = o => ({ claude: giroClaude, openai: giroOpenAI, gratis: giroGratis })[fornitore()](o);
// Dice se la chiave funziona: '' se va bene, altrimenti il motivo.
async function provaChiave(k) {
  if (fornitore(k) === 'gratis') { try { return (await fetch(OR + 'key', { referrerPolicy: 'no-referrer', headers: { Authorization: 'Bearer ' + k } })).status === 401 ? 'chiave' : ''; } catch { return 'rete'; } }
  if (fornitore(k) === 'openai') { let r; try { r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + k } }); } catch { return 'rete'; } return r.status === 401 ? 'chiave' : ''; }
  let A; try { let c; [c, A] = await clienteClaude(k); await c.models.list({ limit: 1 }, { maxRetries: 0 }); return ''; } catch (e) { const x = A ? erroreClaude(e, A).codice : 'rete'; return ['chiave', 'rete'].includes(x) ? x : ''; }
}
