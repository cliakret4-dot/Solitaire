/* Synchronisation : chaque appareil garde tout chez lui, et echange seulement les champs qui ont change. */
const Synchro = (() => {
  const LISTES = ['livres', 'seances', 'notes', 'envies'], COMMUN = 'reglages/commun', CHAMPS = ['objectif', 'annuel', 'cleGoogle'], copie = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  let M = null, actif = false, occupe = false, encore = false, tim = null, etat = 'eteint', suivi = () => {}, rate = 0, jeton = 0;
  const dit = (e) => { etat = e; suivi(); };
  const communs = () => { const o = { amis: db.amis || [] }; CHAMPS.forEach((c) => { o[c] = R()[c]; }); return o; };
  function tous() { const m = new Map(); LISTES.forEach((n) => db[n].forEach((o) => { if (!o.id) o.id = id(); m.set(n + '/' + o.id, o); })); m.set(COMMUN, communs()); return m; }
  /* compare avec le dernier etat connu : ce qui differe attend d'etre envoye, avec l'heure du changement */
  function noter() {
    if (!M || M.seq === undefined) return; const T = tous(), q = Date.now();
    T.forEach((o, k) => { const v = M.vu[k] || (M.vu[k] = {}), neuf = !Object.keys(v).length; for (const f of new Set([...Object.keys(o), ...Object.keys(v)])) { const s = JSON.stringify(o[f] ?? null); if (s === (v[f] ?? (neuf ? undefined : 'null'))) continue; v[f] = s; const a = M.attente[k] || (M.attente[k] = { c: {} }); delete a.x; a.c[f] = q; } });
    for (const k of Object.keys(M.vu)) if (!T.has(k)) { delete M.vu[k]; M.attente[k] = { c: {}, x: q }; }
  }
  const garderM = () => pont.synchroGarder(M);
  function appliquer(lignes) { // les changements venus des autres appareils
    let n = 0; for (const { k, v, x } of lignes) {
      const [liste, i] = k.split('/'), A = M.attente[k];
      if (k === COMMUN) { const u = M.vu[k] || (M.vu[k] = {}); for (const f of Object.keys(v || {})) { if (A && A.c[f]) continue; const s = JSON.stringify(v[f] ?? null); if (u[f] !== s || JSON.stringify(communs()[f] ?? null) !== s) { if (f === 'amis') db.amis = copie(v[f]) || []; else if (CHAMPS.includes(f) && v[f] !== null) R()[f] = copie(v[f]); n++; } u[f] = s; } continue; }
      if (!LISTES.includes(liste)) continue; const o = db[liste].find((y) => y.id === i);
      if (x) { if (A && Object.keys(A.c).length) continue; delete M.vu[k]; delete M.attente[k]; if (o) { db[liste] = db[liste].filter((y) => y !== o); n++; } continue; }
      if (A && A.x) continue; const c = o || { id: i }, u = M.vu[k] || (M.vu[k] = {}); for (const f of Object.keys(v)) { if (A && A.c[f]) continue; const s = JSON.stringify(v[f] ?? null); if (!o || JSON.stringify(c[f] ?? null) !== s) { c[f] = copie(v[f]); n++; } u[f] = s; } if (!o && c.id) { db[liste].push(c); n++; }
    } return n;
  }
  const appel = async (p, o) => { const r = await pont.synchroAppel(p, o); if (r.status === 401) throw Object.assign(Error('verrou'), { verrou: true }); if (r.status !== 200) throw Error('HTTP ' + r.status); return r; };
  const poste = (p, o) => appel(p, { method: 'POST', corps: JSON.stringify(o) }).then((r) => JSON.parse(r.texte));
  async function echanger() {
    const J = jeton; let n = 0; if (M.seq === undefined) { // premiere rencontre : le coffre d'abord, puis ce que cet appareil a en plus
      const r = await poste('/api/synchro', { depuis: 0, changements: [] }); if (J !== jeton) return 0; M.vu = {}; M.attente = {}; M.seq = r.seq; n += appliquer(r.lignes);
      if (!M.vu[COMMUN] && !db.livres.length) { const c = communs(); M.vu[COMMUN] = Object.fromEntries(Object.keys(c).map((f) => [f, JSON.stringify(c[f] ?? null)])); } } // un appareil vide n'impose pas ses reglages de depart
    noter(); let fini = false;
    while (!fini) {
      const envoi = {}, C = []; let taille = 0; const T = tous(); for (const k of Object.keys(M.attente)) { if (taille > 1.5e6 || C.length >= 400) break; const a = envoi[k] = M.attente[k], o = T.get(k), c = {}; for (const f of Object.keys(a.c)) c[f] = [o ? o[f] ?? null : null, a.c[f]]; const l = a.x ? { k, x: a.x } : { k, c }; taille += JSON.stringify(l).length; C.push(l); delete M.attente[k]; }
      let r; try { r = await poste('/api/synchro', { depuis: M.seq, changements: C }); } catch (x) { if (J === jeton) for (const k of Object.keys(envoi)) { const a = M.attente[k]; M.attente[k] = a ? (a.x ? a : { c: { ...envoi[k].c, ...a.c } }) : envoi[k]; } throw x; }
      if (J !== jeton) return 0; noter(); if (r.seq < M.seq) M.seq = 0; else { n += appliquer(r.lignes); M.seq = r.seq; } fini = !Object.keys(M.attente).length || !C.length;
    }
    return n;
  }
  /* les images de couverture, une fois chacune */
  async function couvertures() {
    const J = jeton, N = [...new Set([...db.livres, ...db.envies].map((l) => l.couverture).filter(Boolean))].filter((n) => !M.couv[n]); if (!N.length) return 0; const { manquent } = await poste('/api/couvertures', { noms: N }), Q = new Set(manquent); let recu = 0;
    for (const n of N) { if (J !== jeton) return 0; const ici = await pont.couvertureLire(n); if (Q.has(n)) { if (!ici) continue; const o = await alleger(ici); const r = await pont.synchroAppel('/_couv/' + n, { method: 'PUT', corps: o }); if (r.status === 200) M.couv[n] = 1; else if (r.status === 401) throw Object.assign(Error('verrou'), { verrou: true }); } else { if (!ici) { const r = await appel('/_couv/' + n, { octets: true }); await pont.couvertureRecue(n, r.octets); recu++; } M.couv[n] = 1; } }
    return recu;
  }
  async function alleger(o) { if (o.byteLength < 1.4e6) return o; const b = await createImageBitmap(new Blob([o])), r = Math.min(1, 900 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * r; c.height = b.height * r; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return (await new Promise((f) => c.toBlob(f, 'image/jpeg', .86))).arrayBuffer(); }
  async function lancer() {
    clearTimeout(tim); if (!actif || !db) return; if (occupe) { encore = true; return; } occupe = true; const J = jeton; if (etat !== 'ok') dit('encours');
    try { let n = await echanger(); if (J === jeton) { if (n) { await pont.enregistrer(db); rafraichir(); } await garderM(); if (await couvertures()) rafraichir(); if (J === jeton) { M.quand = Date.now(); await garderM(); rate = 0; dit('ok'); } } }
    catch (x) { if (J === jeton) { rate++; garderM(); dit(x.verrou ? 'verrou' : 'hors'); } }
    occupe = false; if (encore) { encore = false; return lancer(); } if (actif && etat !== 'verrou' && !document.hidden) tim = setTimeout(lancer, rate ? Math.min(120, 8 * 2 ** rate) * 1000 : 45000);
  }
  function rafraichir() {
    if (L && L.livre && !livre(L.livre)) { L = null; if (ecran === 'seance') aller('piece'); } const ecrit = document.activeElement && document.activeElement.matches('textarea,input,select');
    if (ecran === 'piece') majPiece(true); if (ecran === 'envies') majEnvies(); if (ecran === 'stats') majStats(); if (ecran === 'notes' && !ecrit) majNotes();
  }
  return {
    async demarrer(etatDonnees) { const s = await pont.synchroEtat(); if (!s.relie) return; M = s.meta; if (!M || M.version !== 1 || etatDonnees !== 'ok') M = { version: 1, vu: {}, attente: {}, couv: {} }; actif = true; noter(); lancer(); }, // bibliotheque abimee ou neuve : on repart du coffre, jamais l'inverse
    change() { if (!actif) return; noter(); garderM(); clearTimeout(tim); tim = setTimeout(lancer, 1500); },
    couper() { actif = false; jeton++; M = null; clearTimeout(tim); dit('eteint'); }, lancer, suivre: (f) => { suivi = f; },
    get etat() { return { etat, actif, quand: M && M.quand, attente: M ? Object.keys(M.attente).length : 0 }; }, get _M() { return M; }
  };
})();
document.addEventListener('visibilitychange', () => { if (!document.hidden) Synchro.lancer(); }); addEventListener('online', () => Synchro.lancer());
