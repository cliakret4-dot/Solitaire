/* Le meme logiciel, range pour un ecran de telephone. Charge juste apres appli.js, avant l'ouverture de la bibliotheque. */
document.body.classList.add('mobile'); document.documentElement.classList.add('mobile');
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
{ // la piece : la peinture en haut, l'etagere qui defile dessous
  const P = $('#piece'), g = el('<div class="glisse"><section class="salon" aria-label="Le salon"><div class="cadre"><div class="decor"></div></div></section><section class="etages" aria-label="Ma bibliothèque"></section></div>'), d = $('.decor', g), E = $('.etages', g);
  ['#secours', '#toile', '#pile', '#rebord-bas', '#rebord', '#eclat', '#chat', '#lampe'].forEach((s) => d.append($(s))); Object.assign($('#toile', d), { width: 1088, height: 1904 }); $('.salon', g).append(el(`<button class="passage" id="vers-biblio"><span>Ma Bibliothèque</span>${ico('bas', 22)}</button>`));
  E.append(el(`<button class="passage" id="vers-salon">${ico('haut', 22)}<span>Retour au Salon</span></button>`), $('#livres')); $('#bienvenue').remove(); E.append(el('<div id="bienvenue" hidden><h2>Tes étagères t’attendent</h2><p>Si ta bibliothèque est déjà sur le PC, connecte-le dans ses paramètres : tout arrivera ici.</p><button class="fort" data-va="ajout">Ajouter un livre</button></div>')); P.prepend(g);
  const S = $('#seance'), ds = el('<div class="tableau-bas"><div class="decor"></div></div>'); ['img.plein', '#toile-s', '#bougie'].forEach((s) => ds.firstChild.append($(s, S))); S.prepend(ds); S.append(el(`<button id="ouvre-sons">${ico('volume', 20)}<span>Sons</span></button>`));
  $('#ui').append($('#ui nav')); $('#ui').append(el('<div id="fond-sons" hidden></div>')); $('#ui').append($('#mixeur'));
  $('#notes').append(el(`<button id="retour-notes" class="lien">${ico('gauche', 20)}Mes notes</button>`)); $('#stats').prepend(el('<div id="choix-stats" role="tablist"><button data-pg="0">Année</button><button data-pg="1">Calendrier</button><button data-pg="2">Mes goûts</button></div>'));
}
/* ---- mesures */
let eB = 1, eH = 1, hauteur = innerHeight; const seul = !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches || sessionStorage.getItem('essai-seul')); if (seul) document.documentElement.classList.add('seul');
const sonde = el('<i style="position:fixed;visibility:hidden;height:env(safe-area-inset-top,0px)"></i>'); document.body.append(sonde);
cadrer = function () { const W = Math.min(innerWidth, 560), r = document.documentElement.style; eB = W / 334; eH = W / 650; r.setProperty('--eb', eB); r.setProperty('--eh', eH); r.setProperty('--w', W + 'px'); const v = window.visualViewport, court = screen.height - innerHeight; hauteur = seul && sonde.offsetHeight > 0 && innerWidth < innerHeight && court > 0 && court < 90 ? screen.height : innerHeight; r.setProperty('--h', hauteur + 'px'); { const hs = Math.max(200, $('.salon').clientHeight - (seul ? 12 : 0)), e = Math.max(W / 650, hs / 1190), vu = hs / e; r.setProperty('--es', e); r.setProperty('--ex', -(655 - Math.max(0, W / e - 650) / 2) + 'px'); r.setProperty('--ey', 110 - (1190 - vu) * .5 + 'px'); } r.setProperty('--vh', (v && v.height < innerHeight - 40 ? v.height : hauteur) + 'px'); r.setProperty('--vt', (v ? v.offsetTop : 0) + 'px'); };
placerFiche = defiler = () => {}; removeEventListener('resize', cadrer); addEventListener('resize', () => cadrer()); if (window.visualViewport) { visualViewport.addEventListener('resize', () => cadrer()); visualViewport.addEventListener('scroll', () => cadrer()); } cadrer();
/* ---- l'etagere peinte, prolongee rayon par rayon : tete (rayon 1), milieux (rayons 2 a 4), pied (rayon 5) */
const PARTS = [[-70, 238, [0]], [238, 583, [1, 2, 3]], [583, 738, [4]]]; let boisK = [null, null], jetonP = 0;
Decor.charger = (f => async function () { const [a, b] = await Promise.all([f.call(this), image('img/etagere_jour.webp'), image('img/etagere_nuit.webp')]).then((r) => r.slice(1)); boisK = [a, b]; })(Decor.charger);
majPiece = function () {
  const c = surRebord(), ids = idsRebord(), V = trouves(), k = nuit() ? 1 : 0; allures = C.allures(db.livres, ids); rayons = C.ranger(V, ids, allures); while (rayons.length && !rayons[rayons.length - 1].livres.length) rayons.pop(); const mini = 5; while (rayons.length < mini || (rayons.length - 2) % 3) rayons.push({ livres: [], inter: [], x: 0 }); vus = rayons; haut = 0;
  Decor.poser(c); majQuete(V, c); const Z = $('#livres'), n = (rayons.length - 2) / 3, L = [[0, 0]]; for (let i = 0; i < n; i++) L.push([1, 1 + i * 3]); L.push([2, rayons.length - 1]); const vide = { livres: [], inter: [], x: 0 };
  while (Z.children.length > L.length) Z.lastChild.remove(); while (Z.children.length < L.length) Z.append(el('<section class="part"><canvas aria-hidden="true"></canvas><div class="cases"></div></section>'));
  L.forEach(([t, d], j) => {
    const [y0, y1, R0] = PARTS[t], s = Z.children[j], cv = s.firstChild, g = cv.getContext('2d'), lot = [vide, vide, vide, vide, vide]; R0.forEach((b, i) => { lot[b] = rayons[d + i]; }); const sig = [k, t, ...R0.map((b) => lot[b].livres.map(({ l, x, w, h }) => [l.id, teinteDe(l), x, w, h, l.pret ? 1 : 0].join()).join(';'))].join('|');
    s.style.height = (y1 - y0) * eB + 'px'; if (s.sig !== sig) { s.sig = sig; if (cv.width !== 668 || cv.height !== (y1 - y0) * 2) { cv.width = 668; cv.height = (y1 - y0) * 2; } Decor.rayons = lot; Decor.peindreEtagere(k); if (boisK[k]) g.drawImage(boisK[k], 0, (y0 + 70) * 2, 668, (y1 - y0) * 2, 0, 0, 668, (y1 - y0) * 2); const a = Math.max(y0, 80); g.drawImage(Decor.tampons[k], 24, (a - 80) * 2, 668, (y1 - a) * 2, 0, (a - y0) * 2, 668, (y1 - a) * 2); }
    s.lastChild.innerHTML = R0.map((b) => lot[b].livres.map(({ l, x, w, h }, q) => {
      const lire = l.statut === 'lire', lu = l.statut === 'lu', haute = h - 20 - (lire ? 17 : 0) - (lu ? 14 : 0), fin = finRang(lot[b], q), large = fin && !l.pret ? C.fond(C.X0 + x + w, 0)[0] - C.X0 - x : w, [f, lignes] = l.pret ? [9.5, [l.pret.a.length > 11 ? l.pret.a.slice(0, 10) + '…' : l.pret.a]] : dosSerie(l, haute, w - 3, h);
      return `<button class="livre" data-livre="${l.id}" aria-pressed="${choisi === l.id}" aria-label="${e(l.titre + (l.auteur ? ', ' + l.auteur : '') + (lu ? ', terminé' : lire ? ', à lire ensuite' : '') + (l.pret ? ', prêté à ' + l.pret.a : ''))}" style="left:${C.X0 + x - 42}px;top:${C.BAS[b] - h - y0}px;width:${large}px;height:${h}px"><span class="face" aria-hidden="true" style="width:${w}px"><span class="dos" style="top:${l.pret ? h - 72 : lire ? 25 : 9}px;bottom:${l.pret ? 2 : lu ? 22 : 9}px;font-size:${f.toFixed(1)}px;color:${l.pret ? '#3A241A' : CLAIR[teinteDe(l)] || k ? '#FFF1D2' : '#33241F'}">${e(lignes.join('\n'))}</span>${lire && !l.pret ? RUBAN : ''}${lu && !l.pret ? SCEAU : ''}</span></button>`; }).join('')).join('');
  });
  $('#bienvenue').hidden = db.livres.length > 0; $('#lampe').setAttribute('aria-label', k ? 'Éteindre la lampe' : 'Allumer la lampe'); majFiche(); eclairer(); ambiance(); majSons();
};
eclairer = function () { const pts = (q) => q.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '), F = Decor.formes || [], vu = (l) => l && (l.id === choisi || poseTrouves.includes(l.id)); $('#eclat').innerHTML = (vu(Decor.dessous) ? `<mask id="sous"><rect width="1440" height="900" fill="#fff"/><polygon points="${pts(F[0])}" style="fill:#000;stroke:none;filter:none"/></mask><g mask="url(#sous)"><polygon points="${pts(F[1])}"/></g>` : '') + (vu(Decor.dessus) ? `<polygon points="${pts(F[0])}"/>` : ''); };
montrer = function (l) { if (cherche() && !trouves().includes(l)) { quete = { texte: '', type: '' }; $('#q-biblio').value = ''; } choisi = l.id; majPiece(); if (idsRebord().includes(l.id)) etage(false); else { etage(true); viserLivre(); } };
function viserLivre() { const b = choisi && $(`[data-livre="${choisi}"]`), P = $('.etages'); if (!b) return; const r = b.getBoundingClientRect(), bas = hauteur - ($('#fiche').hidden ? 90 : $('#fiche').offsetHeight) - 24; if (r.bottom > bas || r.top < 110) P.scrollBy({ top: r.bottom - Math.max(bas, 110 + r.height), behavior: 'smooth' }); }
choisir = (f => function (i) { f(i); document.body.classList.toggle('fiche-la', !!choisi); if (choisi && !idsRebord().includes(choisi)) setTimeout(viserLivre, 30); })(choisir);
majFiche = (f => function () { f(); document.body.classList.toggle('fiche-la', !!choisi && ecran === 'piece'); })(majFiche);
/* ---- deux pages qui glissent : le salon, puis la bibliotheque */
let enBas = false, bouge = false, finGlisse = 0, doigt = null, image_ = 0; const etages = $('.etages'), pieceM = $('#piece');
/* un vrai defilement plutot qu'une transformation : Safari redessine alors tout ce qui arrive a l'ecran */
function glisserVers(y) { cancelAnimationFrame(image_); const a = pieceM.scrollTop, t0 = performance.now(), ms = Decor.mq.matches || ecran !== 'piece' ? 0 : Math.min(560, 180 + Math.abs(y - a) * .6); finGlisse = Date.now() + ms + 150; if (!ms) { pieceM.scrollTop = y; return; } const pas = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - k) ** 3; pieceM.scrollTop = a + (y - a) * e; if (k < 1) image_ = requestAnimationFrame(pas); }; image_ = requestAnimationFrame(pas); }
const posee = () => (enBas ? etages.offsetTop : 0);
function etage(b) { enBas = b; document.body.classList.toggle('en-bas', b); $('.salon').inert = b; etages.inert = !b; glisserVers(posee()); if (!b) setTimeout(() => { if (!enBas) etages.scrollTop = 0; }, 700); } etage(false);
Decor.piece = (f => function (...a) { const g = this.gl; if (enBas && !bouge && Date.now() > finGlisse) this.gl = null; f.apply(this, a); this.gl = g; })(Decor.piece);
cadrer = (f => function () { f(); if (Date.now() > finGlisse && !bouge) pieceM.scrollTop = posee(); })(cadrer);
{ const z = pieceM; z.addEventListener('touchstart', (v) => { doigt = v.touches.length === 1 && !choisi && (!enBas || etages.scrollTop <= 0) ? { x: v.touches[0].clientX, y: v.touches[0].clientY, t: Date.now(), d: 0, sur: false } : null; }, { passive: true });
  z.addEventListener('touchmove', (v) => { if (!doigt) return; const y = v.touches[0].clientY - doigt.y, x = v.touches[0].clientX - doigt.x; if (!doigt.sur) { if (Math.abs(y) < 8 && Math.abs(x) < 8) return; if (Math.abs(x) > Math.abs(y) || (enBas ? y < 0 : y > 0)) { doigt = null; return; } doigt.sur = bouge = true; cancelAnimationFrame(image_); } v.preventDefault(); doigt.d = enBas ? Math.max(0, y) : Math.min(0, y); z.scrollTop = posee() - doigt.d; }, { passive: false });
  const lacher = () => { if (!doigt) return; const { d, t, sur } = doigt; doigt = null; bouge = false; if (sur) etage(Math.abs(d) > innerHeight * .16 || (Math.abs(d) > 40 && Date.now() - t < 280) ? !enBas : enBas); }; z.addEventListener('touchend', lacher); z.addEventListener('touchcancel', lacher); }
$('#vers-biblio').onclick = () => etage(true); $('#vers-salon').onclick = () => etage(false);
chercherLivres = (f => function (o) { f(o); if (cherche()) { etage(true); etages.scrollTop = 0; } })(chercherLivres);
/* ---- navigation */
aller = (f => function (v) { f(v); if (v === 'ajout' || v === 'reglages' || v === 'lire') return; document.body.dataset.ecran = ecran; $('#mixeur').classList.remove('la'); $('#fond-sons').hidden = true; document.body.classList.toggle('fiche-la', !!choisi && ecran === 'piece'); if (v === 'piece') pieceM.scrollTop = posee(); })(aller);
aller = (f => function (v) { if (v !== ecran && v !== 'ajout' && v !== 'reglages') $('#notes').classList.remove('edite'); f(v); })(aller);
nouvelleNote = (f => function (l) { $('#notes').classList.add('edite'); f(l); })(nouvelleNote);
$('#stats').addEventListener('click', (v) => { const b = v.target.closest('[data-pg]'); if (b) { page = +b.dataset.pg; majStats(); $('#stats').scrollTop = 0; } });
majStats = (f => function () { f(); $$('#choix-stats button').forEach((b) => b.setAttribute('aria-selected', +b.dataset.pg === page)); })(majStats);
tourner = () => {};
document.addEventListener('click', (v) => { // avant les clics du logiciel
  const q = (s) => v.target.closest(s);
  if (q('nav [data-va="piece"]') && ecran === 'piece') { if (enBas && etages.scrollTop > 40) etages.scrollTo({ top: 0, behavior: 'smooth' }); else etage(!enBas); }
  if (q('#stop')) $('#message').classList.remove('la');
  if (q('[data-note]')) $('#notes').classList.add('edite');
  if (q('#retour-notes')) { $('#notes').classList.remove('edite'); document.activeElement.blur(); nettoyerNotes(); majNotes(); }
  if (q('#ajout .detail [data-ferme]')) { v.stopPropagation(); return $('#ajout').classList.remove('voir'); }
  if (q('[data-res]')) { $('#ajout').classList.add('voir'); document.activeElement.blur(); }
  if (q('#ouvre-sons')) { $('#mixeur').classList.add('la'); $('#fond-sons').hidden = false; } if (q('#fond-sons') || q('#ferme-sons')) { $('#mixeur').classList.remove('la'); $('#fond-sons').hidden = true; }
}, true);
majNotes = (f => function () { f(); if (!noteOuverte) $('#notes').classList.remove('edite'); })(majNotes);
ajouterEtRester = (f => function (l) { f(l); $('#ajout').classList.remove('voir'); document.activeElement.blur(); })(ajouterEtRester);
majMixeur = (f => function () { f(); $('#mixeur').prepend(el('<div class="tete-sons"><h2>Sons</h2><button class="lien" id="ferme-sons">Terminé</button></div>')); const s = son(), n = Object.values(s.mix).filter(Boolean).length + (s.radio ? 1 : 0); $('#ouvre-sons').classList.toggle('actif', n > 0 && !s.muet); $('#ouvre-sons').innerHTML = `${ico(s.muet ? 'muet' : 'volume', 20)}<span>${n && !s.muet ? pl(n, 'son') : 'Sons'}</span>`; })(majMixeur);
/* ---- synchronisation : ici, c'est l'appli en ligne elle-meme */
ouvrirReglages = (f => function () { f(); $('#reglages').append(el(`<p class="version">Version iPhone ${window.VERSION_TEL.replace(/\.0$/, '')}</p>`)); })(ouvrirReglages);
majSynchro = async function () { const z = $('#r-synchro'); if (!z) return; const v = Synchro.etat.etat === 'verrou'; z.innerHTML = `<div><strong>Synchronisation avec le PC</strong><p class="aide${v ? ' erreur' : ''}">${v ? 'Le code secret est à redonner.' : motsSynchro()}</p></div>${v ? '<button class="lien" id="y-entre">Écrire le code</button>' : `<button class="lien" id="y-maintenant">${ico('synchro', 18)}Actualiser</button>`}`; if ($('#y-entre')) $('#y-entre').onclick = async () => { await ecrire(); location.href = '/entrer'; }; if ($('#y-maintenant')) $('#y-maintenant').onclick = () => Synchro.lancer(); };
let previent = false; Synchro.suivre(() => { if ($('#r-synchro')) majSynchro(); if (Synchro.etat.etat === 'verrou' && !previent) { previent = true; dire('Le code secret est à redonner pour synchroniser.', ['L’écrire', async () => { await ecrire(); location.href = '/entrer'; }], 15000); } });
/* ---- le telephone peut fermer l'appli quand l'ecran est eteint : le chrono continue quand meme */
document.addEventListener('visibilitychange', () => { if (document.hidden && db) { if (L && ecoule() > 0) brouillon(); sale = true; ecrire(); } });
brouillon = (f => function () { f(); if (db.brouillon) { db.brouillon.marche = !!(L && L.depuis); db.brouillon.quand = Date.now(); } })(brouillon);
new MutationObserver((_, o) => { if (!document.body.dataset.pret) return; o.disconnect(); document.body.dataset.ecran = ecran; const b = db.brouillon; if (!b || !b.marche || !L || L.etape !== 'lit') return; const s = (Date.now() - b.quand) / 1000, avant = b.duree; if (s < 0 || s > 4 * 3600) return; L.acquis = avant; L.depuis = b.quand; lancer(L.livre); majChrono(); if (s > 60) dire(`Le chrono a continué : ${C.duree(s)} de plus.`, ['Ne pas compter', () => { if (L) { L.acquis = avant; L.depuis = null; brouillon(); majChrono(); } }], 12000); }).observe(document.body, { attributes: true, attributeFilter: ['data-pret'] });
/* ---- le son du telephone ne part qu'apres un toucher */
majPoste = (f => function () { f(); document.body.classList.toggle('sans-volume', Sons.sansVolume); })(majPoste); Sons.suivre(() => majPoste());
ouvrirAjout = (f => function (s) { f(s); $('#ajout .cherche').prepend(el(CROIX)); })(ouvrirAjout);
S0.fond = false; Sons.telephone(); ['pointerup', 'touchend', 'keydown'].forEach((n) => addEventListener(n, () => Sons.reveiller(), { passive: true }));
/* ---- garde l'appli dans le telephone, puis laisse la bibliotheque s'ouvrir */
window.ouvreMobile(); if ('serviceWorker' in navigator) { // une nouvelle version vient d'arriver : on l'ouvre tout de suite, sauf en pleine action
  const avait = !!navigator.serviceWorker.controller, t0 = Date.now(); navigator.serviceWorker.register('/sw.js').catch(() => {}); navigator.serviceWorker.addEventListener('controllerchange', async () => { if (!avait || Date.now() - t0 > 20000 || !$('#voile').hidden || (L && L.depuis) || ecran !== 'piece') return; await ecrire(); location.reload(); }); }
