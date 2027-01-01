/* Calculs sans affichage : rangement des etageres et statistiques. */
(function (R) {
  const C = {};
  const deux = (n) => String(n).padStart(2, '0');
  C.jour = (d) => { d = new Date(d); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()); };
  C.minutes = (s) => Math.round(s / 60);
  C.duree = (s) => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + deux(m % 60) : ''); };
  C.melange = (t) => { let h = 7; for (const c of String(t)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
  /* ---- etageres : 5 rayons visibles, 300 px de large */
  C.BAS = [231, 346, 461, 576, 691]; C.X0 = 64.5; C.LARGE = 284; C.BORD = 364;
  C.largeur = (l) => { const t = l.titre.length, h = C.melange(l.id + l.titre); let w = 21 + (l.pages || 250) / 75 + (h % 5) * .5; if (t > 13) w = Math.max(w, 25); if (t > 24) w = Math.max(w, 30); if (t > 34) w = 34; return Math.round(Math.min(34, w) * 2) / 2; };
  C.fond = (x, y) => [600 + (x - 600) * .9503, 318 + (y - 318) * .9503];                    // perspective : arriere du rayon
  C.chiffre = (t) => { if (/^\d+$/.test(t)) return +t; const V = { I: 1, V: 5, X: 10, L: 50 }; let n = 0; [...String(t).toUpperCase()].forEach((c, i, A) => { const v = V[c] || 0; n += v < (V[A[i + 1]] || 0) ? -v : v; }); return n || null; };
  C.trouverSaga = (titre) => { // « Harry Potter, tome 1 : ... », « Dune T2 », « Fondation (volume 3) »
    const m = String(titre || '').match(/^(.{2,}?)[\s,.:;(\[–—-]+(?:(?:tome|vol(?:ume)?\.?|livre|[ée]pisode|n°|#)\s*(\d{1,3}|[IVXL]{1,6})|[Tt]\.?\s?(\d{1,3}))(?![\wà-ÿ])/i); if (!m) return null;
    const saga = m[1].replace(/[\s,.:;(\[–—-]+$/, '').trim(), tome = C.chiffre(m[2] || m[3]); return saga && tome ? { saga, tome } : null;
  };
  C.nomAuteur = (auteur) => { // nom de famille d'abord : « Guy de Maupassant » -> « Maupassant Guy de »
    const mots = String(auteur || '').split(/\s*(?:,|;|&|\/|\bet\b)\s*/)[0].trim().split(/\s+/).filter(Boolean); if (!mots.length) return ''; let i = mots.length - 1;
    if (i > 1 && /^(jr|sr|junior)\.?$/i.test(mots[i])) i--; while (i > 1 && /^(Le|La|Van|Von|Di|Da|Del|El|Al|Mac|Mc|Saint|St|Ben|Der|Den)$/.test(mots[i - 1])) i--;
    return [...mots.slice(i), ...mots.slice(0, i)].join(' ');
  };
  const compare = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base', numeric: true, ignorePunctuation: true });
  /* sagas : meme auteur et meme nom de serie ; un livre sans numero qui porte le nom de la serie en est le tome 1 */
  C.sagas = (livres) => {
    const cle = (l, n) => C.nu(C.nomAuteur(l.auteur).split(' ')[0]) + '|' + C.nu(n), noms = new Map(), m = new Map();
    livres.forEach((l) => { const n = (l.saga || '').trim(); if (n && !noms.has(cle(l, n))) noms.set(cle(l, n), n); });
    livres.forEach((l) => { const n = (l.saga || '').trim(), k = cle(l, n || l.titre); if (noms.has(k)) m.set(l.id, { cle: k, nom: noms.get(k), tome: n ? l.tome ?? 999 : 1 }); }); return m;
  };
  C.trier = (livres) => { const S = C.sagas(livres); return livres.map((l) => ({ l, n: C.nomAuteur(l.auteur), g: S.has(l.id) ? S.get(l.id).nom : l.titre, s: S.get(l.id) })).sort((a, b) => (!a.n - !b.n) || compare(a.n, b.n) || compare(a.g, b.g) || (!!b.s - !!a.s) || (a.s && b.s ? a.s.tome - b.s.tome : 0) || compare(a.l.titre, b.l.titre)).map((x) => x.l); };
  /* ---- allure des livres : un seul format et une seule couleur par saga, et un vrai contraste avec le voisin d'a cote */
  C.PALETTE = [[67,103,102],[225,171,69],[158,64,66],[146,182,176],[228,128,108],[239,217,169],[91,113,152],[136,159,101],[137,122,147],[226,159,75],[193,209,151],[103,106,104],[157,70,89],[85,125,141],[210,98,76],[239,195,87],[122,153,126],[97,117,150],[206,119,103],[218,187,142],[133,153,170]];
  const oklab = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), l = Math.cbrt(.4122 * r + .5363 * g + .0514 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.6 * (1.978 * l - 2.4286 * m + .4506 * s), 1.6 * (.0259 * l + .7828 * m - .8087 * s)]; };
  const LAB = C.PALETTE.map(oklab); C.ecart = (a, b) => Math.hypot(...LAB[a].map((v, k) => v - LAB[b][k]));
  C.CONTRASTE = .15; C.HAUTEURS = [77, 83, 89, 95];
  C.dehors = (a) => new Set([].concat(a || []));
  C.allures = (livres, auRebord) => {
    const pose = C.dehors(auRebord);
    const S = C.sagas(livres), groupes = [], par = new Map(), m = new Map();
    C.trier(livres).forEach((l) => { const x = S.get(l.id), k = x ? x.cle : l.id; if (!par.has(k)) { const g = { k, L: [] }; par.set(k, g); groupes.push(g); } par.get(k).L.push(l); });
    let avant = null; groupes.forEach((g) => {
      const visible = g.L.some((l) => !pose.has(l.id)); let c = (g.L[0].couleur || 0) % 21, n = C.melange(g.k) % C.HAUTEURS.length;
      if (avant && visible) { if (C.ecart(c, avant.c) < C.CONTRASTE) { const voulu = c; c = LAB.map((_, i) => i).filter((i) => C.ecart(i, avant.c) >= C.CONTRASTE).sort((a, b) => C.ecart(a, voulu) - C.ecart(b, voulu))[0]; } if (n === avant.n) n = (n + 1 + C.melange(g.k + 'h') % (C.HAUTEURS.length - 1)) % C.HAUTEURS.length; }
      const w = Math.max(...g.L.map(C.largeur)); g.L.forEach((l) => m.set(l.id, { couleur: c, w, h: C.HAUTEURS[n], serie: g.L.length > 1 ? g.L.map((x) => x.titre) : null })); if (visible) avant = { c, n };
    }); return m;
  };
  C.lettre = (l) => { const c = C.nomAuteur(l.auteur).normalize('NFD').replace(/[^A-Za-z0-9]/g, '').charAt(0).toUpperCase(); return !c ? '?' : /\d/.test(c) ? '#' : c; };
  C.INTER = 5;                                                                             // epaisseur d'un intercalaire
  /* tous les livres a la suite : auteur, puis saga (dans l'ordre des tomes) ou titre */
  C.ranger = (livres, auRebord, allures = C.allures(livres, auRebord)) => {
    const pose = C.dehors(auRebord);
    const rayons = [{ livres: [], inter: [], x: 0 }]; let lettre = null;
    C.trier(livres.filter((l) => !pose.has(l.id))).forEach((l) => { const t = allures.get(l.id); let r = rayons[rayons.length - 1]; const n = C.lettre(l), neuve = n !== lettre, place = neuve ? C.INTER : 0; if (r.x + place + t.w > C.LARGE) { r = { livres: [], inter: [], x: 0 }; rayons.push(r); } if (neuve) { r.inter.push({ lettre: n, x: r.x }); r.x += C.INTER; lettre = n; } r.livres.push({ l, x: r.x, w: t.w, h: t.h }); r.x += t.w + .5; });
    while (rayons.length < 5) rayons.push({ livres: [], inter: [], x: 0 }); return rayons;
  };
  /* contour eclaire d'un livre : la tranche seule entre deux livres, avec la couverture au bout de la rangee */
  C.contour = (x, w, h, bas, dernier) => { const x0 = C.X0 + x, x1 = x0 + w, y0 = bas - h, f = C.fond; if (!dernier) return [[x0, y0], [x1, y0], [x1, bas], [x0, bas]]; const h1 = f(x1, y0), b1 = f(x1, bas); h1[0] = Math.min(h1[0], C.BORD); b1[0] = Math.min(b1[0], C.BORD); return y0 > 330 ? [[x0, y0], f(x0, y0), h1, b1, [x1, bas], [x0, bas]] : [[x0, y0], [x1, y0], h1, [b1[0], Math.min(bas, b1[1])], [x1, bas], [x0, bas]]; };
  /* ---- statistiques */
  const avance = (s) => Math.max(0, (s.a ?? s.de ?? 0) - (s.de ?? 0));
  C.avancees = (d) => { // pages lues, datees : seances, puis reste du livre a la date de fin
    const v = d.seances.filter((s) => avance(s)).map((s) => ({ date: C.jour(s.date), pages: avance(s) }));
    d.livres.forEach((l) => { if (l.fin && l.pages) { const deja = d.seances.filter((s) => s.livre === l.id).reduce((t, s) => t + avance(s), 0); if (l.pages > deja) v.push({ date: l.fin, pages: l.pages - deja }); } });
    return v;
  };
  C.annee = (d, a) => {
    const deA = (x) => x.slice(0, 4) === String(a), av = C.avancees(d).filter((v) => deA(v.date)), se = d.seances.filter((s) => deA(C.jour(s.date))), mois = Array(12).fill(0);
    av.forEach((v) => { mois[+v.date.slice(5, 7) - 1] += v.pages; });
    return { livres: d.livres.filter((l) => l.fin && deA(l.fin)).length, pages: av.reduce((t, v) => t + v.pages, 0), secondes: se.reduce((t, s) => t + s.duree, 0), jours: new Set(se.map((s) => C.jour(s.date))).size, mois, plusLongue: se.reduce((m, s) => Math.max(m, s.duree), 0) };
  };
  C.annees = (d, ici) => { const t = new Set([ici]); C.avancees(d).forEach((v) => t.add(+v.date.slice(0, 4))); d.seances.forEach((s) => t.add(+C.jour(s.date).slice(0, 4))); return [...t].sort((a, b) => a - b); };
  C.duJour = (d, jour) => d.seances.filter((s) => C.jour(s.date) === jour).reduce((t, s) => t + s.duree, 0);
  /* un mois, jour par jour : temps, pages, livres finis */
  C.mois = (d, an, m) => { const av = C.avancees(d); return Array.from({ length: new Date(an, m + 1, 0).getDate() }, (_, i) => { const jour = C.jour(new Date(an, m, i + 1)), S = d.seances.filter((s) => C.jour(s.date) === jour); return { jour, secondes: S.reduce((t, s) => t + s.duree, 0), pages: av.filter((v) => v.date === jour).reduce((t, v) => t + v.pages, 0), seances: S, finis: d.livres.filter((l) => l.fin === jour) }; }); };
  C.niveau = (j, objectif) => (!j.seances.length ? 0 : j.secondes >= objectif * 120 ? 3 : j.secondes >= objectif * 60 ? 2 : 1);
  C.nu = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  C.filtrer = (livres, texte, type) => { const M = C.nu(texte).split(' ').filter(Boolean); return livres.filter((l) => { if (type === 'pret' ? !l.pret : type && l.statut !== type) return false; const t = C.nu([l.titre, l.auteur, l.saga].join(' ')); return M.every((m) => t.includes(m)); }); };
  /* le chat tire un livre : d'abord parmi ceux a lire ensuite, sinon parmi ceux pas encore lus */
  C.urne = (livres) => { const L = livres.filter((l) => !l.pret), a = L.filter((l) => l.statut === 'lire'); return a.length ? a : L.filter((l) => l.statut === 'pause'); };
  C.semaine = (d, maintenant) => { const n = new Date(maintenant), l = new Date(n.getFullYear(), n.getMonth(), n.getDate() - (n.getDay() + 6) % 7); return Array.from({ length: 7 }, (_, i) => { const j = C.jour(new Date(l.getFullYear(), l.getMonth(), l.getDate() + i)); return { jour: j, secondes: C.duJour(d, j), futur: j > C.jour(n) }; }); };
  C.reste = (d, l) => { if (!l.pages || (l.page || 0) >= l.pages) return null; const f = (S) => { const p = S.reduce((t, s) => t + (s.duree ? avance(s) : 0), 0), m = S.reduce((t, s) => t + (avance(s) ? s.duree : 0), 0); return p >= 10 && m >= 600 ? p / m : null; }; const v = f(d.seances.filter((s) => s.livre === l.id)) || f(d.seances) || 40 / 3600; return (l.pages - (l.page || 0)) / v; };
  C.auteurs = (d) => { const m = {}; d.livres.filter((l) => l.statut === 'lu' && l.auteur).forEach((l) => { m[l.auteur] = (m[l.auteur] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')); };
  C.genres = (d) => { const m = {}; d.livres.filter((l) => l.statut === 'lu' && l.genre).forEach((l) => { m[l.genre] = (m[l.genre] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')); };
  C.preferes = (d) => d.livres.filter((l) => l.note > 0).sort((a, b) => b.note - a.note || (b.avisDate || 0) - (a.avisDate || 0));
  R.Calculs = C; if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
