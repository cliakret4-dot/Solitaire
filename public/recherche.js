const Recherche = (() => {
/* Recherche de livres : BnF (editions francaises), Google Books et Open Library. */
const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const isbnDe = (s) => { const n = String(s || '').replace(/[\s-]/g, '').toUpperCase(); return /^(97[89]\d{10}|\d{9}[\dX])$/.test(n) ? n : null; };
const isbn13 = (n) => { if (!n || n.length === 13) return n || null; const b = '978' + n.slice(0, 9); let t = 0; for (let i = 0; i < 12; i++) t += +b[i] * (i % 2 ? 3 : 1); return b + ((10 - t % 10) % 10); };
const decoder = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const annee = (s) => { const m = String(s || '').match(/(1[4-9]|20)\d\d/); return m ? +m[0] : null; };
const nomPropre = (s) => { s = String(s || '').replace(/\([^)]*\)/g, '').replace(/\.\s*(Auteur|Traducteur|Pr[ée]facier|Illustrateur|[ÉE]diteur|Adaptateur|Sc[ée]nariste|Dessinateur)[\s\S]*$/i, '').trim().replace(/[.,;]\s*$/, ''); const m = s.match(/^([^,]+),\s*(.+)$/); return m ? (m[2].trim() + ' ' + m[1].trim()) : s; };
const sansBalises = (s) => decoder(String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''));

async function lire(url, demander, json, ms = 9000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await demander(url, { signal: c.signal, headers: { 'User-Agent': 'BibliothequeDeCece/1.0 (application personnelle)' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return json ? await r.json() : await r.text(); } finally { clearTimeout(t); }
}

const chiffre = (t) => { if (/^\d+$/.test(t)) return +t; const V = { I: 1, V: 5, X: 10, L: 50 }; let n = 0; [...t.toUpperCase()].forEach((c, i, A) => { n += V[c] < (V[A[i + 1]] || 0) ? -V[c] : V[c]; }); return n || null; };
function titreEtSaga(brut) {
  let saga = '', tome = null;
  let t = String(brut || '').split(' / ')[0].replace(/\s*\(\s*\[?\s*[^()]*(gros caract|[ée]d\.|mille|[ée]dition)[^()]*\]?\s*\).*$/i, '').replace(/\s*\[[^\]]*\]\s*/g, ' ').replace(/,?\s+par\s+[A-ZÉÈ][^,]*$/, '');
  t = t.replace(/\s*:\s*(roman|nouvelles?|r[ée]cit|th[ée][âa]tre|texte int[ée]gral|po[ée]sie|essai|thriller|polar)\b[^:]*$/i, '').trim();
  const serie = t.match(/^(.{4,}?)\.\s*(?:(?:tome|vol\.?|livre)\s*)?(\d{1,3}|[IVXL]+)\s*,\s*(.{3,})$/i); if (serie) { t = serie[3]; saga = serie[1].trim(); tome = chiffre(serie[2]); }
  return { titre: t.replace(/[\s.,;:]+$/, '').trim(), saga, tome };
}
const titrePropre = (brut) => titreEtSaga(brut).titre;
function analyserBnf(xml) {
  return (xml.match(/<srw:record>[\s\S]*?<\/srw:record>/g) || []).map((r) => {
    const tous = (b) => [...r.matchAll(new RegExp('<dc:' + b + '(?:\\s[^>]*)?>([\\s\\S]*?)</dc:' + b + '>', 'g'))].map((m) => decoder(m[1]));
    const type = plat(tous('type').join(' ')); if (type && !/text|livre|monogra/.test(type)) return null;
    const { titre, saga, tome } = titreEtSaga(tous('title')[0]); if (!titre) return null;
    const langue = tous('language')[0] || ''; if (langue && !/^(fre|fra|mul)$/.test(langue)) return null;
    const auteurs = tous('creator').map(nomPropre).filter(Boolean), ids = tous('identifier');
    const ark = (r.match(/ark:\/12148\/cb[0-9a-z]+/) || [])[0] || null, isbn = isbn13(ids.map((i) => isbnDe(i.replace(/^ISBN\s*/i, ''))).find(Boolean) || null);
    const f = tous('format').join(' '), p = f.match(/(\d{2,4})\s*(?:\[[^\]]*\]\s*)?p\b/);
    return { titre, saga, tome, auteur: auteurs[0] || '', pages: p ? +p[1] : null, annee: annee(tous('date')[0]), editeur: (tous('publisher')[0] || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim(), genre: '', resume: '', isbn, langue, gros: /gros caract/i.test(tous('title')[0] || ''), couvertures: ark ? ['https://catalogue.bnf.fr/couverture?appName=NE&idArk=' + ark + '&couverture=1'] : [], source: 'BnF' };
  }).filter(Boolean);
}
function analyserGoogle(j) {
  return (j.items || []).map(({ volumeInfo: v = {} }) => {
    if (!v.title) return null; const id = (v.industryIdentifiers || []).map((x) => isbnDe(x.identifier)).filter(Boolean), im = v.imageLinks || {}, u = im.large || im.medium || im.thumbnail || im.smallThumbnail;
    return { titre: v.subtitle && v.title.length < 24 && v.subtitle.length < 30 ? v.title + ' : ' + v.subtitle : v.title, auteur: (v.authors || [])[0] || '', pages: v.pageCount || null, annee: annee(v.publishedDate), editeur: v.publisher || '', genre: ((v.categories || [])[0] || '').split('/')[0].trim(), resume: sansBalises(v.description), isbn: isbn13(id.find((x) => x.length === 13) || id[0] || null), langue: v.language || '', couvertures: u ? [u.replace(/^http:/, 'https:').replace('&edge=curl', '').replace(/zoom=\d/, 'zoom=2'), u.replace(/^http:/, 'https:').replace('&edge=curl', '')] : [], source: 'Google Books' };
  }).filter(Boolean);
}
function analyserOpen(j) {
  return (j.docs || []).map((d) => {
    const e = ((d.editions || {}).docs || [])[0] || {}; if (!(e.title || d.title)) return null; const c = e.cover_i || d.cover_i;
    return { titre: e.title || d.title, auteur: (d.author_name || [])[0] || '', pages: d.number_of_pages_median || null, annee: d.first_publish_year || null, editeur: '', genre: '', resume: '', isbn: isbn13(isbnDe((e.isbn || [])[0])), langue: '', couvertures: c > 0 ? ['https://covers.openlibrary.org/b/id/' + c + '-L.jpg'] : [], cleOpen: d.key, source: 'Open Library' };
  }).filter(Boolean);
}
function adresses(q, cle) {
  const n = isbnDe(q), e = encodeURIComponent, mots = q.replace(/["\\()]/g, ' ').trim();
  const cql = n ? `bib.isbn all "${n}"` : `(bib.anywhere all "${mots}") and (bib.doctype any "a")`, bnf = (c) => 'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=dublincore&maximumRecords=40&query=' + e(c);
  return {
    bnf: bnf(n ? cql : cql + ' and (bib.publicationdate >= "1985")'), bnfLarge: n ? null : bnf(cql),
    google: 'https://www.googleapis.com/books/v1/volumes?maxResults=20&printType=books&country=FR' + (n ? '' : '&langRestrict=fr') + '&q=' + e(n ? 'isbn:' + n : mots) + (cle ? '&key=' + e(cle) : ''),
    open: 'https://openlibrary.org/search.json?limit=15&lang=fr&fields=key,title,author_name,first_publish_year,number_of_pages_median,cover_i,editions,editions.title,editions.isbn,editions.cover_i,editions.language&' + (n ? 'isbn=' + n : 'q=' + e(mots))
  };
}
/* Regroupe les memes livres trouves par plusieurs sources, garde le plus complet de chacune. */
function fusionner(listes, q) {
  const groupes = [], mots = plat(q).split(' ').filter((m) => m.length > 1), n = isbn13(isbnDe(q));
  const famille = (l) => plat(l.auteur).split(' ').pop();
  listes.flat().forEach((l, i) => {
    const t = plat(l.titre.split(' : ')[0]); if (!t) return;
    let g = groupes.find((x) => (l.isbn && x.l.isbn === l.isbn) || (x.t === t && (famille(x.l) === famille(l) || !famille(l) || !famille(x.l))));
    if (!g) { g = { t, l: { ...l, couvertures: [...l.couvertures] }, n: 0, i }; groupes.push(g); }
    else { for (const k of ['auteur', 'pages', 'annee', 'editeur', 'genre', 'isbn', 'cleOpen', 'saga', 'tome']) if (!g.l[k] && l[k]) g.l[k] = l[k]; if ((l.resume || '').length > (g.l.resume || '').length) g.l.resume = l.resume; l.couvertures.forEach((c) => { if (!g.l.couvertures.includes(c) && g.l.couvertures.length < 8) g.l.couvertures.push(c); }); }
    g.n++;
  });
  const note = (g) => { const h = g.t + ' ' + plat(g.l.auteur); let s = Math.min(g.n, 5) * 1.2 + (g.l.couvertures.length ? 2 : 0) + (g.l.resume ? 1.5 : 0) + (g.l.pages ? 1 : 0); mots.forEach((m) => { if (h.split(' ').includes(m)) s += 4; }); if (g.t === plat(q)) s += 9; if (n && g.l.isbn === n) s += 40; if (/^(analyse|etude|resume|fiche|lire|profil|commentaire)\b/.test(g.t)) s -= 7; if (g.l.gros) s -= 4; if (g.l.isbn) s += 1; return s - g.i * .01; };
  return groupes.map((g) => ({ g, s: note(g) })).sort((a, b) => b.s - a.s).slice(0, 24).map(({ g }) => g.l);
}
async function chercher(q, demander, cle) {
  q = String(q || '').trim(); if (!q) return { livres: [], pannes: [] };
  const a = adresses(q, cle), noms = ['BnF', 'Google Books', 'Open Library'];
  const r = await Promise.allSettled([lire(a.bnf, demander, false).then(analyserBnf).then(async (l) => (l.length > 2 || !a.bnfLarge ? l : [...l, ...await lire(a.bnfLarge, demander, false).then(analyserBnf).catch(() => [])])), lire(a.google, demander, true).then(analyserGoogle), lire(a.open, demander, true).then(analyserOpen)]);
  return { livres: fusionner(r.map((x) => (x.status === 'fulfilled' ? x.value : [])), q), pannes: noms.filter((_, i) => r[i].status === 'rejected') };
}
/* Au choix d'un livre : cherche ce qui manque encore (resume, pages, couvertures). */
async function completer(l, demander, cle) {
  l = { ...l, couvertures: [...(l.couvertures || [])] };
  const manque = !l.resume || !l.pages || !l.couvertures.length, t = [];
  if (manque) {
    const g = (x) => 'https://www.googleapis.com/books/v1/volumes?maxResults=5&country=FR&q=' + encodeURIComponent(x) + (cle ? '&key=' + encodeURIComponent(cle) : '');
    const pareil = (v) => plat(v.titre).startsWith(plat(l.titre).slice(0, 14)) && (!l.auteur || !v.auteur || plat(v.auteur).split(' ').pop() === plat(l.auteur).split(' ').pop());
    t.push(lire(g(l.isbn ? 'isbn:' + l.isbn : 'intitle:"' + l.titre + '" inauthor:"' + l.auteur + '"'), demander, true, 6000).then((j) => analyserGoogle(j).filter((v) => l.isbn || pareil(v)).forEach((v) => { if (!l.resume) l.resume = v.resume; if (!l.pages) l.pages = v.pages; if (!l.genre) l.genre = v.genre; l.couvertures.push(...v.couvertures); })));
    if (l.cleOpen && /^\/works\/OL\w+$/.test(l.cleOpen) && !l.resume) t.push(lire('https://openlibrary.org' + l.cleOpen + '.json', demander, true, 6000).then((j) => { const d = typeof j.description === 'string' ? j.description : (j.description || {}).value; if (d && !l.resume) l.resume = sansBalises(d.split('\n---')[0]); }));
  }
  if (l.isbn) l.couvertures.push('https://covers.openlibrary.org/b/isbn/' + l.isbn + '-L.jpg?default=false');
  await Promise.allSettled(t); l.couvertures = [...new Set(l.couvertures)].slice(0, 8); return l;
}

return { chercher, completer };
})();
