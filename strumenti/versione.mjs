// Da lanciare dopo ogni modifica: node strumenti/versione.mjs
// Aggiorna in sw.js l'elenco dei file e la versione, così i telefoni si accorgono della novità.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const radice = new URL('..', import.meta.url), fuori = /^(\.|sw\.js|README|strumenti|prove|supabase|licenze|s$)/;
const lista = (d = '') => readdirSync(new URL('./' + d, radice), { withFileTypes: true }).filter(x => d || !fuori.test(x.name)).flatMap(x => x.isDirectory() ? lista(d + x.name + '/') : [d + x.name]);
const file = lista().sort(), sw = new URL('sw.js', radice), s = readFileSync(sw, 'utf8'), h = createHash('sha256');
for (const f of file) h.update(f).update(readFileSync(new URL('./' + f, radice)));
h.update(s.replace(/^const (VERSIONE|FILE) = .*$/gm, ''));
const v = h.digest('hex').slice(0, 12);
writeFileSync(sw, s.replace(/^const VERSIONE = .*$/m, `const VERSIONE = '${v}';`).replace(/^const FILE = .*$/m, () => `const FILE = ${JSON.stringify(['./', ...file.filter(f => f !== 'index.html')])};`));
console.log(v, file.length, 'file');
