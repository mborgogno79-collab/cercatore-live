// Controllo notturno (GitHub Actions, .github/workflows/ancora-catena.yml).
// 1. Scarica tutta la catena dei certificati dal server.
// 2. La ricontrolla da capo e la confronta con tutte le ancore già pubblicate.
// 3. Se è tutto a posto, aggiunge l'ancora di oggi (ultimo anello) in dati/catena/ancore.txt
//    e scrive dati/catena/giorni/AAAA-MM-GG.txt (che poi riceve la marca temporale OpenTimestamps).
// Se qualcosa non torna NON pubblica niente ed esce con errore: GitHub manda una mail al proprietario.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { scaricaCatena, leggiAncore, verificaCatena, ZERO } from '../catena.js';

const FILE = 'dati/catena/ancore.txt';
const ancore = existsSync(FILE) ? leggiAncore(readFileSync(FILE, 'utf8')) : [];

let anelli;
try {
  anelli = await scaricaCatena();
} catch (e) {
  if (e.nonAttiva) { console.log('La catena non è ancora attiva sul server: niente da fare.'); process.exit(0); }
  throw e;
}

const esito = await verificaCatena(anelli, ancore);
if (!esito.ok) {
  console.error('ATTENZIONE: la catena dei certificati NON torna!');
  for (const e of esito.errori) console.error(' - ' + e);
  process.exit(1);
}

const ora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const seq = esito.ultimo ? esito.ultimo.seq : 0;
const hash = esito.ultimo ? esito.ultimo.hash : ZERO;
const riga = `${ora} ${seq} ${hash}`;
mkdirSync('dati/catena/giorni', { recursive: true }); // la prima volta la cartella non c'è ancora
if (!existsSync(FILE)) {
  writeFileSync(FILE, '# Ancore della catena dei certificati Il Cercatore Certificato.\n' +
    '# Ogni notte: data e ora (UTC), numero dell\'ultimo anello, sua impronta SHA-256.\n' +
    '# Come ricontrollare: https://mborgogno79-collab.github.io/cercatore-live/catena.html\n');
}
appendFileSync(FILE, riga + '\n');
writeFileSync(`dati/catena/giorni/${ora.slice(0, 10)}.txt`, `Il Cercatore Certificato - ancora della catena dei certificati\n${riga}\n`);
console.log(`Catena a posto: ${esito.anelli} anelli, ${esito.ancoreOk} ancore precedenti confermate. Ancora di oggi: ${riga}`);
