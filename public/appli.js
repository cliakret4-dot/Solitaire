const C = Calculs, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), pl = (n, s, p) => n.toLocaleString('fr-FR') + ' ' + (n > 1 ? p || s + 's' : s);
const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'], JOURS = ['L','M','M','J','V','S','D'];
const CROIX = `<button class="croix" data-ferme aria-label="Fermer">${ico('croix', 18)}</button>`;
let db, ecran = 'piece', choisi = null, haut = 0, rayons = [], sale = false, tEnr, tMsg, L = null, annee = new Date().getFullYear(), page = 0, noteOuverte = null, filtre = null;
const livre = (i) => db.livres.find((l) => l.id === i), R = () => db.reglages;
const lectures = () => db.livres.filter((l) => l.statut === 'cours').sort((a, b) => (b.derniere || 0) - (a.derniere || 0)), enCours = () => lectures()[0] || null;
const surRebord = () => lectures().slice(0, 2), idsRebord = () => surRebord().map((l) => l.id);                    // deux livres au plus sur le rebord
const nuit = () => { if (R().lumiere !== 'auto') return R().lumiere === 'soir'; const h = new Date().getHours(); return h < 8 || h >= 18; };

/* ---------- sauvegarde */
function garder() { sale = true; clearTimeout(tEnr); tEnr = setTimeout(ecrire, 350); }
async function ecrire() { if (!sale) return; sale = false; try { await pont.enregistrer(db); Synchro.change(); } catch (x) { sale = true; dire('L’enregistrement a échoué. Vérifie qu’il reste de la place.', null, 9000); } }
addEventListener('beforeunload', () => { if (L && ecoule() > 0) brouillon(); if (sale) { sale = false; pont.enregistrerMaintenant(db); } });
function dire(t, action, ms = 4200) { const m = $('#message'); m.textContent = t; if (action) { const b = document.createElement('button'); b.textContent = action[0]; b.onclick = () => { m.classList.remove('la'); action[1](); }; m.append(b); } m.classList.add('la'); clearTimeout(tMsg); tMsg = setTimeout(() => m.classList.remove('la'), ms); }

/* ---------- morceaux communs */
let allures = new Map(); const teinteDe = (l) => (allures.get(l.id) || l).couleur ?? 0;
const etoile = (plein, t) => `<svg class="etoile${plein ? ' pleine' : ''}" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600c.5 0 .9.3 1.100.7l2.300 4.900 5.300.7c1 .1 1.400 1.400.7 2.100l-3.900 3.700 1 5.300c.2 1-.9 1.800-1.800 1.300L12 18.700l-4.700 2.600c-.9.5-2-.3-1.800-1.300l1-5.300L2.600 11c-.7-.7-.3-2 .7-2.100l5.300-.7 2.300-4.900c.2-.4.6-.7 1.100-.7z"/></svg>`;
const etoiles = (n, t = 19) => `<span class="etoiles" role="img" aria-label="${n} sur 5">${[1,2,3,4,5].map((i) => etoile(i <= n, t)).join('')}</span>`;
function couv(l, w = 104) {
  const h = Math.round(w * 464 / 312), s = `width:${w}px;height:${h}px;`; if (l.couverture) return `<div class="couv vraie" style="${s}"><img src="_couv/${e(l.couverture)}" alt=""></div>`;
  const i = teinteDe(l), t = l.titre || '', plusLong = Math.max(...t.split(' ').map((m) => m.length)), f = Math.max(6, Math.min(w * .14, w * 1.18 / plusLong, w * (t.length > 40 ? .075 : t.length > 24 ? .092 : .14)));
  return `<div class="couv" style="${s}background-size:${w * 7}px ${h * 4}px;background-position:${-(i % 7) * w}px ${-Math.floor(i / 7) * h}px;color:${CLAIR[i] ? '#FFF1D2' : '#4A2A20'}"><span style="font-size:${f.toFixed(1)}px;line-height:${(f * 1.16).toFixed(1)}px">${e(t)}</span></div>`;
}
const meta = (l) => [l.auteur, l.pages ? pl(l.pages, 'page') : ''].filter(Boolean).join(', ');

/* ---------- la piece */
const RUBAN = '<svg class="ruban" width="9" height="27" viewBox="0 0 9 27" aria-hidden="true"><path d="M0 0h9v26.200L4.500 22 0 26.200z" fill="#E5484D"/></svg>';
const SCEAU = '<svg class="sceau" width="17" height="17" viewBox="0 0 17 17" aria-hidden="true"><circle cx="8.500" cy="8.500" r="8" fill="#FFD467"/><path d="M4.900 8.800l2.500 2.500 4.700-5.200" fill="none" stroke="#4A2C08" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const finRang = (r, j) => j === r.livres.length - 1 || !!r.livres[j + 1].l.pret;              // on voit sa couverture
/* ---------- chercher dans la bibliotheque : les etageres ne gardent que les livres trouves */
const TYPES = [['', 'Tous mes livres'], ['lire', 'À lire ensuite'], ['cours', 'En cours'], ['lu', 'Terminés'], ['pret', 'Prêtés']]; let quete = { texte: '', type: '' };
const cherche = () => !!(quete.texte.trim() || quete.type), trouves = () => (cherche() ? C.filtrer(db.livres, quete.texte, quete.type) : db.livres);
let poseTrouves = [];
function majQuete(V, c) {
  const on = cherche(); $('#q-nombre').textContent = on ? (V.length ? pl(V.length, 'livre') : 'Aucun livre') : ''; $('#q-vide').hidden = !on; $('#q-type').classList.toggle('actif', !!quete.type); poseTrouves = on ? c.filter((l) => V.includes(l)).map((l) => l.id) : [];
  $('#q-menu').innerHTML = TYPES.map(([v, t]) => `<button data-type="${v}" aria-pressed="${quete.type === v}">${t}<small>${v ? C.filtrer(db.livres, '', v).length : db.livres.length}</small></button>`).join('');
}
function chercherLivres(o) { Object.assign(quete, o); if (o.texte !== undefined && $('#q-biblio').value !== o.texte) $('#q-biblio').value = o.texte; haut = 0; choisi = null; majPiece(); }
function menuQuete(ouvert) { $('#q-menu').hidden = !ouvert; $('#q-type').setAttribute('aria-expanded', ouvert); }
$('#q-biblio').oninput = (v) => chercherLivres({ texte: v.target.value }); $('#q-biblio').onkeydown = (v) => { if (v.key === 'Enter') { const V = trouves(); if (cherche() && V.length) { const l = C.trier(V)[0]; montrer(l); } } };
let vus = [], survol = null; const regle = toile2d(1, 1).getContext('2d');
/* le titre sur la tranche : la plus grande taille qui tient, sinon des points de suspension */
function dosDe(t, long, large, max = 12) {
  const couper = (f) => { regle.font = `700 ${f}px Aleo`; const L = []; let li = ''; for (const m of t.split(/\s+/)) { const x = li ? li + ' ' + m : m; if (li && regle.measureText(x).width > long) { L.push(li); li = m; } else li = x; } if (li) L.push(li); return L; };
  for (let f = max; f >= 6.8; f -= .4) { const L = couper(f); if (L.length * f * 1.04 <= large && L.every((x) => regle.measureText(x).width <= long)) return [f, L]; }
  const f = 7, n = Math.max(1, Math.floor(large / (f * 1.04))), L = couper(f).slice(0, n); let d = L[n - 1] || L[L.length - 1]; while (d.length > 2 && regle.measureText(d + '…').width > long) d = d.slice(0, -1); L[L.length - 1] = d.trim() + '…'; return [f, L];
}
/* dans une saga, tous les titres ont la meme taille : celle du plus long */
function dosSerie(l, haute, large, h) { const T = (allures.get(l.id) || {}).serie; return dosDe(l.titre, haute, large, T ? Math.min(...T.map((t) => dosDe(t, h - 37, large)[0])) : 12); }
function majPiece(garderHaut) {
  const c = surRebord(), ids = idsRebord(), vusTous = trouves(); allures = C.allures(db.livres, ids); rayons = C.ranger(vusTous, ids, allures); haut = Math.max(0, Math.min(haut, rayons.length - 5)); vus = rayons.slice(haut, haut + 5); survol = null; if (haut && vus[0].livres.length && !vus[0].inter.some((n) => n.x === 0)) vus[0] = { ...vus[0], suite: C.lettre(vus[0].livres[0].l) };
  Decor.ranger(vus); Decor.poser(c); majQuete(vusTous, c); document.title = 'Ma bibliothèque';
  $('#livres').innerHTML = vus.map((r, i) => r.livres.map(({ l, x, w, h }, j) => {
    const lire = l.statut === 'lire', lu = l.statut === 'lu', haute = h - 20 - (lire ? 17 : 0) - (lu ? 14 : 0), fin = finRang(r, j), large = fin && !l.pret ? C.fond(C.X0 + x + w, 0)[0] - C.X0 - x : w;
    const t = l.titre, [f, lignes] = l.pret ? [9.5, [l.pret.a.length > 11 ? l.pret.a.slice(0, 10) + '…' : l.pret.a]] : dosSerie(l, haute, w - 3, h);
    return `<button class="livre${x < 60 ? ' gauche' : ''}" data-livre="${l.id}" aria-pressed="${choisi === l.id}" aria-label="${e(t + (l.auteur ? ', ' + l.auteur : '') + (lu ? ', terminé' : lire ? ', à lire ensuite' : '') + (l.pret ? ', prêté à ' + l.pret.a : ''))}" style="left:${C.X0 + x}px;top:${C.BAS[i] - h}px;width:${large}px;height:${h}px"><span class="face" aria-hidden="true" style="width:${w}px"><span class="dos" style="top:${l.pret ? h - 72 : lire ? 25 : 9}px;bottom:${l.pret ? 2 : lu ? 22 : 9}px;font-size:${f.toFixed(1)}px;color:${l.pret ? '#3A241A' : CLAIR[teinteDe(l)] || nuit() ? '#FFF1D2' : '#33241F'}">${e(lignes.join('\n'))}</span>${lire && !l.pret ? RUBAN : ''}${lu && !l.pret ? SCEAU : ''}</span></button>`;
  }).join('')).join('');
  const d = $('#defile'); d.hidden = rayons.length <= 5; d.children[1].textContent = `${haut + 1} à ${haut + 5} sur ${rayons.length}`; d.children[0].disabled = haut === 0; d.children[2].disabled = haut >= rayons.length - 5;
  $('#legende').innerHTML = (db.livres.some((l) => l.statut === 'lu') ? `<span>${SCEAU}Terminé</span>` : '') + (db.livres.some((l) => l.statut === 'lire') ? `<span>${RUBAN}À lire ensuite</span>` : '');
  $('#bienvenue').hidden = db.livres.length > 0; $('#lampe').setAttribute('aria-label', nuit() ? 'Éteindre la lampe' : 'Allumer la lampe'); majFiche(); eclairer(); ambiance(); majSons();
}
function eclairer() {
  const P = []; vus.forEach((r, i) => r.livres.forEach(({ l, x, w, h }, j) => { if (l.id === choisi || l.id === survol) P.push(l.pret ? C.contour(x + (w - Math.min(15, w - 7)) / 2, Math.min(15, w - 7), 74, C.BAS[i], false) : C.contour(x, w, h, C.BAS[i], finRang(r, j))); }));
  const pts = (q) => q.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '), F = Decor.formes || [], vu = (l) => l && (l.id === choisi || l.id === survol || poseTrouves.includes(l.id));
  let cache = ''; if (vu(Decor.dessous)) cache = `<mask id="sous"><rect width="1440" height="900" fill="#fff"/><polygon points="${pts(F[0])}" style="fill:#000;stroke:none;filter:none"/></mask><g mask="url(#sous)"><polygon points="${pts(F[1])}"/></g>`; if (vu(Decor.dessus)) P.push(F[0]);
  $('#eclat').innerHTML = cache + P.map((q) => `<polygon points="${pts(q)}"/>`).join('');
}
{ const s = (i) => { if (i !== survol) { survol = i; eclairer(); } }, de = (v) => { const b = v.target.closest('.livre'); return b ? b.dataset.livre : null; }; $('#livres').addEventListener('mouseover', (v) => s(de(v))); $('#livres').addEventListener('mouseleave', () => s(null)); $('#livres').addEventListener('mouseout', (v) => { if (!v.relatedTarget || !v.relatedTarget.closest || !v.relatedTarget.closest('.livre')) s(null); }); $('#livres').addEventListener('focusin', (v) => { if (v.target.matches(':focus-visible')) s(de(v)); }); $('#livres').addEventListener('focusout', () => s(null)); $$('.pose').forEach((b) => { b.onmouseenter = () => s(b.dataset.rebord); b.onmouseleave = () => s(null); b.onfocus = () => { if (b.matches(':focus-visible')) s(b.dataset.rebord); }; b.onblur = () => s(null); }); }
function defiler(p) { const h = Math.max(0, Math.min(rayons.length - 5, haut + p)); if (h !== haut) { haut = h; majPiece(true); } }
let roue = 0; $('#piece').addEventListener('wheel', (v) => { if (v.target.closest('#fiche') || Date.now() - roue < 130) return; roue = Date.now(); defiler(Math.sign(v.deltaY)); }, { passive: true });
function choisir(i) { choisi = choisi === i ? null : i; $$('.livre').forEach((b) => b.setAttribute('aria-pressed', b.dataset.livre === choisi)); majFiche(); eclairer(); }
/* la fiche d'un livre du rebord s'ouvre a cote de la pile, pour ne pas la cacher */
function placerFiche() { const u = $('#ui').getBoundingClientRect().width / $('#ui').offsetWidth || 1; $('#fiche').style.right = choisi && idsRebord().includes(choisi) ? Math.round((innerWidth - $('#pile').getBoundingClientRect().left) / u + 6) + 'px' : ''; }
function majFiche() {
  const f = $('#fiche'), l = choisi && livre(choisi); f.hidden = !l; if (!l) { choisi = null; return; } placerFiche(); const temps = L && L.livre === l.id && L.acquis > 0;
  const nn = db.notes.filter((n) => n.livre === l.id).length, r = C.reste(db, l), dj = Math.max(0, R().objectif * 60 - C.duJour(db, C.jour(Date.now())));
  const act = { cours: [temps ? 'Reprendre ma lecture' : 'Je lis', 'lit'], lire: ['Commencer ce livre', 'commence'], pause: [l.page ? 'Reprendre ce livre' : 'Commencer ce livre', 'commence'], lu: ['Relire ce livre', 'relit'] }[l.statut];
  const sous = [l.saga ? l.saga + (l.tome ? ', tome ' + l.tome : '') : '', l.pages ? pl(l.pages, 'page') : ''].filter(Boolean);
  f.innerHTML = `${CROIX}<div class="tete">${couv(l, 108)}<div><h2>${e(l.titre)}</h2><p>${e(l.auteur)}</p>${sous.map((x) => `<p class="aide">${e(x)}</p>`).join('')}${l.note ? `<div style="margin-top:8px">${etoiles(l.note, 18)}</div>` : ''}</div></div>
  ${l.statut === 'cours' ? `<div class="avance"><div class="barre"><i style="width:${l.pages ? Math.min(100, (l.page || 0) / l.pages * 100) : 0}%"></i></div><div><span>Page ${l.page || 0}</span><span>${r ? 'Encore ' + C.duree(Math.ceil(r / 300) * 300) + ' environ' : ''}</span></div><p class="aide">${dj > 0 ? `Encore ${Math.ceil(dj / 60)} min aujourd’hui pour ton objectif.` : 'Objectif du jour atteint, bravo !'}</p><button class="lien ajout-moment" data-moment="${l.id}">${ico('plus', 18)}Ajouter un moment de lecture</button></div>` : l.avis || l.resume ? `<p class="resume">${e(l.avis || l.resume)}</p>` : ''}
  ${l.statut === 'lu' && l.fin ? `<p class="aide">Terminé le ${dateFr(l.fin)}</p>` : ''}
  <div class="reperes">${l.statut === 'cours' ? '' : `<button data-repere="lire" aria-pressed="${l.statut === 'lire'}">${ico('signet', 16)}À lire ensuite</button>`}<button data-repere="lu" aria-pressed="${l.statut === 'lu'}">${ico('ok', 16)}Terminé</button>${l.statut === 'cours' || l.pret ? '' : `<button data-repere="pret">${ico('pret', 16)}Prêter</button>`}</div>
  ${l.pret ? `<div class="pret"><div><strong>Prêté à ${e(l.pret.a)}</strong><p class="aide">${depuis(l.pret.depuis)}</p></div><button class="lien" data-fiche="rendu">${ico('retour', 18)}Il est revenu</button></div>` : ''}
  ${l.pret ? '' : `<button class="fort" data-fiche="${act[1]}">${ico('livre')}${act[0]}</button>`}
  <div class="trio"><button data-fiche="resume">${ico('livre')}Résumé</button><button data-fiche="avis">${ico('avis')}Mon avis</button><button data-fiche="notes">${ico('notes')}${nn ? pl(nn, 'note') : 'Noter'}</button><button data-fiche="modifie">${ico('crayon')}Modifier</button></div>`;
}
const dateFr = (j) => { const [a, m, d] = j.split('-').map(Number); return `${d === 1 ? '1er' : d} ${MOIS[m - 1]} ${a}`; };
const depuis = (j) => { const n = Math.round((new Date(C.jour(Date.now()) + 'T12:00') - new Date(j + 'T12:00')) / 864e5); return `Depuis le ${dateFr(j)}${n > 0 ? ` (${pl(n, 'jour')})` : ''}`; };
function preter(l) {
  const amis = [...new Set(db.livres.map((x) => x.pret && x.pret.a).concat(db.amis || []).filter(Boolean))], f = fenetre(`${CROIX}<h2>Prêter ce livre</h2><div class="tete-livre">${couv(l, 72)}<div><strong class="titre">${e(l.titre)}</strong>${e(l.auteur)}</div></div><form style="display:contents"><label class="champ">À qui ?<input name="a" required maxlength="40" list="amis" autofocus autocomplete="off"></label><datalist id="amis">${amis.map((x) => `<option value="${e(x)}">`).join('')}</datalist><label class="champ">Depuis le<input name="d" type="date" required max="${C.jour(Date.now())}" value="${C.jour(Date.now())}"></label><div class="pied"><button type="button" class="lien" data-ferme>Annuler</button><button class="fort">Prêter</button></div></form>`, 'pret', 460);
  $('form', f).onsubmit = (v) => { v.preventDefault(); const F = v.target, a = F.a.value.trim(); if (!a) return F.a.focus(); l.pret = { a, depuis: F.d.value }; db.amis = [...new Set([...(db.amis || []), a])].slice(-30); garder(); fermer(); montrer(l); dire(`Sa place reste gardée sur l’étagère.`); };
}
function rendu(l) { const p = l.pret; l.pret = null; garder(); montrer(l); dire(`« ${l.titre} » est de retour.`, ['Annuler', () => { l.pret = p; garder(); if (ecran === 'piece') montrer(l); }], 8000); }

/* ---------- le chat choisit */
let dernierTirage = null;
function tirage() {
  if (ecran !== 'piece') aller('piece'); const U = C.urne(db.livres);
  if (!U.length) return dire(db.livres.length ? 'Le chat n’a rien trouvé à te proposer. Marque un livre « À lire ensuite ».' : 'Le chat attend tes premiers livres pour choisir.', null, 6000);
  const ensuite = U[0].statut === 'lire', f = fenetre(`${CROIX}<div class="chat-rond" aria-hidden="true"></div><h2>Et si tu lisais…</h2><div id="tire" aria-live="polite"></div><p class="aide">${ensuite ? `Tiré parmi ${U.length > 1 ? 'tes ' + U.length + ' livres' : 'ton seul livre'} à lire ensuite.` : 'Tiré parmi les livres que tu n’as pas encore lus.'}</p><div class="pied">${U.length > 1 ? `<button class="lien" id="autre">${ico('melange', 18)}Un autre</button>` : ''}<button class="fort" id="ok-tire">${ico('livre')}Commencer ce livre</button></div>`, 'tirage', 420), z = $('#tire'); let l, h;
  const poser = (x) => { z.innerHTML = `${couv(x, 140)}<strong class="titre">${e(x.titre)}</strong><span>${e(x.auteur)}</span>`; }, tirer = () => {
    const P = U.length > 1 ? U.filter((x) => x.id !== dernierTirage) : U; l = P[Math.floor(Math.random() * P.length)]; dernierTirage = l.id; clearInterval(h); z.classList.remove('sorti'); $('#ok-tire').disabled = true; const fini = () => { clearInterval(h); if (!z.isConnected) return; poser(l); z.classList.add('sorti'); $('#ok-tire').disabled = false; $('#ok-tire').focus(); };
    if (U.length < 3 || Decor.mq.matches) return fini(); let n = 0; const tour = () => { if (!z.isConnected) return clearInterval(h); if (++n > 8) return fini(); poser(U[Math.floor(Math.random() * U.length)]); }; tour(); h = setInterval(tour, 95); };
  if ($('#autre')) $('#autre').onclick = tirer; $('#ok-tire').onclick = () => { fermer(); commencer(l); }; tirer();
}
function marquer(l, s) {
  if (s === 'pret') return preter(l);
  const avant = l.statut, etait = l.fin; if (avant === s) { l.statut = 'pause'; if (s === 'lu') l.fin = null; } else { l.statut = s; if (s === 'lu' && avant === 'cours') l.fin = C.jour(Date.now()); }
  garder(); montrer(l); if (avant !== s && s === 'lu' && !l.fin) dire(`« ${l.titre} » est marqué comme terminé.`, ['Je l’ai fini aujourd’hui', () => { l.fin = C.jour(Date.now()); garder(); if (ecran === 'piece') majPiece(true); }], 9000); else if (avant === s && s === 'lu' && etait) dire('Le repère est enlevé.', ['Annuler', () => { l.statut = 'lu'; l.fin = etait; garder(); if (ecran === 'piece') majPiece(true); }], 9000);
}
function commencer(l, deZero) { if (deZero) { l.page = 0; } l.statut = 'cours'; l.debut = l.debut && !deZero ? l.debut : C.jour(Date.now()); l.derniere = Date.now(); choisi = l.id; garder(); majPiece(); const A2 = lectures(); dire(A2.length > 2 ? `Il rejoint ta pile. « ${A2[2].titre} » retourne sur l’étagère, ta page est gardée.` : A2.length > 1 ? `Il rejoint « ${A2[1].titre} » sur le rebord de la fenêtre.` : 'Il t’attend sur le rebord de la fenêtre.', null, A2.length > 2 ? 6500 : undefined); }

/* ---------- navigation */
function ambiance() { const n = nuit(); $('#ui').classList.toggle('sombre', ecran === 'seance' || (ecran === 'piece' && n)); $('#piece').classList.toggle('nuit', n); }
function aller(v) {
  if (v === 'ajout') return ouvrirAjout(); if (v === 'reglages') return ouvrirReglages(); fermer();
  if (v === 'lire') { if (L && L.livre && L.etape !== 'bilan' && livre(L.livre)) return lancer(L.livre); const c = lectures(); return lancer(c.length === 1 ? c[0].id : null); }
  if (ecran === 'seance' && v !== 'seance' && L) { const marchait = !!L.depuis; suspendre(); if (L.etape === 'bilan' || !(L.acquis > 0)) L = null; else { if (L.etape === 'choix') L.etape = 'lit'; brouillon(); if (marchait) dire(`Chrono en pause à ${horloge(L.acquis)}. Tu le retrouveras dans « Je lis ».`, null, 6000); } }
  if (ecran === 'notes') nettoyerNotes();
  ecran = v; ['piece', 'seance', 'notes', 'envies', 'stats'].forEach((n) => { $('#' + n).hidden = n !== v; }); $$('#ui nav [data-va]').forEach((b) => { if ((b.dataset.va === 'lire' ? 'seance' : b.dataset.va) === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); $('#ui').classList.remove('calme'); $('#fiche').hidden = true; $('#quete').hidden = v !== 'piece'; menuQuete(false); if (v !== 'piece') { quete = { texte: '', type: '' }; $('#q-biblio').value = ''; } ambiance(); cadrer();
  majSons(); if (v === 'seance') majMixeur(); if (v === 'piece') majPiece(true); if (v === 'notes') majNotes(); if (v === 'stats') ouvrirStats(); if (v === 'envies') majEnvies();
}
function fenetre(html, classe, large) { const v = $('#voile'); v.hidden = false; v.innerHTML = `<section class="fen" id="${classe}" role="dialog" aria-modal="true" ${large ? `style="width:${large}px"` : ''}>${html}</section>`; const f = v.firstChild; f.retourFocus = document.activeElement; setTimeout(() => ($('[autofocus]', f) || $('button,input', f) || f).focus(), 30); return f; }
function fermer() { const v = $('#voile'); if (v.hidden) return; const d = A && $('#ajout', v) ? A.dernier : null; v.hidden = true; v.innerHTML = ''; if (d) { A = null; if (ecran === 'piece' && db.livres.includes(d)) montrer(d); if (ecran === 'envies') majEnvies(); } }
$('#voile').addEventListener('mousedown', (v) => { if (v.target.id === 'voile' && !$('#ajout,#modif,#avis')) fermer(); });

/* ---------- ajouter un livre */
let A = null;
function ouvrirAjout(suite) {
  A = { res: [], sel: -1, statut: ecran === 'envies' ? 'envie' : 'pause', jeton: 0, fin: '', nb: 0, dernier: null, ...suite };
  fenetre(`<div class="cherche"><h2>Ajouter un livre</h2><form class="recherche">${ico('cherche', 22)}<input id="q" aria-label="Titre, auteur ou ISBN" placeholder="Titre, auteur ou ISBN" autofocus autocomplete="off" spellcheck="false"><button class="fort">Chercher</button></form><div id="resultats"><p class="aide">Tape un titre, un nom d’auteur, ou le numéro ISBN écrit au dos du livre.</p></div><div class="bilan"><p id="ajoutes" role="status"></p><button class="lien" id="a-la-main">${ico('crayon', 18)}Remplir la fiche à la main</button><button class="fort second" id="assez" data-ferme hidden>Terminer</button></div></div><div class="detail vide">${CROIX}<p>Choisis un livre dans la liste<br>pour voir sa fiche.</p></div>`, 'ajout');
  $('#ajout form').onsubmit = (v) => { v.preventDefault(); chercher($('#q').value); };
  $('#a-la-main').onclick = () => { const t = $('#q').value.trim(); ouvrirModif(null, /^[\d\s-]{9,}$/.test(t) ? '' : t, { nb: A.nb, dernier: A.dernier }); }; bilanAjout();
}
function bilanAjout() { if (!$('#ajoutes')) return; $('#ajoutes').textContent = A.dernier ? `« ${A.dernier.titre} » est ${A.dernier.statut === 'envie' ? 'dans tes envies' : 'rangé'}.` + (A.nb > 1 ? ` ${A.nb} livres ajoutés.` : '') : ''; $('#assez').hidden = !A.nb; }
/* range le livre sans fermer la fenetre, pour enchainer avec le suivant */
function ajouterEtRester(l) {
  const n = creerLivre({ ...l, statut: A.statut, fin: A.statut === 'lu' ? A.fin || null : null }); deposer(n); garder(); A.nb++; A.dernier = n; l.range = true; if (A.statut === 'cours') A.statut = 'pause'; A.fin = '';
  const b = $(`[data-res="${A.sel}"] > span`); if (b && !$('.aide', b)) b.insertAdjacentHTML('beforeend', `<br><span class="aide">Déjà dans ${n.statut === 'envie' ? 'tes envies' : 'ta bibliothèque'}</span>`); montrerRes(); bilanAjout(); if (ecran === 'piece') majPiece(true); $('#q').focus(); $('#q').select();
}
async function chercher(q) {
  if (!q.trim()) return; const j = ++A.jeton, z = $('#resultats'); z.innerHTML = '<p class="aide">Je cherche…</p>'; let r; try { r = await pont.chercher(q, R().cleGoogle); } catch (x) { r = { livres: [], pannes: ['', '', ''] }; }
  if (!A || j !== A.jeton || !$('#resultats')) return; A.res = r.livres; A.sel = -1;
  z.innerHTML = r.livres.length ? '' : r.pannes.length >= 3 ? '<p class="aide">Impossible de joindre les catalogues. Vérifie ta connexion internet, puis relance la recherche. Tu peux aussi remplir la fiche à la main.</p>' : '<p class="aide">Aucun livre trouvé. Essaie avec moins de mots, ou avec l’ISBN. Tu peux aussi remplir la fiche à la main.</p>';
  r.livres.forEach((l, i) => { const b = document.createElement('button'); l.couleur = C.melange(l.titre) % 21; b.dataset.res = i; b.setAttribute('aria-pressed', 'false'); b.innerHTML = `${couv(l, 44)}<span><strong>${e(l.titre)}</strong>${e([l.auteur, l.annee].filter(Boolean).join(', '))}${deja(l) ? '<br><span class="aide">Déjà dans ta bibliothèque</span>' : dejaEnvie(l) ? '<br><span class="aide">Déjà dans tes envies</span>' : ''}</span>`; z.append(b); });
  z.scrollTop = 0; if (r.livres.length) voirRes(0);
}
const meme = (l) => (x) => (l.isbn && x.isbn === l.isbn) || (x.titre.toLowerCase() === l.titre.toLowerCase() && (x.auteur || '').toLowerCase() === (l.auteur || '').toLowerCase());
const deja = (l) => db.livres.find(meme(l)), dejaEnvie = (l) => db.envies.find(meme(l));
/* un livre va sur les etageres, ou sur le tableau des envies */
function deposer(n) { if (n.statut === 'envie') db.envies.push(n); else { db.livres.push(n); db.envies = db.envies.filter((x) => !meme(n)(x)); } }
async function voirRes(i) {
  A.sel = i; $$('[data-res]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.res === String(i))); montrerRes(); const l = A.res[i]; if (l.complet) return; l.complet = true; l.attend = true; montrerRes();
  try { Object.assign(l, await pont.completer({ ...l }, R().cleGoogle)); l.complet = true; l.couverture = l.couvertures.length ? await pont.couvertureWeb(l.couvertures) : null; } catch (x) { l.complet = false; }
  l.attend = false; if (l.couverture) { const t = await teinte(l.couverture); if (t !== null) l.couleur = t; const b = $(`[data-res="${i}"] .couv`); if (b) b.outerHTML = couv(l, 44); } if (A && A.res[A.sel] === l && $('#ajout')) montrerRes();
}
async function teinte(n) { const im = await image('_couv/' + n); if (!im) return null; const g = toile2d(24, 36).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 24, 36); const d = g.getImageData(0, 0, 24, 36).data; let s = [0, 0, 0], p = 0; for (let i = 0; i < d.length; i += 4) { const M = Math.max(d[i], d[i + 1], d[i + 2]), m = Math.min(d[i], d[i + 1], d[i + 2]), k = .06 + (M ? (M - m) / M : 0) * (M / 255); s = s.map((v, j) => v + d[i + j] * k); p += k; } return Decor.proche(s.map((v) => v / p)); }
function montrerRes() {
  const l = A.res[A.sel], d = $('#ajout .detail'); d.className = 'detail'; const x = deja(l);
  d.innerHTML = `${CROIX}<div style="display:flex;gap:20px;padding-right:44px">${couv(l, 132)}<div style="min-width:0"><strong class="titre">${e(l.titre)}</strong><dl>${[['Auteur', l.auteur], ['Saga', l.saga ? l.saga + (l.tome ? ', tome ' + l.tome : '') : ''], ['Parution', l.annee], ['Pages', l.pages], ['Éditeur', l.editeur], ['Genre', l.genre]].filter((v) => v[1]).map(([a, b]) => `<dt>${a}</dt><dd>${e(b)}</dd>`).join('')}</dl></div></div>
  <div class="resume">${l.resume ? e(l.resume) : l.attend ? 'Je cherche le résumé et la couverture…' : 'Pas de résumé trouvé pour ce livre. Tu pourras compléter la fiche avec « Modifier ».'}</div>
  ${l.range ? '' : `<div><p class="nom-champ">Quel repère lui donner ?</p><div class="choix deux">${[['lire', 'À lire ensuite'], ['cours', 'En cours'], ['lu', 'Terminé'], ['pause', 'Juste rangé'], ['envie', 'Je ne l’ai pas encore : dans mes envies']].map(([v, t]) => `<button data-statut="${v}" aria-pressed="${A.statut === v}">${t}</button>`).join('')}</div>${A.statut === 'lu' ? `<label class="champ" style="margin-top:12px">Terminé le (facultatif)<input type="date" id="fini-le" max="${C.jour(Date.now())}" value="${A.fin}"></label>` : ''}</div>`}
  <button class="fort${l.range ? ' fait' : ''}" id="ajoute" style="min-height:52px" ${l.attend || l.range ? 'disabled' : ''}>${l.range ? ico('ok') + 'Ajouté' : l.attend ? 'Un instant…' : A.statut === 'envie' ? 'Ajouter à mes envies' : x ? 'Ajouter un deuxième exemplaire' : 'Ajouter à ma bibliothèque'}</button>`;
  if ($('#fini-le')) $('#fini-le').onchange = (v) => { A.fin = v.target.value; };
  $('#ajoute').onclick = () => ajouterEtRester(l);
}
function creerLivre(o) { const h = Date.now(), sg = o.saga ? { saga: o.saga, tome: o.tome || null } : C.trouverSaga(o.titre) || { saga: '', tome: null }; return { ...sg, id: id(), titre: o.titre, auteur: o.auteur || '', pages: o.pages || null, page: 0, statut: o.statut || 'pause', annee: o.annee || null, editeur: o.editeur || '', genre: o.genre || '', resume: o.resume || '', isbn: o.isbn || null, couverture: o.couverture || null, couleur: o.couleur ?? C.melange(o.titre) % 21, ajoute: h, debut: o.statut === 'cours' ? C.jour(h) : null, derniere: o.statut === 'cours' ? h : 0, fin: o.fin || null, note: 0, avis: '', avisDate: 0 }; }
function ranger(n) { db.livres.push(n); garder(); fermer(); if (ecran !== 'piece') aller('piece'); montrer(n); dire(n.statut === 'cours' ? 'Il t’attend sur le rebord de la fenêtre.' : `« ${n.titre} » est rangé.`); }
function montrer(l) { if (cherche() && !trouves().includes(l)) { quete = { texte: '', type: '' }; $('#q-biblio').value = ''; } const ids = idsRebord(), r = C.ranger(trouves(), ids, C.allures(db.livres, ids)), i = r.findIndex((x) => x.livres.some((y) => y.l.id === l.id)); if (i >= 0 && (i < haut || i > haut + 4)) haut = Math.max(0, Math.min(i - 2, r.length - 5)); choisi = l.id; majPiece(true); }

/* ---------- modifier, supprimer */
function ouvrirModif(l, titre = '', suite = null) {
  const neuf = !l, m = neuf ? { titre, auteur: '', statut: ecran === 'envies' ? 'envie' : 'pause', couleur: C.melange(titre || 'x') % 21, page: 0 } : { ...l };
  const f = fenetre(`${CROIX}<h2>${neuf ? 'Nouveau livre' : 'Modifier le livre'}</h2><div style="display:flex;gap:26px"><div style="display:flex;flex-direction:column;align-items:center;gap:4px;width:150px"><div id="m-couv"></div><button class="lien" id="m-image">${ico('image', 18)}Choisir une image</button><button class="lien" id="m-retire">Retirer l’image</button></div>
  <form style="flex:1;display:flex;flex-direction:column;gap:14px"><label class="champ">Titre<input name="titre" required maxlength="200" value="${e(m.titre)}" ${neuf ? 'autofocus' : ''}></label><label class="champ">Auteur<input name="auteur" maxlength="120" value="${e(m.auteur)}"></label>
  <div class="duo"><label class="champ">Pages<input name="pages" type="number" min="1" max="20000" value="${m.pages || ''}"></label><label class="champ">Année<input name="annee" type="number" min="0" max="2200" value="${m.annee || ''}"></label><label class="champ">Genre<input name="genre" maxlength="60" value="${e(m.genre)}"></label></div>
  <div class="duo"><label class="champ" style="flex:2.1">Saga (facultatif)<input name="saga" maxlength="120" list="sagas" value="${e(m.saga)}"></label><label class="champ">Tome<input name="tome" type="number" min="0" max="999" value="${m.tome ?? ''}"></label></div><datalist id="sagas">${[...new Set(db.livres.map((x) => x.saga).filter(Boolean))].map((x) => `<option value="${e(x)}">`).join('')}</datalist>
  <label class="champ">Résumé<textarea name="resume" rows="2">${e(m.resume)}</textarea></label>
  <div><p class="nom-champ">Repère</p><div class="choix" id="m-statut">${[['lire', 'À lire ensuite'], ['cours', 'En cours'], ['lu', 'Terminé'], ['pause', 'Juste rangé'], ...(neuf ? [['envie', 'Envie']] : [])].map(([v, t]) => `<button type="button" data-s="${v}">${t}</button>`).join('')}</div></div>
  <div class="duo"><label class="champ" id="m-page">Page où tu en es<input name="page" type="number" min="0" value="${m.page || 0}"></label><label class="champ" id="m-fin">Terminé le (facultatif)<input name="fin" type="date" max="${C.jour(Date.now())}" value="${m.fin || ''}"></label></div>
  <div class="pied">${neuf ? '' : '<button type="button" class="lien rouge gauche" id="m-suppr">' + ico('poubelle', 18) + 'Supprimer ce livre</button>'}${suite ? '<button type="button" class="lien" id="m-retour">Revenir à la recherche</button>' : '<button type="button" class="lien" data-ferme>Annuler</button>'}<button class="fort">${neuf ? 'Ajouter' : 'Enregistrer'}</button></div></form></div>`, 'modif', 780);
  const F = $('form', f), maj = () => { $('#m-couv').innerHTML = couv({ ...m, titre: F.titre.value }, 132); $('#m-retire').hidden = !m.couverture; $$('[data-s]', f).forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === m.statut)); $('#m-page').hidden = m.statut !== 'cours' && m.statut !== 'pause'; $('#m-fin').hidden = m.statut !== 'lu'; }; maj(); F.titre.oninput = maj;
  $('#m-statut').onclick = (v) => { const b = v.target.closest('[data-s]'); if (b) { if (b.dataset.s === 'lu' && m.statut !== 'lu' && !F.fin.value && !neuf) F.fin.value = C.jour(Date.now()); m.statut = b.dataset.s; maj(); } };
  $('#m-image').onclick = async () => { const n = await pont.couvertureFichier(); if (!n) return; if (!await image('_couv/' + n)) return dire('Cette image ne peut pas être lue. Essaie avec un fichier JPG ou PNG.'); m.couverture = n; const t = await teinte(n); if (t !== null) m.couleur = t; if (f.isConnected) maj(); };
  if (suite) $('#m-retour').onclick = () => ouvrirAjout(suite);
  $('#m-retire').onclick = () => { m.couverture = null; maj(); };
  F.onsubmit = (v) => { v.preventDefault(); const n = (x) => { const y = parseInt(F[x].value, 10); return y > 0 ? y : null; }, o = { titre: F.titre.value.trim(), auteur: F.auteur.value.trim(), pages: n('pages'), annee: n('annee'), genre: F.genre.value.trim(), saga: F.saga.value.trim(), tome: F.saga.value.trim() ? n('tome') : null, resume: F.resume.value.trim(), couverture: m.couverture || null, couleur: m.couleur, statut: m.statut, fin: m.statut === 'lu' ? F.fin.value || null : m.statut === 'pause' || neuf ? null : l.fin || null };
    if (!o.titre) return F.titre.focus(); let p = n('page') || 0; if (o.pages) p = Math.min(p, o.pages); if (neuf) { const x = creerLivre(o); if (o.statut === 'cours') x.page = p; if (!suite) return ranger(x); deposer(x); garder(); if (ecran === 'piece') majPiece(true); return ouvrirAjout({ nb: suite.nb + 1, dernier: x }); }
    if (o.statut === 'cours' && l.statut !== 'cours') { l.derniere = Date.now(); l.debut = l.debut || C.jour(Date.now()); } if (o.statut === 'cours' || o.statut === 'pause') l.page = p; Object.assign(l, o); if (o.statut === 'cours') l.pret = null; garder(); fermer(); montrer(l); dire('C’est enregistré.'); };
  if (!neuf) $('#m-suppr').onclick = () => { f.style.width = '520px'; f.innerHTML = `<h2>Supprimer ce livre ?</h2><p>« ${e(l.titre)} » quittera tes étagères, avec ton avis et son temps de lecture dans les statistiques. Tes notes restent dans le bloc-notes.</p><div class="pied"><button class="lien" data-ferme>Garder le livre</button><button class="fort" id="m-oui" style="background:#C2332B">Supprimer</button></div>`; $('#m-oui').onclick = () => supprimer(l); $('#m-oui').previousElementSibling.focus(); };
}
function supprimer(l) {
  const avant = { livres: [...db.livres], seances: [...db.seances] }; db.livres = db.livres.filter((x) => x !== l); db.seances = db.seances.filter((s) => s.livre !== l.id); choisi = null; if (L && L.livre === l.id) { L = null; delete db.brouillon; } garder(); fermer(); majPiece(true);
  dire(`« ${l.titre} » est supprimé.`, ['Annuler', () => { db.livres = [...avant.livres, ...db.livres.filter((x) => !avant.livres.includes(x))]; db.seances = [...avant.seances, ...db.seances.filter((x) => !avant.seances.includes(x))]; garder(); if (ecran === 'piece') montrer(l); }], 9000);
}

/* ---------- le resume */
function ouvrirResume(l) {
  const f = fenetre(`${CROIX}<div class="tete-livre">${couv(l, 96)}<div><strong class="titre">${e(l.titre)}</strong>${e(l.auteur)}</div></div>${l.resume ? `<div class="texte-resume" tabindex="0">${e(l.resume)}</div>` : '<p class="aide">Il n’y a pas encore de résumé pour ce livre. Tu peux recopier celui qui est au dos.</p>'}<div class="pied">${l.resume ? '' : `<button class="lien" id="s-ecrire">${ico('crayon', 18)}Écrire le résumé</button>`}<button class="fort" data-ferme>Fermer</button></div>`, 'resume', 560);
  if ($('#s-ecrire', f)) $('#s-ecrire', f).onclick = () => { const m = ouvrirModif(l); setTimeout(() => $('#modif [name=resume]').focus(), 60); };
}

/* ---------- mon avis */
function ouvrirAvis(l, fini) {
  let n = l.note || 0; const f = fenetre(`${CROIX}<h2>${fini ? 'Livre terminé, bravo !' : 'Mon avis'}</h2><div style="display:flex;gap:24px">${couv(l, 120)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:14px"><div><strong class="titre">${e(l.titre)}</strong>${e(l.auteur)}${fini && l.fin && R().annuel[l.fin.slice(0, 4)] ? `<p class="aide">${pl(C.annee(db, +l.fin.slice(0, 4)).livres, 'livre')} sur ${R().annuel[l.fin.slice(0, 4)]} en ${l.fin.slice(0, 4)}</p>` : ''}</div><div><div class="notation" role="radiogroup" aria-label="Ma note"></div><p class="aide" id="mot-note" style="height:22px;margin-top:4px"></p></div></div></div><label class="champ">Un petit commentaire<textarea rows="5" maxlength="3000" placeholder="Ce que tu as aimé, ce que tu veux retenir…">${e(l.avis)}</textarea></label><div class="pied"><button class="lien" data-ferme>${fini ? 'Plus tard' : 'Annuler'}</button><button class="fort" id="avis-ok">Enregistrer mon avis</button></div>`, 'avis', 600);
  const M = ['Pas encore de note', 'Je n’ai pas aimé', 'Bof', 'Pas mal', 'J’ai beaucoup aimé', 'Coup de cœur !'], z = $('.notation', f), maj = (v = n) => { $$('button', z).forEach((b, i) => { $('svg', b).classList.toggle('pleine', i < v); b.setAttribute('aria-checked', i + 1 === n); }); $('#mot-note').textContent = M[v]; };
  z.innerHTML = [1,2,3,4,5].map((i) => `<button role="radio" data-n="${i}" aria-label="${pl(i, 'étoile')}">${etoile(false, 42)}</button>`).join(''); maj();
  z.onclick = (v) => { const b = v.target.closest('button'); if (b) { n = n === +b.dataset.n ? 0 : +b.dataset.n; maj(); } }; z.onmouseover = (v) => { const b = v.target.closest('button'); if (b) maj(+b.dataset.n); }; z.onmouseleave = () => maj();
  $('#avis-ok').onclick = () => { l.note = n; l.avis = $('textarea', f).value.trim(); l.avisDate = Date.now(); garder(); fermer(); if (ecran === 'piece') { majPiece(true); } dire('Ton avis est enregistré.'); };
}

/* ---------- lecture */
const ecoule = () => (L ? L.acquis + (L.depuis ? (Date.now() - L.depuis) / 1000 : 0) : 0);
const horloge = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const seanceVide = (l) => ({ livre: l ? l.id : null, etape: l ? 'lit' : 'choix', acquis: 0, depuis: null, debut: null, sonne: false });
function suspendre() { if (L && L.depuis) { L.acquis = ecoule(); L.depuis = null; } }
/* Ouvre la page du chrono. Rien ne demarre tout seul, et une lecture en cours est retrouvee telle quelle. */
function lancer(i) {
  fermer(); const l = i && livre(i); if (L && (L.etape === 'bilan' || (L.livre && !livre(L.livre)))) L = null;
  if (L && l && L.livre !== l.id) { suspendre(); if (L.acquis >= 1) { brouillon(); terminerBrouillon(`Ta lecture de « ${livre(L.livre).titre} » est enregistrée.`); } L = null; }
  if (!L || (L.etape === 'choix' && l)) L = seanceVide(l); aller('seance'); Decor.chargerSeance(); majChrono();
}
function demarrer() { const l = livre(L.livre); L.depuis = Date.now(); L.debut = L.debut || Date.now(); if (l.statut !== 'cours') { if (l.statut === 'lu') l.page = 0; l.statut = 'cours'; } l.derniere = Date.now(); l.debut = l.debut || C.jour(Date.now()); brouillon(); majChrono(); }
function majChrono() {
  const z = $('#chrono'), l = livre(L.livre); $('#seance').classList.toggle('eteinte', !L.depuis && !(L.acquis > 0)); $('#ui').classList.toggle('calme', !!L.depuis); $('#seance').classList.toggle('lecture-calme', !!L.depuis);
  if (L.etape === 'choix' && lectures().length > 1 && !L.autre) {
    z.innerHTML = `<h2>Tu avances dans lequel ?</h2><div class="lequel">${surRebord().map((x) => `<button data-lequel="${x.id}">${couv(x, 104)}<strong>${e(x.titre)}</strong><small>${x.page ? 'Page ' + x.page + (x.pages ? ' sur ' + x.pages : '') : 'Pas encore commencé'}</small></button>`).join('')}</div><div class="rang"><button class="bord" id="autre-livre">${ico('change')}Un autre livre</button><button class="lien hors-pc" style="margin:0" data-moment="">${ico('plus', 18)}Ajouter un moment passé</button></div>`;
    $$('[data-lequel]', z).forEach((b) => { b.onclick = () => { L.livre = b.dataset.lequel; L.etape = 'lit'; majChrono(); }; }); $('#autre-livre').onclick = () => { L.autre = true; majChrono(); }; return;
  }
  if (L.etape === 'choix') { const O = { cours: 0, lire: 1, pause: 2, lu: 3 }, P = C.trier(db.livres.filter((x) => !x.pret)).sort((a, b) => O[a.statut] - O[b.statut] || (b.derniere || 0) - (a.derniere || 0)); z.innerHTML = P.length ? `<h2>Tu lis quoi ?</h2><select aria-label="Livre à lire">${P.map((x) => `<option value="${x.id}" ${x.id === L.livre ? 'selected' : ''}>${e(x.titre)}</option>`).join('')}</select><div class="rang"><button class="clair" id="go">Choisir ce livre</button><button class="bord" id="go-chat">${ico('melange')}Laisser le chat choisir</button></div>` : '<h2>Ta bibliothèque est vide</h2><p>Ajoute un livre, et la bougie s’allumera pour lui.</p><div class="rang"><button class="clair" id="go-ajout">Ajouter un livre</button></div>'; if ($('#go-chat')) $('#go-chat').onclick = tirage; if ($('#go')) $('#go').onclick = () => { L.livre = $('select', z).value; L.etape = 'lit'; L.autre = false; if (L.acquis > 0) brouillon(); majChrono(); }; if ($('#go-ajout')) $('#go-ajout').onclick = () => { aller('piece'); ouvrirAjout(); }; return; }
  if (L.etape === 'lit') { const neuf = !L.depuis && !(L.acquis > 0); z.innerHTML = `<div class="quoi">${couv(l, 68)}<div><h2>${e(l.titre)}</h2><p>${e([l.auteur, l.page && l.statut !== 'lu' ? 'page ' + l.page : ''].filter(Boolean).join(', '))}</p></div></div><div><div class="temps" role="timer"></div><div class="jauge"><i></i></div></div><p id="phrase"></p><div class="rang">${neuf ? `<button class="clair" id="marche">${ico('jouer', 22)}Démarrer</button><button class="bord" id="change">${ico('change')}Changer de livre</button>` : `<button class="clair" id="marche">${L.depuis ? ico('pause', 22) + 'Pause' : ico('jouer', 22) + 'Reprendre'}</button><button class="bord" id="stop">${ico('ok')}J’ai fini</button><button class="bord" id="zero">${ico('zero')}Redémarrer</button>`}</div><button class="lien hors-pc" data-moment="${l.id}">${ico('plus', 18)}Ajouter un moment passé</button>`;
    if ($('#change')) $('#change').onclick = () => { suspendre(); L.etape = 'choix'; majChrono(); }; $('#marche').onclick = () => { if (L.depuis) { suspendre(); brouillon(); majChrono(); } else demarrer(); }; if (!neuf) { $('#stop').onclick = () => { suspendre(); L.etape = 'page'; brouillon(); majChrono(); };
      $('#zero').onclick = () => { suspendre(); const a = { ...L }; L = seanceVide(l); delete db.brouillon; garder(); majChrono(); dire('Le chrono est remis à zéro.', ['Annuler', () => { if (L && L.livre === a.livre && !L.depuis && !(L.acquis > 0)) { L = a; brouillon(); if (ecran === 'seance') majChrono(); } }], 8000); }; } tic(); return; }
  if (L.etape === 'page') { z.innerHTML = `<h2>Tu en es à quelle page ?</h2><form class="rang" ><label for="pg">Page</label><input id="pg" type="number" min="0" ${l.pages ? `max="${l.pages}"` : ''} value="${l.page || ''}">${l.pages ? `<span>sur ${l.pages}</span>` : ''}</form><p>Tu as lu ${C.duree(Math.max(60, L.acquis))}.</p><div class="rang"><button class="clair" id="pose">Poser mon marque-page</button><button class="bord" id="fini">J’ai terminé le livre !</button></div>`; const i = $('#pg'); i.focus(); i.select(); const v = () => finir(Math.max(0, Math.min(l.pages || 99999, parseInt(i.value, 10) || 0)), false); $('form', z).onsubmit = (x) => { x.preventDefault(); v(); }; $('#pose').onclick = v; $('#fini').onclick = () => finir(l.pages || Math.max(l.page || 0, parseInt(i.value, 10) || 0), true); return; }
  z.innerHTML = `<h2>${L.lues > 0 ? pl(L.lues, 'page') + ' de plus, bravo !' : 'Un joli moment de lecture !'}</h2><p>${l.pages && l.page ? `Ton marque-page est à la page ${l.page}. ` : ''}${C.duJour(db, C.jour(Date.now())) >= R().objectif * 60 ? 'Ton objectif du jour est atteint.' : ''}</p><div class="rang"><button class="clair" data-va="piece">Revenir à la bibliothèque</button><button class="bord" id="encore">Lire encore un peu</button></div>`; $('#encore').onclick = () => lancer(l.id);
}
function finir(p, termine) {
  const l = livre(L.livre); delete db.brouillon; if (L.acquis >= 20 || p > (l.page || 0)) db.seances.push({ id: id(), livre: l.id, date: L.debut, duree: Math.round(L.acquis), de: l.page || 0, a: Math.max(p, l.page || 0) });
  L.lues = p - (l.page || 0); l.page = p; l.derniere = Date.now(); if (l.pages && p >= l.pages) termine = true; if (termine) { l.statut = 'lu'; l.fin = C.jour(Date.now()); } garder(); L.etape = 'bilan';
  if (termine) { L = null; aller('piece'); montrer(l); ouvrirAvis(l, true); } else majChrono();
}
function brouillon() { if (!L || !L.livre || !L.debut || L.etape === 'bilan') return; db.brouillon = { livre: L.livre, duree: Math.round(ecoule()), date: L.debut, sonne: L.sonne, page: L.etape === 'page' }; sale = true; garder(); }
function terminerBrouillon(msg) { const b = db.brouillon; delete db.brouillon; const l = b && livre(b.livre); if (l && b.duree >= 60) { db.seances.push({ id: id(), livre: l.id, date: b.date, duree: b.duree, de: l.page || 0, a: l.page || 0 }); dire(msg); } garder(); }
function sonner() { if (!R().son) return; try { const c = new AudioContext(); [[659, 0], [784, .22], [988, .44]].forEach(([f, t]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, c.currentTime + t); g.gain.linearRampToValueAtTime(.11, c.currentTime + t + .03); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + t + 1.6); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 1.7); }); setTimeout(() => c.close(), 2600); } catch (x) {} }
let dernierB = 0;
function tic() {
  if (ecran !== 'seance' || !L) return; const T = R().objectif * 60, s = ecoule(), r = T - s, a = Math.abs(r < 0 ? Math.floor(-r) : Math.ceil(r)), part = L.etape === 'choix' ? 0 : Math.min(1, s / T); $('#bougie>div').style.transform = `translateY(${(part * 190).toFixed(1)}px)`; L.part = part;
  if (L.etape !== 'lit') return; const jg = $('#chrono .jauge i'); if (jg) jg.style.width = part * 100 + '%'; const t = $('#chrono .temps'); if (t) t.textContent = (r < 0 ? '+' : '') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
  const p = $('#phrase'); if (p) p.textContent = !L.depuis ? (L.acquis > 0 ? 'En pause. Prends ton temps.' : 'Installe-toi bien. Le chrono part quand tu le décides.') : r > 0 ? 'La bougie fond doucement pendant que tu lis. Pose l’écran, elle s’occupe du temps.' : 'Objectif atteint. Continue si tu en as envie !';
  if (r <= 0 && !L.sonne) { L.sonne = true; sonner(); } if (L.depuis && Date.now() - dernierB > 15000) { dernierB = Date.now(); brouillon(); }
}
setInterval(tic, 250);

/* ---------- moment de lecture ajoute a la main (ou corrige) */
function reculer(s) { const l = livre(s.livre); if (l && l.statut === 'cours' && l.page && l.page === s.a) l.page = s.de || 0; }
function ouvrirMoment(o = {}) {
  const s = o.seance, V = C.trier(db.livres), O = { cours: 0, lire: 1, pause: 2, lu: 3 }, L0 = V.sort((a, b) => O[a.statut] - O[b.statut] || (b.derniere || 0) - (a.derniere || 0)); if (!L0.length) return dire('Ajoute d’abord un livre à ta bibliothèque.');
  const duo = !s && lectures().length > 1 ? surRebord() : [], choix = s ? s.livre : o.livre || (duo.length ? '' : L0[0].id), dansDuo = !choix || duo.some((l) => l.id === choix), avant = s && s.a > s.de;
  const f = fenetre(`${CROIX}<h2>${s ? 'Modifier ce moment' : 'Un moment de lecture'}</h2><form class="colonne">${duo.length ? `<div><p class="nom-champ">Quel livre ?</p><div class="lequel"${dansDuo ? '' : ' hidden'}>${duo.map((l) => `<button type="button" data-lequel="${l.id}" aria-pressed="${l.id === choix}">${couv(l, 44)}<span><strong>${e(l.titre)}</strong><small>${l.page ? 'Page ' + l.page : 'Pas encore commencé'}</small></span></button>`).join('')}</div>` : ''}<label class="champ"${duo.length && dansDuo ? ' hidden' : ''}>${duo.length ? '' : 'Livre'}<select name="livre" aria-label="Livre">${choix ? '' : '<option value="">Choisis un livre</option>'}${L0.map((l) => `<option value="${l.id}" ${l.id === choix ? 'selected' : ''}>${e(l.titre)}</option>`).join('')}</select></label>${duo.length ? `${dansDuo ? `<button type="button" class="lien autre" id="m-autre">Un autre livre</button>` : ''}</div>` : ''}
  <label class="champ">Quand ?<input name="jour" type="date" required max="${C.jour(Date.now())}" value="${s ? C.jour(s.date) : o.jour || C.jour(Date.now())}"></label>
  <div><label class="champ">Combien de temps, en minutes ?<input name="min" type="number" min="1" max="1440" autofocus value="${s && s.duree ? Math.max(1, C.minutes(s.duree)) : ''}"></label><div class="rapide">${[10, 15, 20, 30, 45, 60].map((n) => `<button type="button" data-min="${n}">${n === 60 ? '1 h' : n + ' min'}</button>`).join('')}</div></div>
  <div class="duo"><label class="champ">De la page (facultatif)<input name="de" type="number" min="0" value="${avant ? s.de : ''}"></label><label class="champ">À la page (facultatif)<input name="a" type="number" min="0" value="${avant ? s.a : ''}"></label></div>
  <p class="aide erreur" role="alert"></p><div class="pied">${s ? `<button type="button" class="lien rouge gauche" id="s-suppr">${ico('poubelle', 18)}Supprimer</button>` : ''}<button type="button" class="lien" data-ferme>Annuler</button><button class="fort">${s ? 'Enregistrer' : 'Ajouter'}</button></div></form>`, 'moment', 500), F = $('form', f), err = (t, c) => { $('.erreur', f).textContent = t; c.focus(); };
  const remplirPages = () => { if (s) return; const l = livre(F.livre.value); F.de.value = l && l.statut === 'cours' && l.page ? l.page : ''; F.a.value = ''; }; remplirPages(); F.livre.onchange = remplirPages; F.addEventListener('input', () => { $('.erreur', f).textContent = ''; });
  $$('[data-lequel]', f).forEach((b) => { b.onclick = () => { F.livre.value = b.dataset.lequel; $$('[data-lequel]', f).forEach((x) => x.setAttribute('aria-pressed', x === b)); $('.erreur', f).textContent = ''; remplirPages(); }; });
  if ($('#m-autre')) $('#m-autre').onclick = () => { $('.lequel', f).hidden = true; $('#m-autre').hidden = true; F.livre.closest('label').hidden = false; F.livre.focus(); };
  $('.rapide', f).onclick = (v) => { const b = v.target.closest('[data-min]'); if (b) { F.min.value = b.dataset.min; $('.erreur', f).textContent = ''; } };
  const revenir = () => { garder(); fermer(); if (ecran === 'piece') majPiece(true); if (ecran === 'stats') majStats(); if (ecran === 'seance' && L) { if (L.livre && !livre(L.livre)) L = null; else majChrono(); } };
  const photo = () => ({ seances: db.seances.map((x) => ({ ...x })), livres: db.livres.map((l) => [l, { page: l.page, statut: l.statut, fin: l.fin, derniere: l.derniere, debut: l.debut }]) }), remettre = (p) => { db.seances = p.seances; p.livres.forEach(([l, v]) => Object.assign(l, v)); revenir(); };
  if (s) $('#s-suppr').onclick = () => { const p = photo(); reculer(s); db.seances = db.seances.filter((x) => x.id !== s.id); revenir(); dire('Ce moment est supprimé.', ['Annuler', () => remettre(p)], 8000); };
  F.onsubmit = (v) => {
    v.preventDefault(); const l = livre(F.livre.value), n = (c) => (F[c].value === '' ? null : Math.max(0, parseInt(F[c].value, 10) || 0)), min = n('min'), jour = F.jour.value, ici = C.jour(Date.now()); let a = n('a'), de = n('de');
    if (!l) return err('Choisis d’abord le livre que tu as lu.', $('[data-lequel]', f) || F.livre); if (a !== null && l.pages) a = Math.min(a, l.pages); if (a !== null && de === null) de = l.statut === 'cours' && !s ? Math.min(l.page || 0, a) : 0;
    if (!min && !(a !== null && a > de)) return err('Indique un temps, ou les pages que tu as lues.', F.min); if (a !== null && a < de) return err('La page d’arrivée est avant la page de départ.', F.a);
    const p = photo(), date = jour === ici ? (s && C.jour(s.date) === ici ? s.date : Date.now()) : s && C.jour(s.date) === jour ? s.date : +new Date(jour + 'T12:00'), neuf = { id: s ? s.id : id(), livre: l.id, date, duree: s && min === C.minutes(s.duree) ? s.duree : (min || 0) * 60, de: a === null ? l.page || 0 : de, a: a === null ? l.page || 0 : a, main: true };
    if (s) { reculer(s); db.seances = db.seances.map((x) => (x.id === s.id ? neuf : x)); } else db.seances.push(neuf);
    let fini = false; if (!l.pret && l.statut !== 'lu') { if (l.statut !== 'cours') { l.statut = 'cours'; l.debut = l.debut || jour; } if (a !== null && a > (l.page || 0)) l.page = a; l.derniere = Math.max(l.derniere || 0, date); if (l.pages && l.page >= l.pages) { l.statut = 'lu'; l.fin = jour; fini = true; } }
    if (ecran === 'stats') { const d = new Date(jour + 'T12:00'); cal = { an: d.getFullYear(), m: d.getMonth(), jour }; page = 1; } revenir();
    if (fini) { if (L && L.livre === l.id) { L = null; delete db.brouillon; } if (ecran === 'seance') aller('piece'); if (ecran === 'piece') montrer(l); return ouvrirAvis(l, true); }
    dire(s ? 'C’est corrigé.' : `${min ? C.duree(min * 60) + ' de lecture' : pl(a - de, 'page')}, c’est noté.`, ['Annuler', () => remettre(p)], 7000);
  };
}

/* ---------- bloc-notes */
const titreNote = (n) => (n.texte.trim().split('\n')[0] || 'Note vide').slice(0, 70);
const notesVues = () => db.notes.filter((n) => !filtre || n.livre === filtre).sort((a, b) => b.modif - a.modif);
function nettoyerNotes() { const a = db.notes.length; db.notes = db.notes.filter((n) => n.texte.trim()); if (db.notes.length !== a) garder(); }
function nouvelleNote(l) { nettoyerNotes(); const n = { id: id(), texte: '', livre: l || filtre || null, cree: Date.now(), modif: Date.now() }; db.notes.push(n); noteOuverte = n.id; garder(); majNotes(); const t = $('#page-note textarea'); if (t) t.focus(); }
function majNotes() {
  const N = notesVues(); if (!N.some((n) => n.id === noteOuverte)) noteOuverte = N[0] ? N[0].id : null; const fl = filtre && livre(filtre); $('#sommaire h2').textContent = 'Mes notes';
  $('#sommaire ul').innerHTML = (fl ? `<li><button data-tout class="tout">Notes sur « ${e(fl.titre)} ».<br>Voir toutes les notes</button></li>` : '') + N.map((n) => { const l = livre(n.livre); return `<li><button data-note="${n.id}" aria-current="${n.id === noteOuverte}"><b>${e(titreNote(n))}</b><small>${e(l ? l.titre : dateFr(C.jour(n.modif)))}</small></button></li>`; }).join('');
  const n = db.notes.find((x) => x.id === noteOuverte), z = $('#page-note'); if (!n) { z.innerHTML = '<p class="rien">Une citation à garder, une idée, un passage à relire… Touche « Nouvelle note » et écris.</p>'; return; }
  z.innerHTML = `<div class="tete"><select aria-label="Livre lié à cette note"><option value="">Note libre</option>${[...db.livres].sort((a, b) => a.titre.localeCompare(b.titre, 'fr')).map((l) => `<option value="${l.id}" ${l.id === n.livre ? 'selected' : ''}>${e(l.titre)}</option>`).join('')}</select><button class="lien rouge" id="jeter" aria-label="Supprimer la note">${ico('poubelle')}</button></div><textarea aria-label="Texte de la note" spellcheck="true" lang="fr" placeholder="Écris ici…">${e(n.texte)}</textarea><div class="bas-page"><span>${dateFr(C.jour(n.cree))}</span></div>`;
  $('textarea', z).oninput = (v) => { n.texte = v.target.value; n.modif = Date.now(); garder(); const b = $(`[data-note="${n.id}"] b`); if (b) b.textContent = titreNote(n); };
  $('select', z).onchange = (v) => { n.livre = v.target.value || null; if (filtre && n.livre !== filtre) filtre = null; garder(); majNotes(); };
  $('#jeter').onclick = () => { db.notes = db.notes.filter((x) => x !== n); garder(); majNotes(); if (n.texte.trim()) dire('La note est supprimée.', ['Annuler', () => { db.notes.push(n); noteOuverte = n.id; garder(); if (ecran === 'notes') majNotes(); }], 8000); };
}

/* ---------- les envies, epinglees sur le tableau */
function majEnvies() {
  const E = [...db.envies].sort((a, b) => b.ajoute - a.ajoute);
  $('#tableau').innerHTML = E.length ? `<div class="tete"><h2>Mes envies</h2><span>${pl(E.length, 'livre')}</span></div><div class="grille">${E.map((l) => `<button class="envie p${C.melange(l.id) % 4}" data-envie="${l.id}">${couv(l, 122)}<strong>${e(l.titre)}</strong><small>${e(l.auteur)}</small></button>`).join('')}</div>` : `<div class="vide"><h2>Rien d’épinglé pour l’instant</h2><p>Garde ici les livres que tu aimerais avoir. Ils ne se mélangeront pas avec ceux de tes étagères.</p><button class="fort" data-va="ajout">${ico('plus')}Ajouter une envie</button></div>`;
}
function ouvrirEnvie(l) {
  const f = fenetre(`${CROIX}<div class="tete-livre">${couv(l, 116)}<div><strong class="titre">${e(l.titre)}</strong>${e(l.auteur)}<p class="aide">${e([l.pages ? pl(l.pages, 'page') : '', l.annee, l.editeur].filter(Boolean).join(', '))}</p></div></div>${l.resume ? `<p class="resume">${e(l.resume)}</p>` : ''}<label class="champ">Pourquoi, ou qui te l’a conseillé ? (facultatif)<textarea rows="2" maxlength="600">${e(l.raison)}</textarea></label><div class="pied"><button class="lien rouge gauche" id="e-retire">${ico('poubelle', 18)}Retirer</button><button class="fort" id="e-recu">${ico('recu')}Je l’ai maintenant</button></div>`, 'envie', 520);
  $('textarea', f).oninput = (v) => { l.raison = v.target.value; garder(); };
  const fin = () => { garder(); fermer(); if (ecran === 'envies') majEnvies(); };
  $('#e-retire').onclick = () => { db.envies = db.envies.filter((x) => x !== l); fin(); dire(`« ${l.titre} » n’est plus dans tes envies.`, ['Annuler', () => { db.envies.push(l); garder(); if (ecran === 'envies') majEnvies(); }], 8000); };
  $('#e-recu').onclick = () => { const n = { ...l, statut: 'lire', ajoute: Date.now() }; db.envies = db.envies.filter((x) => x !== l); db.livres.push(n); fin(); dire(`« ${l.titre} » a rejoint tes étagères, avec le ruban « À lire ensuite ».`, ['Annuler', () => { db.livres = db.livres.filter((x) => x !== n); db.envies.push(l); garder(); if (ecran === 'envies') majEnvies(); }], 9000); };
}

/* ---------- objectif de livres pour l'annee */
const anneeVisee = () => { const d = new Date(), a = d.getFullYear(); return R().annuel[a] === undefined && d.getMonth() > 9 ? a + 1 : a; };
function objectifAnnuel(an) {
  const n = R().annuel[an], ici = new Date().getFullYear(); if (!n) { const s = R().annuel[an + 1]; return an === ici && s ? `<div class="annuel"><h3>Mon objectif pour ${an + 1}</h3><p class="aide">${pl(s, 'livre')}. Les compteurs partent le 1er janvier.</p>${dosAnnuels([], s)}</div>` : ''; }
  const F = db.livres.filter((l) => l.fin && l.fin.slice(0, 4) === String(an)).sort((a, b) => a.fin.localeCompare(b.fin));
  return `<div class="annuel"><h3>Mon objectif ${an}</h3><p class="aide">${F.length >= n ? `Objectif atteint, bravo ! ${pl(F.length, 'livre')} sur ${n}.` : `${pl(F.length, 'livre')} sur ${n}.`}</p>${dosAnnuels(F, n)}</div>`;
}
function dosAnnuels(F, n) {
  if (n > 24) return `<div class="barre" style="margin-top:12px"><i style="width:${Math.min(100, F.length / n * 100)}%"></i></div>`; const w = Math.min(34, 440 / n - 4);
  return `<div class="dos-annuels" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const l = F[i], h = 52 + (i * 7) % 13; return `<i style="width:${w.toFixed(1)}px;height:${h}px${l ? `;background-color:rgb(${Decor.teintes[0][teinteDe(l)].join(',')})` : ''}" class="${l ? 'rempli' : ''}"></i>`; }).join('')}</div>`;
}

/* ---------- statistiques : un livre qui s'ouvre */
let cal = { an: 0, m: 0, jour: null }; const PAGES = 3;
function ouvrirStats() { const s = $('#stats'); annee = new Date().getFullYear(); page = 0; cal = { an: annee, m: new Date().getMonth(), jour: null }; $('#titre-stats').textContent = 'Mes lectures'; s.classList.remove('pret', 'ouvre'); void s.offsetWidth; majStats(); s.classList.add('ouvre'); clearTimeout(s.t); s.t = setTimeout(() => s.classList.add('pret'), Decor.mq.matches ? 60 : 1720); }
function barres(V, { w, h, noms, dire: txt, cible }) {
  const max = Math.max(...V, cible || 0, 1), H = h - 46, pas = w / V.length, l = Math.min(24, pas - 8), Y = (v) => 24 + H - v / max * H;
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${e(V.map((v, i) => txt(v, i)).join(' ; '))}">${cible ? `<line x1="0" x2="${w}" y1="${Y(cible)}" y2="${Y(cible)}" stroke="#B5A695" stroke-width="1.500" stroke-dasharray="2 5" stroke-linecap="round"/>` : ''}<line x1="0" x2="${w}" y1="${24 + H}" y2="${24 + H}" stroke="#DDD2C2" stroke-width="1"/>${V.map((v, i) => { const x = i * pas + (pas - l) / 2, y = Y(v), k = 24 + H - y, r = Math.min(4, k); return `${k > .5 ? `<path d="M${x} ${24 + H}V${y + r}q0-${r} ${r}-${r}h${l - 2 * r}q${r} 0 ${r} ${r}V${24 + H}z" fill="#7A2F50" style="pointer-events:none"/>` : ''}${v > 0 ? `<text class="val" x="${i * pas + pas / 2}" y="${y - 7}" text-anchor="middle" style="pointer-events:none">${v.toLocaleString('fr-FR')}</text>` : ''}<text x="${i * pas + pas / 2}" y="${h - 4}" text-anchor="middle" style="pointer-events:none">${noms[i]}</text>`; }).join('')}</svg>`;
}
function calendrier() {
  const J = C.mois(db, cal.an, cal.m), O = R().objectif, ici = C.jour(Date.now()), vide = (new Date(cal.an, cal.m, 1).getDay() + 6) % 7, nom = MOIS[cal.m], now = new Date(), dernier = cal.an === now.getFullYear() && cal.m === now.getMonth(), lus = J.filter((j) => j.seances.length), finis = J.flatMap((j) => j.finis);
  const g = `<div class="annee"><h2 style="flex:1">${nom[0].toUpperCase() + nom.slice(1)} ${cal.an}</h2><button data-mois="-1" aria-label="Mois précédent">${ico('gauche')}</button><button data-mois="1" aria-label="Mois suivant" ${dernier ? 'disabled' : ''}>${ico('droite')}</button></div>
  <div class="cal">${JOURS.map((x) => `<b>${x}</b>`).join('')}${'<i></i>'.repeat(vide)}${J.map((j, k) => { const n = C.niveau(j, O); return `<button data-jour="${j.jour}" class="n${n}${j.jour === ici ? ' ici' : ''}" ${j.jour > ici ? 'disabled' : ''} aria-pressed="${cal.jour === j.jour}" aria-label="${k + 1} ${nom}${n ? ', ' + C.duree(j.secondes) + ' de lecture' : ''}${j.finis.length ? ', livre terminé' : ''}">${k + 1}${j.finis.length ? SCEAU : ''}</button>`; }).join('')}</div>
  <div class="cal-cle"><span><i class="n1"></i>Un peu</span><span><i class="n2"></i>${O} min ou plus</span><span><i class="n3"></i>${O * 2} min ou plus</span></div>`;
  const s = cal.jour && J.find((j) => j.jour === cal.jour); let d;
  if (s) {
    const par = {}; s.seances.forEach((x) => { (par[x.livre] = par[x.livre] || []).push(x); }); s.finis.forEach((l) => { par[l.id] = par[l.id] || []; }); const L = Object.entries(par).map(([i, v]) => [livre(i), v]).filter((x) => x[0]), jd = new Date(cal.jour + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const dit = (x) => [x.duree ? C.duree(Math.max(60, x.duree)) : '', x.a > x.de ? `pages ${x.de} à ${x.a}` : ''].filter(Boolean).join(', ') || 'Un moment';
    d = `<h2>${jd[0].toUpperCase() + jd.slice(1)}</h2><div class="journee">${L.length ? L.map(([l, v]) => `<div class="aime">${couv(l, 64)}<div style="min-width:0;flex:1"><strong>${e(l.titre)}</strong>${v.map((x) => `<button class="moment" data-seance="${x.id}" aria-label="Modifier : ${dit(x)}">${dit(x)}${ico('crayon', 15)}</button>`).join('')}${l.fin === cal.jour ? '<p>Terminé ce jour-là</p>' : ''}</div></div>`).join('') : '<p>Pas de lecture notée ce jour-là.</p>'}</div><div class="suite"><button class="tourne" data-moment="" data-quand="${cal.jour}">${ico('plus', 18)}Ajouter un moment</button><button class="lien" data-jour="${cal.jour}">Voir tout le mois</button></div>`;
  } else d = `<h2>Ce mois-ci</h2>${dernier ? '' : ''}<div class="chiffres"><div><b>${lus.length}</b>${lus.length > 1 ? 'jours de lecture' : 'jour de lecture'}</div><div><b>${C.duree(J.reduce((t, j) => t + j.secondes, 0))}</b>de lecture</div><div><b>${J.reduce((t, j) => t + j.pages, 0).toLocaleString('fr-FR')}</b>pages lues</div><div><b>${finis.length}</b>${finis.length > 1 ? 'livres terminés' : 'livre terminé'}</div></div>${finis.length ? `<div class="finis">${finis.slice(0, 8).map((l) => couv(l, 80)).join('')}</div>` : ''}<p class="aide">Touche un jour pour voir ce que tu as lu, ou pour noter une lecture oubliée.</p><div class="suite"><button class="tourne" data-moment="">${ico('plus', 18)}Ajouter un moment</button></div>`;
  if (!dernier) d = d.replace('<h2>Ce mois-ci</h2>', `<h2>En ${nom} ${cal.an}</h2>`); return [g, d];
}
function majStats() {
  const ici = new Date().getFullYear(), Y = C.annees(db, ici), S = C.annee(db, annee), sem = C.semaine(db, Date.now()), z = $('#pages'), O = R().objectif, i = Y.indexOf(annee);
  const g1 = `<div class="annee"><h2 style="flex:1">Mon année ${annee}</h2><button data-annee="-1" aria-label="Année précédente" ${i <= 0 ? 'disabled' : ''}>${ico('gauche')}</button><button data-annee="1" aria-label="Année suivante" ${i >= Y.length - 1 ? 'disabled' : ''}>${ico('droite')}</button></div><div class="chiffres"><div><b>${S.livres}</b>${S.livres > 1 ? 'livres terminés' : 'livre terminé'}</div><div><b>${S.pages.toLocaleString('fr-FR')}</b>${S.pages > 1 ? 'pages lues' : 'page lue'}</div><div><b>${C.duree(S.secondes)}</b>de lecture</div><div><b>${S.jours}</b>${S.jours > 1 ? 'jours avec un livre' : 'jour avec un livre'}</div></div><div style="margin-top:8px"><h3>Cette semaine, en minutes</h3><p class="aide" style="margin-bottom:8px">Le pointillé marque ton objectif de ${O} min.</p>${barres(sem.map((j) => C.minutes(j.secondes)), { w: 440, h: 190, noms: JOURS, cible: O, dire: (v, k) => `${['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'][k]} : ${v} min` })}</div>${objectifAnnuel(annee)}`;
  const d1 = `<h2>Mes pages, mois par mois</h2>${S.pages ? barres(S.mois, { w: 450, h: 330, noms: ['J','F','M','A','M','J','J','A','S','O','N','D'], dire: (v, k) => `${MOIS[k]} : ${pl(v, 'page')}` }) : `<p>Aucune page comptée ${annee === ici ? 'pour l’instant' : 'cette année-là'}. Lance une lecture, ou indique la date de fin d’un livre déjà lu : la page se remplira.</p>`}${S.plusLongue >= 60 ? `<p>Ta plus longue lecture d’affilée : <strong>${C.duree(S.plusLongue)}</strong>.</p>` : ''}`;
  const P = C.preferes(db).slice(0, 4), H = (T) => { const m = Math.max(...T.map((t) => t[1])); return `<div class="hz">${T.slice(0, 5).map(([n, v]) => `<span>${e(n)}</span><i style="width:${v / m * 100}%"></i><b>${v}</b>`).join('')}</div>`; }, au = C.auteurs(db), ge = C.genres(db);
  const g2 = `<h2>Mes coups de cœur</h2>${P.length ? P.map((l) => `<div class="aime">${couv(l, 72)}<div style="min-width:0"><strong>${e(l.titre)}</strong>${etoiles(l.note, 18)}<p>${e(l.avis)}</p></div></div>`).join('') : '<p>Donne une note à un livre avec « Mon avis ». Tes préférés viendront se coller ici.</p>'}`;
  const d2 = `<h2>Mes auteurs</h2>${au.length ? '<p class="aide">Nombre de livres lus</p>' + H(au) : '<p>Ils apparaîtront dès ton premier livre terminé.</p>'}${ge.length ? `<h2 style="margin-top:14px">Mes genres</h2>${H(ge)}` : ''}`;
  const [cg, cd] = calendrier(), G = [g1, cg, g2], D = [d1, cd, d2];
  z.innerHTML = `<section class="pg g">${G[page]}${page ? `<button class="tourne" style="left:0" data-tourne="-1">${ico('gauche')}Page précédente</button>` : ''}</section><section class="pg d">${D[page]}${page < PAGES - 1 ? `<button class="tourne" style="right:0" data-tourne="1">Tourner la page${ico('droite')}</button>` : ''}</section>`;
}
function tourner(s) { const f = $('#feuille'); if (!f.hidden) return; const z = $('#pages'); if (Decor.mq.matches) { page += s; return majStats(); } f.className = s > 0 ? 'avant' : 'arriere'; f.hidden = false; z.style.transition = 'opacity .18s'; z.style.opacity = 0; setTimeout(() => { page += s; majStats(); }, 400); setTimeout(() => { f.hidden = true; z.style.opacity = ''; }, 800); }

/* ---------- synchronisation entre appareils */
const motsSynchro = () => { const s = Synchro.etat, d = s.quand && new Date(s.quand), h = d ? `${C.jour(d) === C.jour(Date.now()) ? '' : 'le ' + dateFr(C.jour(d)) + ' '}à\u00a0${d.getHours()}\u00a0h\u00a0${String(d.getMinutes()).padStart(2, '0')}` : ''; return { ok: `Tout est à jour. Dernier échange ${h}.`, encours: 'Échange en cours…', hors: `Pas de connexion pour l’instant. ${h ? `Dernier échange ${h}. ` : ''}Tes changements partiront tout seuls.`, verrou: 'Le code secret a changé. Reconnecte cet appareil.' }[s.etat] || 'Échange en cours…'; };
async function majSynchro() {
  const z = $('#r-synchro'); if (!z) return; const s = await pont.synchroEtat(); if (!z.isConnected) return;
  z.innerHTML = `<div><strong>Synchronisation avec l’iPhone</strong><p class="aide${Synchro.etat.etat === 'verrou' ? ' erreur' : ''}">${s.relie ? motsSynchro() : 'Retrouve tes livres, tes notes et ton temps de lecture sur les deux appareils.'}</p></div><div>${s.relie ? `<button class="lien" id="y-coupe">Arrêter</button>` : ''}${!s.relie || Synchro.etat.etat === 'verrou' ? `<button class="lien" id="y-relie">${ico('synchro', 18)}Connecter</button>` : ''}</div>`;
  if ($('#y-relie')) $('#y-relie').onclick = () => relierAppareil(s.adresse); if ($('#y-coupe')) $('#y-coupe').onclick = async () => { Synchro.couper(); await pont.synchroCouper(); majSynchro(); dire('La synchronisation est arrêtée. Rien n’est effacé.'); };
}
function relierAppareil(adresse) {
  const f = fenetre(`${CROIX}<h2>Connecter l’iPhone et le PC</h2><p class="aide">Écris l’adresse de ton appli en ligne et ton code secret. Tu n’auras à le faire qu’une fois.</p><form class="colonne"><label class="champ">Adresse<input name="a" required autocomplete="off" spellcheck="false" placeholder="ma-bibliotheque.exemple.workers.dev" value="${e(adresse || '')}" autofocus></label><label class="champ">Code secret<input name="c" type="password" required autocomplete="off"></label><p class="aide erreur" role="alert"></p><div class="pied"><button type="button" class="lien" data-ferme>Annuler</button><button class="fort">Connecter</button></div></form>`, 'relier', 500), F = $('form', f);
  F.onsubmit = async (v) => { v.preventDefault(); const b = $('.fort', F), z = $('.erreur', F); b.disabled = true; z.textContent = ''; const r = await pont.synchroConnecter(F.a.value, F.c.value); if (!f.isConnected) return; b.disabled = false;
    if (r !== 'ok') { z.textContent = { faux: 'Ce n’est pas le bon code.', attendre: 'Trop d’essais. Attends un quart d’heure.', adresse: 'Cette adresse n’est pas valable.', 'sans-code': 'Le code secret n’est pas encore réglé dans Cloudflare.' }[r] || 'Impossible de joindre cette adresse. Vérifie-la, et ta connexion.'; return; }
    await ecrire(); Synchro.couper(); await Synchro.demarrer('ok'); fermer(); dire('C’est connecté. Tes appareils se mettent à jour.', null, 6000); };
}
Synchro.suivre(() => { if ($('#r-synchro')) majSynchro(); });

/* ---------- copie de securite hors du PC */
async function majSecurite(s) {
  s = s || await pont.securiteEtat(); const z = $('#r-etat'); if (!z) return; const d = s.derniere && new Date(s.derniere), nom = s.dossier && s.dossier.split(/[\\/]/).filter(Boolean).pop();
  z.classList.toggle('erreur', s.erreur); z.textContent = !s.dossier ? 'Choisis un dossier OneDrive, Google Drive ou une clé USB. Si ton PC tombe en panne, rien n’est perdu.' : s.erreur ? `Le dossier « ${nom} » est introuvable ou protégé. La copie reprendra dès qu’il sera accessible.` : `Dans « ${nom} ». ${d ? `Dernière copie ${C.jour(d) === C.jour(Date.now()) ? 'aujourd’hui' : 'le ' + dateFr(C.jour(d))} à\u00a0${d.getHours()}\u00a0h\u00a0${String(d.getMinutes()).padStart(2, '0')}.` : 'La première copie se fera dès que tu auras un livre.'}`;
  $('#r-boutons').innerHTML = `<button class="lien" id="r-dossier">${ico('dossier', 18)}${s.dossier ? 'Changer' : 'Choisir un dossier'}</button>${s.dossier ? '<button class="lien" id="r-stop">Arrêter</button>' : ''}`;
  $('#r-dossier').onclick = async () => { await ecrire(); const n = await pont.securiteChoisir(); if (n) { majSecurite(n); if (!n.erreur && n.derniere) dire('Une première copie est faite. La suite sera automatique.'); } }; if ($('#r-stop')) $('#r-stop').onclick = async () => majSecurite(await pont.securiteArreter());
}
setTimeout(async () => { const s = await pont.securiteEtat(); if (s.dossier && s.erreur) dire('La copie de sécurité n’a pas pu se faire.', ['Voir', ouvrirReglages], 12000); }, 9000);

/* ---------- sons : fond de la piece, et table de melange de « Je lis » */
const S0 = { fond: true, fondVol: .5, mix: {}, niveaux: {}, vol: .7, muet: false, radio: false, poste: 'morceaux', volRadio: .6 };
function son() { const r = R(); r.sons = { ...S0, ...(r.sons || {}) }; if (!Sons.RADIOS[r.sons.poste]) r.sons.poste = 'morceaux'; return r.sons; }
let etaitIci = false;
function majSons() {
  if (!db) return; const s = son(), ici = ecran === 'seance', M = {}, passage = ici !== etaitIci; etaitIci = ici; if (ici && !s.muet) Object.keys(s.mix).forEach((n) => { if (s.mix[n]) M[n] = s.niveaux[n] || .6; });
  Sons.session(ici ? 'playback' : 'ambient'); Sons.melange(M, s.vol, passage ? 1.6 : 1.1); Sons.radio(ici && s.radio && !s.muet ? s.poste : null, s.volRadio * s.vol / .7 > 1 ? 1 : s.volRadio * s.vol / .7); Sons.fond({ oui: s.fond && !ici && !document.hidden, nuit: nuit(), vol: s.fondVol }, passage ? 1.6 : 1.2); // le fond est partout, sauf sur « Je lis »
}
const glissiere = (attr, v, nom) => `<input type="range" min="5" max="100" value="${Math.round(v * 100)}" ${attr} aria-label="${nom}" style="--v:${Math.round((v * 100 - 5) / .95)}%">`;
function majMixeur() {
  const s = son(), m = $('#mixeur'); if (!m) return;
  m.innerHTML = `<div class="bruits"><h3>Bruits d’ambiance</h3><div class="touches">${Sons.BRUITS.map(([n, t]) => `<div class="touche"><button data-bruit="${n}" aria-pressed="${!!s.mix[n]}">${ico('s_' + n, 26)}<span>${t}</span></button>${s.mix[n] ? glissiere(`data-niveau="${n}"`, s.niveaux[n] || .6, 'Volume : ' + t) : ''}</div>`).join('')}</div></div>
  <div class="poste"><div class="haut-poste"><h3>Radio lo-fi</h3><div class="general"><button id="muet" aria-pressed="${s.muet}" aria-label="${s.muet ? 'Remettre le son' : 'Couper le son'}">${ico(s.muet ? 'muet' : 'volume', 20)}</button>${glissiere('id="vol-general"', s.vol, 'Volume général')}</div></div><div class="lecteur"><button id="radio-va" aria-label="${s.radio ? 'Arrêter la radio' : 'Lancer la radio'}" aria-pressed="${s.radio}">${ico(s.radio ? 'pause' : 'jouer', 24)}</button><div><strong id="radio-titre"></strong><small id="radio-etat"></small></div><button id="radio-suite" aria-label="Morceau suivant">${ico('suivant', 20)}</button>${s.radio ? glissiere('id="vol-radio"', s.volRadio, 'Volume de la radio') : ''}</div><div class="stations">${Object.entries(Sons.RADIOS).map(([k, x]) => `<button data-poste="${k}" aria-pressed="${s.poste === k}">${x.nom}</button>`).join('')}</div></div>`;
  majPoste();
}
function majPoste() {
  const s = son(), t = $('#radio-titre'), x = Sons.radioEtat; if (!t) return; const local = s.poste === 'morceaux', joue = s.radio && x.quoi;
  t.textContent = joue && local && x.titre ? x.titre : local ? 'Huit morceaux calmes' : Sons.RADIOS[s.poste].nom; $('#radio-suite').hidden = !(joue && local);
  $('#radio-etat').innerHTML = joue && x.etat === 'panne' ? (local ? 'Ce morceau ne se lance pas.' : 'Pas de réponse. Vérifie ta connexion.') + ' <button id="radio-encore">Réessayer</button>' : joue && x.etat === 'charge' ? 'Un instant…' : local ? 'Sans internet' : 'En direct, avec internet';
}
Sons.suivre(majPoste);
$('#mixeur').addEventListener('click', (v) => {
  const q = (x) => v.target.closest(x), s = son(); let b, refaire = true;
  if ((b = q('[data-bruit]'))) { const n = b.dataset.bruit; if (s.mix[n]) delete s.mix[n]; else { s.mix[n] = true; s.muet = false; } } else if (q('#radio-va')) { s.radio = !s.radio; if (s.radio) s.muet = false; } else if ((b = q('[data-poste]'))) { s.poste = b.dataset.poste; s.radio = true; s.muet = false; } else if (q('#muet')) s.muet = !s.muet; else if (q('#radio-suite')) { Sons.suivant(); refaire = false; } else if (q('#radio-encore')) { Sons.reessayer(); refaire = false; } else return;
  if (!refaire) return; const a = document.activeElement, c = a && (a.id ? '#' + a.id : a.dataset.bruit ? `[data-bruit="${a.dataset.bruit}"]` : a.dataset.poste ? `[data-poste="${a.dataset.poste}"]` : ''); majSons(); majMixeur(); if (c && $(c)) $(c).focus({ preventScroll: true }); garder();
});
$('#mixeur').addEventListener('input', (v) => { const t = v.target, s = son(), x = t.value / 100; t.style.setProperty('--v', (t.value - 5) / .95 + '%'); if (t.dataset.niveau) s.niveaux[t.dataset.niveau] = x; if (t.id === 'vol-general') { s.vol = x; if (s.muet) { s.muet = false; majSons(); garder(); const d = $('#muet'); d.innerHTML = ico('volume', 20); d.setAttribute('aria-pressed', 'false'); d.setAttribute('aria-label', 'Couper le son'); return; } } if (t.id === 'vol-radio') s.volRadio = x; majSons(); garder(); });
document.addEventListener('visibilitychange', majSons);
setInterval(() => { if (db && son().fond) majSons(); }, 20000); // le jour tombe pendant que la fenetre reste ouverte

/* ---------- parametres */
function ouvrirReglages() {
  const f = fenetre(`${CROIX}<h2>Paramètres</h2><div class="ligne"><span>Objectif de lecture par jour</span><div class="pas"><button data-o="-5" aria-label="5 minutes de moins">${ico('moins')}</button><span id="r-o"></span><button data-o="5" aria-label="5 minutes de plus">${ico('plus')}</button></div></div><div class="ligne"><span id="r-an"></span><div class="pas"><button data-n="-1" aria-label="Un livre de moins">${ico('moins')}</button><span id="r-n"></span><button data-n="1" aria-label="Un livre de plus">${ico('plus')}</button></div></div><div><p class="nom-champ">Lumière de la pièce</p><div class="choix" id="r-l">${[['auto', 'Selon l’heure'], ['jour', 'Jour'], ['soir', 'Soir']].map(([v, t]) => `<button data-l="${v}">${t}</button>`).join('')}</div></div><label class="ligne">Animer la pièce et le chat<input type="checkbox" id="r-a" ${R().anime ? 'checked' : ''}></label><label class="ligne">Petit son quand l’objectif est atteint<input type="checkbox" id="r-s" ${R().son ? 'checked' : ''}></label><div class="ligne fond"><label for="r-f">Bruit de fond de la pièce<span class="aide">Le jour, quelques oiseaux et une brise. La nuit, la cheminée. Et le chat ronronne parfois. Ce fond s’arrête sur « Je lis ».</span></label><span id="r-fv"${son().fond ? '' : ' hidden'}>${glissiere('id="r-fvol"', son().fondVol, 'Volume du bruit de fond')}</span><input type="checkbox" id="r-f" ${son().fond ? 'checked' : ''}></div>
  <label class="champ">Clé Google Books (facultatif)<input id="r-g" spellcheck="false" autocomplete="off" value="${e(R().cleGoogle)}"><span class="aide" >Sans clé, la recherche utilise surtout la BnF et Open Library. Avec une clé gratuite de Google, elle trouve plus de résumés et de couvertures.</span></label>
  <div class="securite" id="r-synchro"></div>
  <div class="securite"><div><strong>Copie de sécurité chaque jour</strong><p class="aide" id="r-etat"></p></div><div id="r-boutons"></div></div>
  <div class="pied" style="justify-content:flex-start;gap:4px"><button class="lien" id="r-sauve">${ico('sortir', 18)}Enregistrer une copie</button><button class="lien" id="r-ouvre">${ico('entrer', 18)}Ouvrir une copie</button><button class="fort" data-ferme style="margin-left:auto">C’est bon</button></div>`, 'reglages', 600);
  const V = anneeVisee(); $('#r-an').textContent = 'Livres à lire en ' + V; majSecurite(); majSynchro();
  const maj = () => { $('#r-o').textContent = R().objectif + ' min'; $('#r-n').textContent = R().annuel[V] ? pl(R().annuel[V], 'livre') : 'Aucun'; $$('[data-l]', f).forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === R().lumiere)); if (ecran === 'piece') majPiece(true); garder(); }; maj();
  f.oninput = (v) => { const t = v.target; if (t.id === 'r-g') R().cleGoogle = t.value.trim(); if (t.id === 'r-a') { R().anime = t.checked; $('#scene').classList.toggle('anime', R().anime); } if (t.id === 'r-f') { son().fond = t.checked; $('#r-fv').hidden = !t.checked; majSons(); } if (t.id === 'r-fvol') { t.style.setProperty('--v', (t.value - 5) / .95 + '%'); son().fondVol = t.value / 100; majSons(); return garder(); } if (t.id === 'r-s') { R().son = t.checked; if (t.checked) sonner(); } maj(); };
  f.addEventListener('click', (v) => { const o = v.target.closest('[data-o]'), l = v.target.closest('[data-l]'); if (o) R().objectif = Math.max(5, Math.min(180, R().objectif + +o.dataset.o)); if (l) R().lumiere = l.dataset.l; const k = v.target.closest('[data-n]'); if (k) R().annuel[V] = Math.max(0, Math.min(200, (R().annuel[V] || 0) + +k.dataset.n)); if (o || l || k) maj(); });
  $('#r-sauve').onclick = async () => { try { if (await pont.copieSauver(db)) dire('Ta copie est enregistrée.'); } catch (x) { dire('La copie n’a pas pu être enregistrée à cet endroit.'); } };
  $('#r-ouvre').onclick = async () => { const r = await pont.copieOuvrir(); if (!r) return; if (r.erreur) return dire('Ce fichier n’est pas une copie de ta bibliothèque.'); const g = fenetre(`<h2>Remplacer ta bibliothèque ?</h2><p>La copie contient ${pl(r.donnees.livres.length, 'livre')} et ${pl(r.donnees.notes.length, 'note')}. Elle remplacera ce que tu as maintenant (${pl(db.livres.length, 'livre')}, ${pl(db.notes.length, 'note')}).</p><div class="pied"><button class="lien" data-ferme>Garder l’actuelle</button><button class="fort" id="r-oui">Remplacer</button></div>`, 'remplace', 540); $('#r-oui', g).onclick = () => { const avant = db; db = r.donnees; R().annuel = R().annuel || avant.reglages.annuel; garder(); fermer(); choisi = null; haut = 0; aller('piece'); dire('Ta copie est ouverte.', ['Annuler', () => { db = avant; garder(); aller('piece'); }], 9000); }; };
}

/* ---------- clics et clavier */
document.addEventListener('click', (v) => {
  const q = (s) => v.target.closest(s); let b;
  if ((b = q('[data-ferme]'))) { if (b.closest('#fiche')) choisir(choisi); else fermer(); return; }
  if ((b = q('[data-va]'))) return aller(b.dataset.va); if ((b = q('[data-livre]'))) return choisir(b.dataset.livre); if ((b = q('[data-pas]'))) return defiler(+b.dataset.pas); if ((b = q('[data-res]'))) return voirRes(+b.dataset.res);
  if ((b = q('[data-statut]'))) { A.statut = b.dataset.statut; return montrerRes(); }
  if ((b = q('[data-rebord]'))) return choisir(b.dataset.rebord); if (q('#chat')) { Decor.caresser(); Sons.ronronner(); setTimeout(() => { if (ecran === 'piece' && $('#voile').hidden) tirage(); }, 650); return; }
  if (q('#q-vide')) { menuQuete(false); chercherLivres({ texte: '', type: '' }); return $('#q-biblio').focus(); } if (q('#q-type')) return menuQuete($('#q-menu').hidden); if ((b = q('[data-type]'))) { menuQuete(false); return chercherLivres({ type: b.dataset.type }); } if (!$('#q-menu').hidden) menuQuete(false); if (q('#lampe')) { R().lumiere = nuit() ? 'jour' : 'soir'; garder(); return majPiece(true); }
  if ((b = q('[data-envie]'))) return ouvrirEnvie(db.envies.find((x) => x.id === b.dataset.envie));
  if ((b = q('[data-moment]'))) return ouvrirMoment({ livre: b.dataset.moment || null, jour: b.dataset.quand }); if ((b = q('[data-seance]'))) return ouvrirMoment({ seance: db.seances.find((x) => x.id === b.dataset.seance) });
  if ((b = q('[data-repere]'))) return marquer(livre(choisi), b.dataset.repere);
  if ((b = q('[data-fiche]'))) { const l = livre(choisi), a = b.dataset.fiche; if (a === 'lit') lancer(l.id); if (a === 'commence') commencer(l); if (a === 'relit') commencer(l, true); if (a === 'avis') ouvrirAvis(l); if (a === 'modifie') ouvrirModif(l); if (a === 'rendu') rendu(l); if (a === 'resume') ouvrirResume(l); if (a === 'notes') { filtre = l.id; const n = db.notes.some((x) => x.livre === l.id); aller('notes'); if (!n) nouvelleNote(l.id); } return; }
  if (q('#note-neuve') || q('#stylo')) return nouvelleNote(); if ((b = q('[data-note]'))) { noteOuverte = b.dataset.note; nettoyerNotes(); return majNotes(); } if (q('[data-tout]')) { filtre = null; return majNotes(); }
  if ((b = q('[data-jour]'))) { cal.jour = cal.jour === b.dataset.jour ? null : b.dataset.jour; return majStats(); } if ((b = q('[data-mois]'))) { const d = new Date(cal.an, cal.m + +b.dataset.mois, 1); cal = { an: d.getFullYear(), m: d.getMonth(), jour: null }; return majStats(); }
  if ((b = q('[data-tourne]'))) return tourner(+b.dataset.tourne); if ((b = q('[data-annee]'))) { const Y = C.annees(db, new Date().getFullYear()); annee = Y[Y.indexOf(annee) + +b.dataset.annee]; return majStats(); }
  if (ecran === 'piece' && choisi && $('#voile').hidden && !q('#fiche') && !q('#message') && !q('#quete')) choisir(choisi);
});
addEventListener('keydown', (v) => {
  if ((v.ctrlKey || v.metaKey) && v.key.toLowerCase() === 'f' && ecran === 'piece' && $('#voile').hidden) { v.preventDefault(); $('#q-biblio').focus(); $('#q-biblio').select(); return; }
  if (v.key === 'Escape') { if (!$('#voile').hidden) return fermer(); if (!$('#q-menu').hidden) return menuQuete(false); if (ecran === 'piece' && !choisi && cherche()) return chercherLivres({ texte: '', type: '' }); if (ecran === 'piece' && choisi) return choisir(choisi); if (ecran === 'notes' || ecran === 'stats') return aller('piece'); }
  if (v.key === 'Tab' && !$('#voile').hidden) { const F = $$('button,input,textarea,select', $('#voile')).filter((x) => !x.disabled && x.offsetParent); if (!F.length) return; const a = document.activeElement; if (v.shiftKey && (a === F[0] || !$('#voile').contains(a))) { v.preventDefault(); F[F.length - 1].focus(); } else if (!v.shiftKey && (a === F[F.length - 1] || !$('#voile').contains(a))) { v.preventDefault(); F[0].focus(); } }
  if (ecran === 'piece' && $('#voile').hidden && (v.key === 'PageDown' || v.key === 'PageUp')) defiler(v.key === 'PageDown' ? 1 : -1);
});
/* la peinture remplit la fenetre ; l'interface garde sa propre echelle */
let ech = 1;
function cadrer() {
  const W = innerWidth, H = innerHeight, bureau = ['notes', 'stats', 'envies'].includes(ecran);
  ech = bureau ? Math.min(H / 900, W / 1340) : Math.min(Math.max(W / 1440, H / 900), H / (ecran === 'seance' ? 850 : 742), W / 1270);
  const vw = W / ech, vh = H / ech, x = vw >= 1440 ? (1440 - vw) / 2 : bureau ? Math.min(20, 1440 - vw) : Math.min(ecran === 'seance' ? 60 : 22, 1440 - vw), y = vh >= 900 ? (900 - vh) / 2 : bureau ? 900 - vh : Math.min(ecran === 'seance' ? 0 : 44, 900 - vh);
  $('#seance').classList.toggle('large', vw > 1446); $('#scene').style.transform = `scale(${ech}) translate(${-x}px,${-y}px)`;
  const u = Math.max(.7, Math.min(W / 1440, H / 830, 1.7)), i = $('#ui'); i.style.width = W / u + 'px'; i.style.height = H / u + 'px'; i.style.transform = `scale(${u})`; if (choisi && db) placerFiche();
}
addEventListener('resize', cadrer); addEventListener('scroll', () => scrollTo(0, 0)); cadrer();
let avant = 0, etaitNuit = null; function boucle(ms) { requestAnimationFrame(boucle); if (ms - avant < 30 || !db) return; avant = ms; if (!$('#voile').hidden && (ecran !== 'piece' || etaitNuit === nuit()) && Math.abs(Decor.n - (nuit() ? 1 : 0)) < .01) return; if (ecran === 'piece') { const n = nuit(); if (etaitNuit !== null && n !== etaitNuit && $('#voile').hidden) majPiece(true); etaitNuit = n; Decor.piece(ms / 1000, n, R().anime); } if (ecran === 'seance') Decor.lecture(ms / 1000, R().anime, (L && L.part) || 0); }

(async () => {
  const r = await pont.charger(); db = r.donnees; R().annuel = R().annuel || { 2027: 10 }; $('#scene').classList.toggle('anime', R().anime); await Promise.all([Decor.charger(), ...['700 20px Aleo', '500 20px Caveat', '500 16px Figtree', '600 16px Literata'].map((f) => document.fonts.load(f))]); Decor.n = nuit() ? 1 : 0; majPiece(); aller('piece'); requestAnimationFrame(boucle);
  if (r.etat === 'recupere') dire('Le fichier de ta bibliothèque était abîmé. J’ai repris la dernière sauvegarde automatique.', null, 12000); if (r.etat === 'perdu') dire('Le fichier de ta bibliothèque est illisible. Il est gardé de côté, et une bibliothèque vide est ouverte.', null, 12000);
  if (db.brouillon) { const b = db.brouillon; if (livre(b.livre) && b.duree > 0 && C.jour(b.date) === C.jour(Date.now())) L = { livre: b.livre, etape: b.page ? 'page' : 'lit', acquis: b.duree, depuis: null, debut: b.date, sonne: !!b.sonne }; else terminerBrouillon('Ta dernière lecture a été retrouvée et enregistrée.'); }
  db.livres.forEach((l) => { if (l.saga === undefined) Object.assign(l, C.trouverSaga(l.titre) || { saga: '', tome: null }); }); majPiece(); document.body.dataset.pret = '1'; Synchro.demarrer(r.etat);
})();
