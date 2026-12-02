// Il Cercatore Certificato · controllo della CATENA dei certificati.
// Stesso file usato dalla pagina catena.html (nel browser) e dal controllo notturno (strumenti/ancora.mjs, Node).
//
// Come è fatta la catena: ogni anello ha
//   seq (1, 2, 3…), at (ora del server, UTC), evento, rif (impronta di codice+foto), impronta (del certificato),
//   prev (impronta dell'anello prima; il primo ha 64 zeri) e hash = SHA-256 di
//   prev|seq|at|evento|rif|impronta
// Se anche un solo anello vecchio venisse cambiato, tutti gli hash dopo di lui non tornerebbero più,
// e nemmeno le "ancore" pubblicate ogni notte in dati/catena/ancore.txt.

export const SUPABASE_URL = 'https://obixpbhdqhnjkyplttmf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_UdbA9AvkFjWJIaLF0Hcn5A_9VpwFhAY'; // chiave pubblica dell'app
export const ZERO = '0'.repeat(64);

export async function sha256hex(text) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(h, (x) => x.toString(16).padStart(2, '0')).join('');
}

export const hashAnello = (a) => sha256hex([a.prev, a.seq, a.at, a.evento, a.rif, a.impronta].join('|'));

export async function rpc(name, body) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  if (r.status === 404) { const e = new Error('catena non ancora attiva sul server'); e.nonAttiva = true; throw e; }
  if (!r.ok) throw new Error(name + ': errore ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return r.json();
}

// Scarica tutti gli anelli, a blocchi di 1000.
export async function scaricaCatena(onProgress) {
  const tutti = [];
  for (;;) {
    const blocco = await rpc('cert_catena', { p_da: tutti.length + 1, p_quanti: 1000 });
    tutti.push(...blocco);
    if (onProgress) onProgress(tutti.length);
    if (blocco.length < 1000) return tutti;
  }
}

// Righe di ancore.txt: "2026-12-03T02:30:05Z 123 <hash>" (le righe che iniziano con # sono commenti).
export function leggiAncore(text) {
  return String(text || '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const [data, seq, hash] = l.split(/\s+/);
    return { data, seq: Number(seq), hash };
  }).filter((a) => a.data && Number.isInteger(a.seq) && /^[0-9a-f]{64}$/.test(a.hash || ''));
}

// Ricontrolla tutta la catena e la confronta con le ancore già pubblicate.
export async function verificaCatena(anelli, ancore = []) {
  const errori = [];
  let prev = ZERO, prevAt = '';
  for (let i = 0; i < anelli.length; i++) {
    const a = anelli[i];
    if (Number(a.seq) !== i + 1) { errori.push('manca o è fuori posto l\'anello n. ' + (i + 1)); break; }
    if (a.prev !== prev) errori.push('l\'anello n. ' + a.seq + ' non è collegato a quello prima');
    if ((await hashAnello(a)) !== a.hash) errori.push('l\'anello n. ' + a.seq + ' è stato modificato (impronta sbagliata)');
    if (prevAt && a.at < prevAt) errori.push('l\'anello n. ' + a.seq + ' ha un\'ora precedente a quello prima');
    prev = a.hash; prevAt = a.at;
  }
  let ancoreOk = 0;
  for (const an of ancore) {
    if (an.seq === 0) { ancoreOk++; continue; }
    const a = anelli[an.seq - 1];
    if (!a) errori.push('l\'ancora del ' + an.data + ' parla dell\'anello n. ' + an.seq + ', che non c\'è più (catena accorciata)');
    else if (a.hash !== an.hash) errori.push('l\'anello n. ' + an.seq + ' non corrisponde più all\'ancora pubblicata il ' + an.data);
    else ancoreOk++;
  }
  return { ok: errori.length === 0, errori, anelli: anelli.length, ultimo: anelli[anelli.length - 1] || null, ancoreOk };
}
