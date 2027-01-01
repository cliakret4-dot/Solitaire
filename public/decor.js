/* La piece peinte et animee, l'etagere remplie de livres, le livre sur le rebord. */
const image = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const toile2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const CLAIR = [1,0,1,0,0,0,1,1,1,0,0,1,1,1,1,0,0,1,0,0,0].map(Boolean);
// [plat, dos] des livres du rebord, coins en pixels : un seul livre, ou une pile (dessous, dessus)
const SEUL = [[[1173.9, 567.1], [1249.4, 569.4], [1292.2, 592.9], [1209.3, 590.1]], [[1173.6, 567.4], [1208.9, 590.4], [1208.9, 606.7], [1173.6, 582.4]]], PILE = [[[[1160.2, 565.1], [1230.4, 564.3], [1296.1, 587.7], [1219.4, 588.6]], [[1159.9, 565.4], [1219.1, 589.0], [1219.1, 607.5], [1159.9, 582.3]]], [[[1192.6, 551.6], [1266.2, 556.2], [1283.1, 575.7], [1203.2, 570.3]], [[1192.3, 551.9], [1202.9, 570.6], [1202.9, 585.2], [1192.3, 565.4]]]];
const silhouette = ([T, D]) => [T[0], T[1], T[2], [T[2][0] + D[2][0] - D[1][0], T[2][1] + D[2][1] - D[1][1]], D[2], D[3]];
const OBJETS = [[0, 321, 188, 49, 51, 329], [1, 316, 253, 58, 98, 324], [3, 304, 494, 69, 82, 312], [3, 121, 513, 68, 65, 129], [4, 76, 605, 131, 92, 84], [4, 284, 629, 89, 64, 292]];                     // [rayon, x, y, l, h] des objets du cote gauche
const Decor = {
  mq: matchMedia('(prefers-reduced-motion: reduce)'), n: 0, vent: 1, coup: -99, prochain: 4, oreille: 9, cl: 0, rayons: [], haut: 0, versionE: 0,
  async charger() {
    const I = (n) => image('img/' + n + '.webp');
    const [j, n, jp, np, ma, mg, al, tj, tn, dj, dn, co, rj, rn, pj, pn, ph] = await Promise.all(['jour', 'nuit', 'jour_plat', 'nuit_plat', 'masque', 'marge', 'alpha', 'tranches_jour', 'tranches_nuit', 'decor_jour', 'decor_nuit', 'couvertures', 'rebord_jour', 'rebord_nuit', 'pile_jour', 'pile_nuit', 'pile_haut'].map(I));
    Object.assign(this, { tranches: [tj, tn], objets: [dj, dn], couvertures: co, rebords: [rj, rn], piles: [pj, pn], pileHaut: ph });
    try { this.gl = new Peinture(document.getElementById('toile'), [j, n, ma, mg, al, jp, np], FS_PIECE); } catch (e) { console.error(e); document.getElementById('toile').hidden = true; }
    const c = toile2d(21, 1), g = c.getContext('2d', { willReadFrequently: true }); this.teintes = [];
    [tj, tn].forEach((t) => { for (let i = 0; i < 21; i++) g.drawImage(t, i * 64 + 8, 30, 48, 140, i, 0, 1, 1); this.teintes.push(Array.from({ length: 21 }, (_, i) => [...g.getImageData(i, 0, 1, 1).data].slice(0, 3))); });
    this.tampons = [toile2d(720, 1300), toile2d(720, 1300)]; this.plateaux = [toile2d(312, 328), toile2d(312, 328)];
  },
  async chargerSeance() {
    if (this.gs || this.gsRate) return; const L = await Promise.all(['seance', 'seance_masque', 'seance_alpha', 'seance_plat', 'seance_ferme'].map((n) => image('img/' + n + '.webp')));
    try { this.gs = new Peinture(document.getElementById('toile-s'), L, FS_SEANCE); } catch (e) { this.gsRate = true; document.getElementById('toile-s').hidden = true; }
  },
  proche(rvb) { let b = 0, m = 1e9; this.teintes[0].forEach((c, i) => { const d = (c[0] - rvb[0]) ** 2 * .3 + (c[1] - rvb[1]) ** 2 * .59 + (c[2] - rvb[2]) ** 2 * .2; if (d < m) { m = d; b = i; } }); return b; },
  /* ---- etagere */
  ranger(rayons) { this.rayons = rayons; [0, 1].forEach((k) => this.peindreEtagere(k)); this.nE = -1; },
  peindreEtagere(k) {
    const g = this.tampons[k].getContext('2d'), T = this.tranches[k], O = this.objets[k]; g.setTransform(2, 0, 0, 2, -60, -160); g.clearRect(0, 0, 600, 900);
    const f = C.fond;
    const poly = (P, c) => { g.fillStyle = c; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); };
    this.rayons.forEach((r, i) => {
      const bas = Calculs.BAS[i], fin = r.livres.length ? Calculs.X0 + r.x : 0;
      OBJETS.filter((o) => o[0] === i && fin + 12 < o[5]).forEach(([, x, y, w, h]) => g.drawImage(O, (x - 36) * 2, (y - 80) * 2, w * 2, h * 2, x, y, w, h));
      if (!r.livres.length) return;
      g.save(); g.beginPath(); { const H = 'filter' in g ? 84 : 110; g.rect(60, bas - H, 312, H); } g.clip(); if ('filter' in g) { g.filter = 'blur(9px)'; g.fillStyle = 'rgba(28,11,4,.55)'; } else { g.shadowColor = 'rgba(28,11,4,.55)'; g.shadowBlur = 36; g.shadowOffsetX = 4000; g.fillStyle = '#000'; g.translate(-2000, 0); } g.fillRect(56, bas - 82, Math.min(fin + 16, 372) - 56, 84); g.restore();
      const papier = k ? '#C9A877' : '#FFF8E9', ombre = k ? '#8C6D47' : '#DCCBAA', encre = k ? '#33200F' : '#5F213C';
      const carte = (x) => { const a = Calculs.X0 + x + .6, b = a + 2.8, y = bas - 95; g.save(); g.beginPath(); g.rect(0, 0, 720, bas); g.clip(); poly([[b, y], f(b, y), f(b, bas), [b, bas]], ombre); g.restore(); g.fillStyle = papier; g.fillRect(a, y, b - a, 95); g.strokeStyle = 'rgba(70,40,24,.55)'; g.lineWidth = .6; g.strokeRect(a, y, b - a, 95); };
      r.livres.forEach(({ l, x, w, h }) => {
        const c0 = r.inter.find((n) => Math.abs(n.x + Calculs.INTER - x) < .01); if (c0) carte(c0.x);
        if (l.pret) { const L = Math.min(15, w - 7), a = Calculs.X0 + x + (w - L) / 2, H = 74; g.save(); g.shadowColor = 'rgba(20,8,2,.55)'; g.shadowBlur = 5; g.shadowOffsetX = 2; g.fillStyle = papier; g.beginPath(); g.roundRect(a, bas - H, L, H, [3, 3, 0, 0]); g.fill(); g.restore(); g.strokeStyle = 'rgba(70,40,24,.45)'; g.lineWidth = .6; g.stroke(); return; }
        const x0 = Calculs.X0 + x, x1 = x0 + w, y0 = bas - h, t = teinteDe(l), c = this.teintes[k][t], s = (m) => 'rgb(' + c.map((v) => Math.round(v * m)).join(',') + ')';
        // la couverture, vue de cote : meme matiere que la tranche, un peu plus dans l'ombre vers le fond
        const [X1, Yh] = f(x1, y0), Yb = f(x1, bas)[1], dw = X1 - x1, N = Math.max(8, Math.ceil(dw * 2)); g.save(); g.beginPath(); g.rect(0, 0, Calculs.BORD, bas); g.clip();
        for (let j = 0; j < N; j++) { const u = j / N, a = y0 + (Yh - y0) * u, b = bas + (Yb - bas) * u; g.drawImage(T, t * 64 + 14 + u * 34, 62, 1.4, 70, x1 + dw * u, a, dw / N + .4, b - a); }
        const o = g.createLinearGradient(x1, 0, X1, 0); o.addColorStop(0, 'rgba(34,15,8,.30)'); o.addColorStop(.14, 'rgba(34,15,8,.10)'); o.addColorStop(.55, 'rgba(34,15,8,.20)'); o.addColorStop(1, 'rgba(34,15,8,.42)'); poly([[x1, y0], [X1, Yh], [X1, Yb], [x1, bas]], o);
        g.strokeStyle = 'rgba(45,24,16,.7)'; g.lineWidth = .8; g.beginPath(); g.moveTo(x1, y0); g.lineTo(X1, Yh); g.lineTo(X1, Yb); g.lineTo(x1, bas); g.stroke(); g.restore();
        if (y0 > 330) { poly([[x0, y0], f(x0, y0), f(x1, y0), [x1, y0]], s(.5)); poly([[x0 + 2, y0], f(x0 + 2, y0), f(x1 - 2, y0), [x1 - 2, y0]], k ? '#8f7a5a' : '#DCCDAC'); }
        g.drawImage(T, t * 64 + 1, 0, 62, 200, x0, y0, w, h);
        const d = g.createLinearGradient(x0, 0, x1, 0); d.addColorStop(0, 'rgba(40,18,8,.34)'); d.addColorStop(.2, 'rgba(40,18,8,0)'); d.addColorStop(.4, 'rgba(255,246,226,.12)'); d.addColorStop(.72, 'rgba(40,18,8,0)'); d.addColorStop(1, 'rgba(40,18,8,.30)'); g.fillStyle = d; g.fillRect(x0, y0, w, h);
        g.strokeStyle = 'rgba(52,28,20,.72)'; g.lineWidth = .8; g.strokeRect(x0 + .3, y0, w - .3, h);
      });
      // l'onglet de l'intercalaire depasse devant le haut des livres
      [...r.inter, ...(r.suite ? [{ lettre: r.suite, x: 0 }] : [])].forEach(({ lettre, x }) => { const a = Calculs.X0 + x + .6, y = bas - 105, L = 17, H = 15; g.save(); g.shadowColor = 'rgba(30,12,4,.5)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.fillStyle = papier; g.beginPath(); g.roundRect(a, y, L, H, [3.5, 3.5, 3.5, 0]); g.fill(); g.restore(); g.fillStyle = encre; g.font = '700 11px Figtree'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(lettre, a + L / 2, y + 11.4); });
    });
  },
  /* ---- couvertures */
  ecrire(g, titre, auteur, X, Y, L, H, coul) { // titre centre dans un cadre, taille ajustee
    g.fillStyle = coul; g.textAlign = 'center'; g.textBaseline = 'top'; let t = H * .30, lignes;
    for (; t > 8; t -= 1) { g.font = '700 ' + t + 'px Aleo'; lignes = []; let li = ''; for (const m of titre.split(' ')) { const e = li ? li + ' ' + m : m; if (g.measureText(e).width > L && li) { lignes.push(li); li = m; } else li = e; } lignes.push(li); if (lignes.length * t * 1.14 <= H && lignes.every((x) => g.measureText(x).width <= L)) break; }
    lignes.forEach((x, i) => g.fillText(x, X, Y + i * t * 1.14)); if (auteur) { let a = L * .115; g.font = '700 ' + a + 'px Aleo'; while (a > 8 && g.measureText(auteur).width > L) { a -= 1; g.font = '700 ' + a + 'px Aleo'; } g.fillText(auteur, X, Y + L * 1.74); }
  },
  async plat(l) { // la premiere de couverture, en 312 x 464
    const c = toile2d(312, 464), g = c.getContext('2d', { willReadFrequently: true }), im = l.couverture ? await image('_couv/' + l.couverture) : null;
    if (!im) { const i = teinteDe(l); g.drawImage(this.couvertures, (i % 7) * 312, Math.floor(i / 7) * 464, 312, 464, 0, 0, 312, 464); this.ecrire(g, l.titre, l.auteur, 170, 50, 205, 128, CLAIR[i] ? '#FFF1D2' : '#4A2A20'); return c; }
    const r = Math.max(312 / im.naturalWidth, 464 / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r; g.drawImage(im, (312 - w) / 2, (464 - h) / 2, w, h);
    const p = toile2d(156, 232), q = p.getContext('2d', { willReadFrequently: true }); q.drawImage(c, 0, 0, 156, 232); const d = q.getImageData(0, 0, 156, 232); d.data.set(aquarelle(d.data, 156, 232)); q.putImageData(d, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, 312, 464); return c;
  },
  /* un livre en cours, ou deux empiles de travers ; le dernier ouvert est au-dessus */
  async poser(livres) {
    const jeton = this.jeton = (this.jeton || 0) + 1, deux = livres.length > 1, b = document.getElementById('rebord'), bas = document.getElementById('rebord-bas');
    this.dessus = livres[0] || null; this.dessous = deux ? livres[1] : null; this.formes = deux ? [silhouette(PILE[1]), silhouette(PILE[0])] : [silhouette(SEUL)];
    [[b, this.dessus, this.formes[0]], [bas, this.dessous, this.formes[1]]].forEach(([x, l, F]) => { x.hidden = !l; if (!l) return; x.dataset.rebord = l.id; x.setAttribute('aria-label', 'Livre en cours : ' + l.titre); const X = F.map((p) => p[0]), Y = F.map((p) => p[1]), x0 = Math.min(...X) - 3, y0 = Math.min(...Y) - 3; Object.assign(x.style, { left: x0 + 'px', top: y0 + 'px', width: Math.max(...X) - x0 + 3 + 'px', height: Math.max(...Y) - y0 + 3 + 'px', clipPath: 'polygon(' + F.map((p) => (p[0] - x0).toFixed(1) + 'px ' + (p[1] - y0).toFixed(1) + 'px').join(',') + ')' }); });
    if (!livres.length) { this.pose = null; this.meler(document.getElementById('pile'), this.plateaux, -1); return; }
    const plats = await Promise.all(livres.map(async (l) => { try { return await this.plat(l); } catch (x) { console.error(x); return this.plat({ ...l, couverture: null }); } })); if (jeton !== this.jeton) return;
    const o = toile2d(312, 328), q = o.getContext('2d'), ici = (Q) => Q.map(([x, y]) => [(x - 1146) * 2, (y - 490) * 2]), milieu = (P) => P.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4], [0, 0]);
    const tri = (im, T, S) => { const [A, B, C2] = T, [[x0, y0], [x1, y1], [x2, y2]] = S, D = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0), z = [(A[0] + B[0] + C2[0]) / 3, (A[1] + B[1] + C2[1]) / 3], f = (p) => { const u = p[0] - z[0], v = p[1] - z[1], n = Math.hypot(u, v) || 1; return [p[0] + u / n * 1.4, p[1] + v / n * 1.4]; }; q.save(); q.beginPath(); T.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](...f(p))); q.closePath(); q.clip(); const s = (i) => { const u0 = A[i], u1 = B[i], u2 = C2[i], m = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / D, n = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / D; return [m, n, u0 - m * x0 - n * y0]; }, X = s(0), Y = s(1); q.setTransform(X[0], Y[0], X[1], Y[1], X[2], Y[2]); q.drawImage(im, 0, 0); q.restore(); };
    const face = (im, Q, S) => { const P = ici(Q), m = milieu(P), n = milieu(S); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(im, [P[i], P[j], m], [S[i], S[j], n]); } }, habiller = (im, [plat, dos]) => { face(im, dos, [[34, 0], [34, 464], [2, 464], [2, 0]]); face(im, plat, [[0, 0], [312, 0], [312, 464], [0, 464]]); };
    if (deux) { habiller(plats[1], PILE[0]); q.globalCompositeOperation = 'destination-out'; q.drawImage(this.pileHaut, 0, 0); q.globalCompositeOperation = 'source-over'; habiller(plats[0], PILE[1]); } else habiller(plats[0], SEUL);
    this.plateaux.forEach((t, k) => {
      const g = t.getContext('2d'), fond = (deux ? this.piles : this.rebords)[k]; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 312, 328); g.drawImage(fond, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(o, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(fond, 0, 0); g.globalCompositeOperation = 'source-over';
    });
    this.pose = livres.map((l) => l.id).join(); this.nR = -1;
  },
  meler(c, A, n) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.globalAlpha = 1; if (n < 0) return; if (n < .995) g.drawImage(A[0], 0, 0); if (n > .005) { g.globalAlpha = n > .995 ? 1 : n; g.drawImage(A[1], 0, 0); } g.globalAlpha = 1; },
  piece(t, nuit, anime) {
    const b = anime && !this.mq.matches; this.vent += ((!nuit && b ? 1 : 0) - this.vent) * .03; const cible = nuit ? 1 : 0; this.n = Math.abs(cible - this.n) < .004 ? cible : this.n + (cible - this.n) * .07;
    if (this.nE !== this.n) { this.meler(document.getElementById('etagere'), this.tampons, this.n); this.nE = this.n; }
    if (this.pose && this.nR !== this.n) { this.meler(document.getElementById('pile'), this.plateaux, this.n); this.nR = this.n; }
    if (b && t > this.prochain) { this.coup = t; this.prochain = t + 6 + Math.random() * 7; } if (b && t > this.oreille + 1) this.oreille = t + 7 + Math.random() * 9;
    const a = t - this.coup, elan = a < 3.4 ? Math.sin(a * 4.2) * Math.exp(-a * .75) : 0, o = t - this.oreille;
    if (this.gl) this.gl.dessiner({ t, vent: this.vent, nuit: this.n, coup: b ? 2.2 * Math.sin(t * .7) + 21 * elan : 0, oreille: b && o > 0 && o < .5 ? Math.sin(o * 6 * Math.PI) * (1 - o * 2) : 0, vap: b ? 1 : 0, souffle: b ? .5 - .5 * Math.cos(t * 1.35) : 0 });
  },
  caresser() { const t = performance.now() / 1000; this.coup = t; this.oreille = t + .15; },
  lecture(t, anime, part) {
    if (!this.gs) return; const b = anime && !this.mq.matches; if (b && t > this.prochain) { this.coup = t; this.oreille = t + 2 + Math.random() * 3; this.prochain = t + 7 + Math.random() * 7; }
    if (t > this.cl + 1.2) this.cl = t + 3.5 + Math.random() * 5; const k = (t - this.cl) / .9, clin = b && k > 0 && k < 1 ? Math.min(1, k * 5, (1 - k) * 4) : 0;
    const a = t - this.coup, elan = a < 3.4 ? Math.sin(a * 4.2) * Math.exp(-a * .75) : 0, o = t - this.oreille;
    this.gs.dessiner({ t: b ? t : 0, clin, vap: b ? 1 : 0, coup: b ? 2.4 * Math.sin(t * .7) + 24 * elan : 0, oreille: b && o > 0 && o < .5 ? Math.sin(o * 6 * Math.PI) * (1 - o * 2) : 0, souffle: b ? .5 - .5 * Math.cos(t * 1.35) : 0, lueur: part * 190 });
  }
};
/* Filtre « touches de pinceau » (Kuwahara) pour les vraies couvertures posees dans la piece. */
function aquarelle(s, w, h, r = 2) {
  const d = new Uint8ClampedArray(s.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let mv = 1e12, R = 0, G = 0, B = 0;
    for (let q = 0; q < 4; q++) { const ax = q & 1 ? 0 : -r, ay = q & 2 ? 0 : -r; let a = 0, b = 0, c = 0, l2 = 0, l1 = 0, n = 0; for (let j = ay; j <= ay + r; j++) for (let i = ax; i <= ax + r; i++) { const X = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i, Y = y + j < 0 ? 0 : y + j >= h ? h - 1 : y + j, p = (Y * w + X) * 4, L = s[p] * .3 + s[p + 1] * .59 + s[p + 2] * .11; a += s[p]; b += s[p + 1]; c += s[p + 2]; l1 += L; l2 += L * L; n++; } const v = l2 / n - (l1 / n) ** 2; if (v < mv) { mv = v; R = a / n; G = b / n; B = c / n; } }
    const p = (y * w + x) * 4; d[p] = R * .94 + 14; d[p + 1] = G * .94 + 12; d[p + 2] = B * .93 + 9; d[p + 3] = 255;
  }
  return d;
}
