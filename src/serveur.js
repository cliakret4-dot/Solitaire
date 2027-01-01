/* Ma bibliotheque, version en ligne privee : un verrou devant tout, et un coffre qui synchronise les appareils. */
import { DurableObject } from 'cloudflare:workers';
import { pageEntree } from './entree.js';

const JOURS = 390, enc = new TextEncoder();
const PUBLICS = new Set(['/icone-180.png', '/icone-192.png', '/icone-512.png']); // l'icone seule, pour l'ecran d'accueil
const NOM = /^[0-9a-f]{20}\.(jpg|png|webp)$/, TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/* ---- jetons : date de fin + signature tiree du code secret. Changer le code deconnecte tous les appareils. */
async function signer(code, texte) { const k = await crypto.subtle.importKey('raw', enc.encode('ma-bibliotheque|' + code), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(texte))); }
const pareil = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
async function jeton(code) { const fin = String(Date.now() + JOURS * 864e5); return fin + '.' + await signer(code, 'jeton|' + fin); }
async function valable(code, j) { const m = /^(\d{13,14})\.([0-9a-f]{64})$/.exec(j || ''); return !!m && +m[1] > Date.now() && pareil(m[2], await signer(code, 'jeton|' + m[1])) ? +m[1] : 0; }
const lireJeton = (r) => { const a = /^Bearer (\S+)$/.exec(r.headers.get('authorization') || ''); if (a) return a[1]; const c = /(?:^|;\s*)__Host-cle=([^;]+)/.exec(r.headers.get('cookie') || ''); return c ? c[1] : ''; };
const cookie = (j, jours = JOURS) => `__Host-cle=${j}; Path=/; Max-Age=${jours * 86400}; HttpOnly; Secure; SameSite=Lax`;

/* ---- relais : la BnF et les images de couverture refusent d'etre lues directement depuis un telephone */
const SITES = /(^|\.)(bnf\.fr|openlibrary\.org|archive\.org|google\.com|googleapis\.com|googleusercontent\.com)$/;
async function relais(adresse) {
  let u; try { u = new URL(adresse); } catch { return json({ erreur: 'adresse' }, 400); }
  for (let i = 0; i < 5; i++) {
    if (u.protocol !== 'https:' || !SITES.test(u.hostname)) return json({ erreur: 'site' }, 403);
    const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(9000), headers: { 'user-agent': 'MaBibliotheque/1.0 (application personnelle)' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    return new Response(r.body, { status: r.ok ? 200 : 502, headers: { 'content-type': (r.headers.get('content-type') || 'application/octet-stream').replace(/text\/html.*/, 'text/plain'), 'x-content-type-options': 'nosniff', 'content-security-policy': 'sandbox', 'cache-control': 'private, max-age=3600' } });
  }
  return json({ erreur: 'detours' }, 502);
}

/* radios en direct : elles passent par ici pour que l'iPhone accepte d'en regler le volume */
const RADIOS = { laut: 'https://lofi.stream.laut.fm/lofi', code: 'https://coderadio-admin-v2.freecodecamp.org/listen/coderadio/radio.mp3' };
async function radio(n, req) { const r = await fetch(RADIOS[n], { signal: req.signal, headers: { 'user-agent': 'MaBibliotheque/1.0 (application personnelle)' } }); if (!r.ok || !/^audio\//.test(r.headers.get('content-type') || '')) { if (r.body) r.body.cancel(); return new Response('', { status: 502 }); } return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type'), 'cache-control': 'no-store' } }); }

const proteger = (r) => { const n = new Response(r.body, r); n.headers.set('x-robots-tag', 'noindex, nofollow'); n.headers.set('referrer-policy', 'no-referrer'); n.headers.set('x-frame-options', 'DENY'); n.headers.set('x-content-type-options', 'nosniff'); return n; };
export default {
  async fetch(req, env) { try { return proteger(await repondre(req, env)); } catch (x) { console.error(x); return json({ erreur: 'serveur' }, 500); } }
};
async function repondre(req, env) {
  const u = new URL(req.url), p = u.pathname, code = (env.CODE || '').trim(), coffre = env.COFFRE.get(env.COFFRE.idFromName('bibliotheque'));
  if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n');
  if (PUBLICS.has(p)) return env.FICHIERS.fetch(req);
  const page = (etat, status) => new Response(pageEntree(etat), { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'" } });
  if (code.length < 8) return p.startsWith('/api/') ? json({ erreur: 'sans-code' }, 503) : page(code ? 'court' : 'sans-code', 503);

  if (p === '/entrer' && req.method === 'POST') { // formulaire du telephone
    const f = await req.formData(), r = await essayer(coffre, code, f.get('code')); if (r !== 'ok') return page(r, r === 'attendre' ? 429 : 401);
    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': cookie(await jeton(code)) } });
  }
  if (p === '/api/entrer' && req.method === 'POST') { const c = await req.json().catch(() => ({})), r = await essayer(coffre, code, c.code); return r === 'ok' ? json({ jeton: await jeton(code) }) : json({ erreur: r }, r === 'attendre' ? 429 : 401); } // logiciel PC

  const fin = await valable(code, lireJeton(req));
  if (!fin) return p.startsWith('/api/') || p.startsWith('/_couv/') ? json({ erreur: 'verrou' }, 401) : req.method === 'GET' && (p === '/' || p === '/index.html' || p === '/entrer') ? page('', 401) : new Response('', { status: 401 });

  let r;
  if (p === '/api/synchro' && req.method === 'POST') { const t = await req.text(); if (t.length > 8e6) return json({ erreur: 'trop-gros' }, 413); r = json(await coffre.synchro(JSON.parse(t))); }
  else if (p === '/api/couvertures' && req.method === 'POST') { const { noms } = await req.json(); r = json({ manquent: await coffre.manquent((Array.isArray(noms) ? noms : []).filter((n) => NOM.test(n)).slice(0, 3000)) }); }
  else if (p === '/api/sortir' && req.method === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  else if (p === '/api/relais') r = await relais(u.searchParams.get('u'));
  else if (p.startsWith('/api/radio/') && RADIOS[p.slice(11)] && req.method === 'GET') r = await radio(p.slice(11), req);
  else if (p.startsWith('/_couv/')) {
    const n = p.slice(7); if (!NOM.test(n)) return new Response('', { status: 404 });
    if (req.method === 'PUT') { const o = await req.arrayBuffer(); if (o.byteLength < 100 || o.byteLength > 1.9e6) return json({ erreur: 'taille' }, 413); await coffre.garder(n, o); r = json({ ok: true }); }
    else { const o = await coffre.couverture(n); r = o ? new Response(o, { headers: { 'content-type': TYPES[n.split('.')[1]], 'cache-control': 'private, max-age=31536000, immutable' } }) : new Response('', { status: 404 }); }
  }
  else if (p.startsWith('/api/')) return json({ erreur: 'inconnu' }, 404);
  else { const a = await env.FICHIERS.fetch(req); r = new Response(a.body, a); r.headers.set('cache-control', 'private, no-cache'); }
  if (fin - Date.now() < (JOURS - 30) * 864e5 && !req.headers.has('authorization')) { r = new Response(r.body, r); r.headers.append('set-cookie', cookie(await jeton(code))); } // prolonge tant qu'on s'en sert
  return r;
}
async function essayer(coffre, code, essai) { if (await coffre.bloque()) return 'attendre'; const ok = pareil(await signer(code, 'essai|' + String(essai || '').trim()), await signer(code, 'essai|' + code)); await coffre.noterEssai(ok); return ok ? 'ok' : 'faux'; }

/* ---- le coffre : une ligne par livre, note, moment de lecture... chaque champ garde l'heure de son dernier changement */
export class Coffre extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS lignes (k TEXT PRIMARY KEY, v TEXT NOT NULL, t TEXT NOT NULL, x INTEGER NOT NULL DEFAULT 0, seq INTEGER NOT NULL)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS parseq ON lignes (seq)'); this.sql.exec('CREATE TABLE IF NOT EXISTS couv (n TEXT PRIMARY KEY, o BLOB NOT NULL)'); this.sql.exec('CREATE TABLE IF NOT EXISTS essais (q INTEGER NOT NULL)');
  }
  synchro({ depuis = 0, changements = [] }) {
    return this.ctx.storage.transactionSync(() => {
      let seq = this.sql.exec('SELECT COALESCE(MAX(seq),0) AS s FROM lignes').one().s; const futur = Date.now() + 60000;
      if (depuis > seq) depuis = 0;
      for (const { k, c = {}, x = 0 } of changements) {
        if (!/^(livres|seances|notes|envies|reglages)\/[\w-]{1,60}$/.test(k)) continue;
        const a = this.sql.exec('SELECT v,t,x FROM lignes WHERE k=?', k).toArray()[0], v = a ? JSON.parse(a.v) : {}, t = a ? JSON.parse(a.t) : {}; let X = a ? a.x : 0, change = !a;
        for (const [f, [val, quand]] of Object.entries(c)) { const q = Math.min(+quand || 0, futur); if (f === '__proto__' || q < (t[f] || 0)) continue; if (JSON.stringify(v[f]) !== JSON.stringify(val)) change = true; v[f] = val; t[f] = q; if (X && q > X) { X = 0; change = true; } }
        if (x) { const q = Math.min(+x, futur), dernier = Math.max(0, ...Object.values(t)); if (q >= dernier && !X) { X = q; change = true; } }
        if (change) this.sql.exec('INSERT INTO lignes (k,v,t,x,seq) VALUES (?,?,?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,t=excluded.t,x=excluded.x,seq=excluded.seq', k, JSON.stringify(v), JSON.stringify(t), X, ++seq);
        else this.sql.exec('UPDATE lignes SET t=? WHERE k=?', JSON.stringify(t), k);
      }
      return { seq, lignes: this.sql.exec('SELECT k,v,x FROM lignes WHERE seq>? ORDER BY seq', depuis).toArray().map((l) => (l.x ? { k: l.k, x: 1 } : { k: l.k, v: JSON.parse(l.v) })) };
    });
  }
  manquent(noms) { const J = new Set(this.sql.exec('SELECT n FROM couv').toArray().map((l) => l.n)); return noms.filter((n) => !J.has(n)); }
  garder(n, o) { this.sql.exec('INSERT OR IGNORE INTO couv (n,o) VALUES (?,?)', n, o); }
  couverture(n) { const l = this.sql.exec('SELECT o FROM couv WHERE n=?', n).toArray()[0]; return l ? l.o : null; }
  /* huit erreurs en un quart d'heure : plus aucun essai pendant un quart d'heure */
  bloque() { this.sql.exec('DELETE FROM essais WHERE q<?', Date.now() - 9e5); return this.sql.exec('SELECT COUNT(*) AS n FROM essais').one().n >= 8; }
  noterEssai(ok) { if (ok) this.sql.exec('DELETE FROM essais'); else this.sql.exec('INSERT INTO essais (q) VALUES (?)', Date.now()); }
}
