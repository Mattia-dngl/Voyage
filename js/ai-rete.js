// Collegamento all'assistente: Claude (chiave sk-ant-) oppure ChatGPT (chiave sk-). Facoltativo.
// La chiave è di chi usa l'app, sta solo nel suo telefono e viaggia solo verso il servizio scelto.
const MODELLO = { claude: 'claude-opus-5-6', openai: 'gpt-5.4-mini' };
const fornitore = (k = chiaveAI()) => k.startsWith('sk-ant-') ? 'claude' : 'openai';
const nomeAI = () => chiaveAI() && fornitore() === 'openai' ? 'ChatGPT' : 'Claude';
const ERR_AI = { chiave: 'La chiave non è più valida. Cambiala in Impostazioni.', credito: 'Il credito è finito. Ricaricalo sul sito dove hai creato la chiave e riprova.', troppe: 'Troppe domande di fila. Aspetta un minuto e riprova.', rete: 'Non riesco a collegarmi. Guarda se hai internet e riprova.', modello: 'La tua chiave non può usare questo modello. Controlla il tuo account.', rifiuto: 'A questa domanda non posso rispondere. Prova a scriverla in un altro modo.' };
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


// Un giro completo: l'assistente può usare gli strumenti dell'app, poi conclude. forza: usa solo quello strumento e fermati.
const chiediAI = o => fornitore() === 'claude' ? giroClaude(o) : giroOpenAI(o);
// Dice se la chiave funziona: '' se va bene, altrimenti il motivo.
async function provaChiave(k) {
  if (fornitore(k) === 'openai') { let r; try { r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + k } }); } catch { return 'rete'; } return r.status === 401 ? 'chiave' : ''; }
  let A; try { let c; [c, A] = await clienteClaude(k); await c.models.list({ limit: 1 }, { maxRetries: 0 }); return ''; } catch (e) { const x = A ? erroreClaude(e, A).codice : 'rete'; return ['chiave', 'rete'].includes(x) ? x : ''; }
}
