// Cruscotto regionale (prototipo). Due modi:
//  - "Dati di prova": numeri INVENTATI, generati qui sotto, per mostrare come sarebbe con tanti cercatori.
//  - "Dati reali": chiede al server la funzione cruscotto_regione (supabase/cruscotto.sql), che restituisce
//    solo totali per comune, e solo dove hanno raccolto almeno 3 cercatori diversi.
(() => {
  const URL = 'https://obixpbhdqhnjkyplttmf.supabase.co';
  const KEY = 'sb_publishable_UdbA9AvkFjWJIaLF0Hcn5A_9VpwFhAY';
  const MIN_CERCATORI = 3;
  const OGGI = new Date();
  const $ = (id) => document.getElementById(id);
  const fmtKg = (g) => (g / 1000).toLocaleString('it-IT', { maximumFractionDigits: g < 10000 ? 1 : 0 });
  const fmtN = (n) => n.toLocaleString('it-IT');
  const RAMPA = ['#E1EDDA', '#B5D2A8', '#82AF76', '#4E8A4C', '#2B5A33'];
  const VUOTO = '#ECE7DC';

  let comuni = [];         // [{c, n, p, r, cx, cy}]
  let modo = 'prova';
  let prova = null;        // certificati inventati

  // ---------- numeri casuali ripetibili (stessi dati di prova a ogni apertura) ----------
  let seme = 20261215;
  const rnd = () => { seme = (seme * 1664525 + 1013904223) % 4294967296; return seme / 4294967296; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const km = (a, b) => Math.hypot((a[0] - b[0]) * 79, (a[1] - b[1]) * 111);

  function settimanaISO(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const g = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - g);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return { anno: t.getUTCFullYear(), sett: Math.ceil(((t - y0) / 86400000 + 1) / 7) };
  }
  // stagioni (calendario Piemonte, semplificato) -> peso di una data per ogni tipo
  function stagione(tipo, m, g) {
    const md = m * 100 + g;
    if (tipo === 'bianco') return (md >= 921 || md <= 131) ? (md >= 1015 && md <= 1215 ? 1 : 0.45) : 0;
    if (tipo === 'nero') return (md >= 1115 || md <= 315) ? 0.5 : 0;
    if (tipo === 'scorzone') return (md >= 501 && md <= 831) ? 0.35 : 0;
    if (tipo === 'altri') return (md >= 1001 || md <= 430) ? 0.12 : 0;
    return 0;
  }

  function generaProva() {
    const centri = [[[8.03, 44.69], 1], [[8.25, 44.90], 0.75], [[8.45, 45.03], 0.5], [[8.88, 44.82], 0.35], [[7.85, 44.75], 0.45], [[8.1, 44.5], 0.35]];
    const voc = comuni.map((c) => {
      let w = 0; for (const [p, k] of centri) w += k * Math.exp(-km([c.cx, c.cy], p) / 18);
      if (['VB', 'BI', 'VC', 'NO'].includes(c.p)) w *= 0.15;
      return w + 0.0004;
    });
    const tot = voc.reduce((a, b) => a + b, 0);
    const pesca = () => { let x = rnd() * tot; for (let i = 0; i < voc.length; i++) { x -= voc[i]; if (x <= 0) return i; } return voc.length - 1; };
    const vicini = (i) => comuni.map((c, j) => [j, km([c.cx, c.cy], [comuni[i].cx, comuni[i].cy])]).filter(([, d]) => d < 12).map(([j]) => j);
    const certs = [];
    for (let h = 0; h < 420; h++) {
      const base = pesca(); const vic = vicini(base);
      const bravura = 0.4 + rnd() * 1.6;
      for (const anno of [2025, 2026]) {
        const fine = anno === OGGI.getFullYear() ? OGGI : new Date(anno, 11, 31);
        for (let d = new Date(anno, 0, 1); d <= fine; d.setDate(d.getDate() + 1)) {
          for (const tipo of ['bianco', 'nero', 'scorzone', 'altri']) {
            const p = stagione(tipo, d.getMonth() + 1, d.getDate()) * 0.085 * bravura;
            if (p && rnd() < p) {
              const nPezzi = 1 + Math.floor(rnd() * 2.2);
              for (let k = 0; k < nPezzi; k++) {
                const media = { bianco: 38, nero: 45, scorzone: 55, altri: 30 }[tipo];
                const g = Math.max(5, Math.round(media * Math.exp(0.6 * gauss())));
                const ci = rnd() < 0.7 ? base : vic[Math.floor(rnd() * vic.length)];
                certs.push({ h, tipo, g, comune: comuni[ci].n, prov: comuni[ci].p, d: new Date(d), sett: false });
              }
            }
          }
          if (d.getDay() === 0 && rnd() < 0.025) certs.push({ h, tipo: 'bianco', g: 40 + Math.round(rnd() * 60), comune: null, prov: comuni[base].p, d: new Date(d), sett: true });
        }
      }
    }
    // tre giornate oltre i 2 kg, per mostrare le "anomalie da verificare"
    const casi = [[17, '2026-11-28', 3400], [203, '2026-12-05', 2650], [88, '2026-11-14', 2300]];
    for (const [h, data, gr] of casi) {
      const c = certs.find((x) => x.h === h && !x.sett) || certs[0];
      let resto = gr; while (resto > 0) { const g = Math.min(resto, 180 + Math.round(rnd() * 120)); certs.push({ h, tipo: 'bianco', g, comune: c.comune, prov: c.prov, d: new Date(data + 'T10:00:00'), sett: false }); resto -= g; }
    }
    return certs;
  }

  // ---------- stessa aggregazione del server, fatta sui dati di prova ----------
  function aggregaProva(anno, tipo, prov) {
    const cs = prova.filter((c) => c.d.getFullYear() === anno && (!tipo || c.tipo === tipo) && (!prov || c.prov === prov));
    const cercatori = new Set(cs.map((c) => c.h));
    const perComune = new Map(); const perSett = new Map(); const giorni = new Map();
    for (const c of cs) {
      if (c.comune) {
        const k = c.comune; const x = perComune.get(k) || { n: c.comune, p: c.prov, cert: 0, grammi: 0, ch: new Set() };
        x.cert++; x.grammi += c.g; x.ch.add(c.h); perComune.set(k, x);
      }
      const s = settimanaISO(c.d); if (s.anno === anno) { const y = perSett.get(s.sett) || { grammi: 0, ch: new Set() }; y.grammi += c.g; y.ch.add(c.h); perSett.set(s.sett, y); }
      const gk = c.h + '|' + c.d.toISOString().slice(0, 10); const gg = giorni.get(gk) || { h: c.h, data: c.d, grammi: 0, comune: c.comune }; gg.grammi += c.g; giorni.set(gk, gg);
    }
    const comuniOut = []; let nascosti = { cert: 0, grammi: 0, comuni: 0 };
    for (const x of perComune.values()) {
      if (x.ch.size >= MIN_CERCATORI) comuniOut.push({ n: x.n, p: x.p, cert: x.cert, grammi: x.grammi, cercatori: x.ch.size });
      else { nascosti.cert += x.cert; nascosti.grammi += x.grammi; nascosti.comuni++; comuniOut.push({ n: x.n, p: x.p, riservato: true }); }
    }
    const settimane = [...perSett.entries()].map(([sett, y]) => ({ sett, grammi: y.ch.size >= MIN_CERCATORI ? y.grammi : null }));
    const oltre = [...giorni.values()].filter((g) => g.grammi > 2000).sort((a, b) => b.data - a.data);
    return {
      totali: { cert: cs.length, cercatori: cercatori.size, grammi: cs.reduce((a, c) => a + c.g, 0), comuni: perComune.size, settimanali: cs.filter((c) => c.sett).length, giorni_oltre_2kg: oltre.length },
      comuni: comuniOut, nascosti, settimane,
      anomalie: oltre.map((g) => ({ chi: 'Cercatore n. ' + String(1000 + g.h * 7).padStart(4, '0'), data: g.data, comune: g.comune, grammi: g.grammi })),
    };
  }

  async function aggregaReale(anno, tipo, prov) {
    const r = await fetch(URL + '/rest/v1/rpc/cruscotto_regione', {
      method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_anno: anno, p_tipo: tipo || null, p_provincia: prov || null }),
    });
    if (!r.ok) throw new Error(r.status === 404 ? 'manca' : 'errore ' + r.status);
    const j = await r.json();
    return { totali: j.totali, comuni: j.comuni || [], nascosti: j.nascosti || { cert: 0, grammi: 0, comuni: 0 }, settimane: j.settimane || [], anomalie: null };
  }

  // ---------- disegno ----------
  let proj = null;
  function preparaMappa() {
    let minx = 99, maxx = -99, miny = 99, maxy = -99;
    for (const c of comuni) for (const r of c.r) for (const [x, y] of r) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
    const kx = Math.cos(((miny + maxy) / 2) * Math.PI / 180); const W = 600; const s = W / ((maxx - minx) * kx); const H = Math.round((maxy - miny) * s);
    proj = { W, H, f: ([x, y]) => [((x - minx) * kx * s).toFixed(1), ((maxy - y) * s).toFixed(1)] };
    for (const c of comuni) c.d = c.r.map((r) => 'M' + r.map(proj.f).join('L') + 'Z').join('');
  }

  function soglie(valori) {
    const v = valori.filter((x) => x > 0).sort((a, b) => a - b); if (!v.length) return [];
    const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
    const tonda = (g) => { const kg = g / 1000; if (kg < 1) return Math.max(100, Math.round(kg * 10) * 100); const m = Math.pow(10, Math.floor(Math.log10(kg))); return Math.round(kg / m) * m * 1000; };
    return [...new Set([q(0.2), q(0.4), q(0.6), q(0.8)].map(tonda))].sort((a, b) => a - b);
  }

  const tip = $('tip');
  const mostraTip = (e, html) => { tip.innerHTML = html; tip.style.display = 'block'; const x = Math.min(e.clientX + 14, innerWidth - 270); tip.style.left = x + 'px'; tip.style.top = (e.clientY + 14) + 'px'; };
  const nascondiTip = () => { tip.style.display = 'none'; };

  function disegna(a, anno, prov) {
    const T = a.totali || { cert: 0, cercatori: 0, grammi: 0, comuni: 0, settimanali: 0, giorni_oltre_2kg: 0 };
    const pochi = T.cercatori != null && T.cercatori < MIN_CERCATORI;
    const tile = (v, k) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`;
    $('kpi').innerHTML = pochi
      ? `<div class="tile" style="grid-column:1/-1"><div class="k">Per ora hanno certificato meno di ${MIN_CERCATORI} cercatori con questi filtri: per privacy i numeri compaiono da ${MIN_CERCATORI} cercatori in su.</div></div>`
      : tile(fmtN(T.cert), 'Certificati validi') + tile(fmtN(T.cercatori), 'Cercatori attivi') + tile(fmtKg(T.grammi) + ' kg', 'Tartufo certificato')
        + tile(fmtN(T.comuni), 'Comuni con raccolta') + tile(T.cert ? (T.settimanali / T.cert * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' %' : '0 %', 'Dichiarazioni settimanali (senza posizione)');

    // mappa
    const byName = new Map(a.comuni.map((c) => [c.n + '|' + c.p, c]));
    const visibili = a.comuni.filter((c) => !c.riservato);
    const S = soglie(visibili.map((c) => c.grammi));
    const colore = (g) => { let i = 0; while (i < S.length && g >= S[i]) i++; return RAMPA[Math.min(i, RAMPA.length - 1)]; };
    const sel = prov ? comuni.filter((c) => c.p === prov) : comuni;
    let svg = `<svg viewBox="0 0 ${proj.W} ${proj.H}" role="img" aria-label="Mappa dei comuni del Piemonte"><defs><pattern id="ris" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#E4DED0"/><line x1="0" y1="0" x2="0" y2="5" stroke="#B9B09B" stroke-width="1.6"/></pattern></defs>`;
    for (const c of comuni) {
      const dato = byName.get(c.n + '|' + c.p); const fuori = prov && c.p !== prov;
      const fill = fuori ? '#F4F1EA' : !dato ? VUOTO : dato.riservato ? 'url(#ris)' : colore(dato.grammi);
      svg += `<path d="${c.d}" fill="${fill}" data-k="${c.n}|${c.p}"/>`;
    }
    svg += '</svg>';
    $('mappa').innerHTML = svg;
    $('mappa').querySelectorAll('path[data-k]').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const [n, p] = el.dataset.k.split('|'); const d = byName.get(el.dataset.k);
        const corpo = !d ? 'Nessun certificato' : d.riservato ? `Meno di ${MIN_CERCATORI} cercatori: dati riservati` : `<b>${fmtKg(d.grammi)} kg</b> · ${fmtN(d.cert)} certificati<br>${d.cercatori} cercatori`;
        mostraTip(e, `<b>${n}</b> (${p})<br>${corpo}`);
      });
      el.addEventListener('mouseleave', nascondiTip);
    });
    const lab = (i) => i === 0 ? `meno di ${fmtKg(S[0])}` : i === S.length ? `${fmtKg(S[S.length - 1])} e oltre` : `${fmtKg(S[i - 1])}–${fmtKg(S[i])}`;
    $('legenda').innerHTML = S.length
      ? Array.from({ length: S.length + 1 }, (_, i) => `<i style="background:${RAMPA[Math.min(i, RAMPA.length - 1)]}"></i>${lab(i)} kg`).join(' &nbsp; ')
        + ` &nbsp; <i style="background:${VUOTO}"></i>nessun certificato &nbsp; <svg width="22" height="12"><rect width="22" height="12" rx="3" fill="url(#ris)"/></svg> meno di ${MIN_CERCATORI} cercatori`
      : `<i style="background:${VUOTO}"></i>nessun comune da mostrare`;
    $('mappaSub').textContent = a.nascosti.comuni
      ? `Passa sopra un comune per i dettagli. ${a.nascosti.comuni} comuni con meno di ${MIN_CERCATORI} cercatori sono tratteggiati: i loro numeri restano nei totali.`
      : 'Passa sopra un comune per i dettagli.';

    // barre per settimana
    const ultima = anno === OGGI.getFullYear() ? settimanaISO(OGGI).sett : 52;
    const val = new Map(a.settimane.map((s) => [s.sett, s.grammi]));
    const W = 560, H = 230, L = 40, B = 26, Tm = 10;
    const max = Math.max(1, ...a.settimane.map((s) => s.grammi || 0));
    const passo = (() => { const kg = max / 1000; const m = Math.pow(10, Math.floor(Math.log10(kg || 1))); return [1, 2, 5, 10].map((x) => x * m).find((x) => kg / x <= 5) * 1000; })();
    const top = Math.ceil(max / passo) * passo; const y = (g) => Tm + (H - Tm - B) * (1 - g / top); const bw = (W - L) / 53;
    let b = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Chili certificati per settimana">`;
    for (let g = 0; g <= top; g += passo) b += `<line x1="${L}" x2="${W}" y1="${y(g)}" y2="${y(g)}" stroke="#ECE6D8"/><text x="${L - 6}" y="${y(g) + 4}" text-anchor="end" font-size="11" fill="#5f665e">${fmtKg(g)}</text>`;
    for (let s = 1; s <= 53; s++) {
      const x = L + (s - 1) * bw; const g = val.get(s);
      if (g) b += `<path d="M${x + 1},${y(0)}V${y(g) + 2}q0,-2 2,-2h${Math.max(0.5, bw - 6)}q2,0 2,2V${y(0)}Z" fill="#4E8A4C"/>`;
      b += `<rect x="${x}" y="${Tm}" width="${bw}" height="${H - Tm - B}" fill="transparent" data-s="${s}"/>`;
      if (s === 1 || s % 4 === 1) b += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#5f665e">${s}</text>`;
    }
    b += `<line x1="${L}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#9a9a8e"/></svg>`;
    $('barre').innerHTML = b;
    $('barre').querySelectorAll('rect[data-s]').forEach((el) => {
      el.addEventListener('mousemove', (e) => { const s = +el.dataset.s; const g = val.get(s); mostraTip(e, `Settimana ${s}<br>` + (s > ultima ? 'non ancora arrivata' : g == null && val.has(s) ? `meno di ${MIN_CERCATORI} cercatori` : `<b>${fmtKg(g || 0)} kg</b>`)); });
      el.addEventListener('mouseleave', nascondiTip);
    });

    // tabella
    const top15 = visibili.sort((x, z) => z.grammi - x.grammi).slice(0, 12);
    $('tabella').innerHTML = top15.length
      ? `<table><thead><tr><th>Comune</th><th class="n">kg</th><th class="n">Certificati</th><th class="n">Cercatori</th></tr></thead><tbody>${top15.map((c) => `<tr><td>${c.n} <span style="color:#5f665e">(${c.p})</span></td><td class="n">${fmtKg(c.grammi)}</td><td class="n">${fmtN(c.cert)}</td><td class="n">${c.cercatori}</td></tr>`).join('')}</tbody></table>`
      : `<div class="vuoto">Nessun comune con almeno ${MIN_CERCATORI} cercatori.</div>`;

    // anomalie
    const an = $('anomalie');
    if (a.anomalie) {
      const righe = a.anomalie.slice(0, 6);
      an.innerHTML = `<h2>Anomalie da verificare <span class="tag">Esempio · pacchetto "Verifica ufficiale"</span></h2>
        <p class="sub">Giornate in cui un cercatore ha certificato più di 2 kg (limite della l.r. 16/2008, art. 7). Visibile solo ai funzionari, con un numero al posto del nome. Nessun blocco automatico: decide il funzionario.</p>
        ${righe.length ? `<table class="anom"><thead><tr><th>Chi</th><th>Giorno</th><th>Comune</th><th class="n">kg nel giorno</th><th>Stato</th></tr></thead><tbody>${righe.map((r) => `<tr><td>${r.chi}</td><td>${r.data.toLocaleDateString('it-IT')}</td><td>${r.comune || '—'}</td><td class="n">${fmtKg(r.grammi)}</td><td><span class="stato">⚠ da verificare</span></td></tr>`).join('')}</tbody></table>` : '<div class="vuoto">Nessuna giornata oltre i 2 kg con questi filtri.</div>'}`;
    } else {
      an.innerHTML = `<h2>Anomalie da verificare <span class="tag">Pacchetto "Verifica ufficiale"</span></h2>
        <p class="sub">Con i dati reali questa parte è spenta: si accende solo se la Regione la adotta, come titolare dei dati, dopo la valutazione d'impatto privacy. Giornate oltre i 2 kg nel periodo scelto: <b>${T.giorni_oltre_2kg ?? 0}</b> (solo il numero, senza nomi).</p>`;
    }
  }

  async function aggiorna() {
    const anno = +$('fAnno').value, tipo = $('fTipo').value, prov = $('fProv').value;
    const av = $('avviso');
    if (modo === 'prova') {
      av.className = 'avviso prova';
      av.textContent = 'DATI DI PROVA: numeri inventati per mostrare come funzionerebbe il cruscotto con circa 400 cercatori. Non sono raccolte vere.';
      disegna(aggregaProva(anno, tipo, prov), anno, prov);
      return;
    }
    av.className = 'avviso reale'; av.textContent = 'DATI REALI dai certificati del server, aggiornati adesso.';
    try { disegna(await aggregaReale(anno, tipo, prov), anno, prov); }
    catch (e) {
      av.className = 'avviso prova';
      av.textContent = e.message === 'manca' ? 'Il server non ha ancora la funzione del cruscotto (va lanciato il file cruscotto.sql). Intanto si vedono i dati di prova.' : 'Il server non risponde. Intanto si vedono i dati di prova.';
      disegna(aggregaProva(anno, tipo, prov), anno, prov);
    }
  }

  function setModo(m) { modo = m; $('bProva').classList.toggle('on', m === 'prova'); $('bReale').classList.toggle('on', m === 'reale'); aggiorna(); }

  async function avvio() {
    const fA = $('fAnno'); for (const y of [OGGI.getFullYear(), OGGI.getFullYear() - 1]) fA.add(new Option(String(y), String(y)));
    comuni = window.COMUNI_PIEMONTE || await (await fetch('dati/piemonte-comuni.json')).json();
    for (const c of comuni) { let sx = 0, sy = 0, n = 0; for (const [x, y] of c.r[0]) { sx += x; sy += y; n++; } c.cx = sx / n; c.cy = sy / n; }
    preparaMappa();
    prova = generaProva();
    ['fAnno', 'fTipo', 'fProv'].forEach((id) => $(id).addEventListener('change', aggiorna));
    $('bProva').onclick = () => setModo('prova'); $('bReale').onclick = () => setModo('reale');
    if (location.hash === '#reale') setModo('reale'); else aggiorna();
  }
  avvio();
})();
