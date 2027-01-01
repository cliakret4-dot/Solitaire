/* Les sons : fond de la piece (jour / nuit), bruits d'ambiance et radio lo-fi de « Je lis ». */
const Sons = (() => {
  const BRUITS = [['pluie', 'Pluie'], ['orage', 'Orage'], ['ruisseau', 'Ruisseau'], ['vagues', 'Vagues'], ['oiseaux', 'Oiseaux'], ['vent', 'Brise'], ['feu', 'Cheminée'], ['grillons', 'Grillons'], ['cafe', 'Café'], ['ronron', 'Ronron']];
  const MORCEAUX = [['the-tiede', 'Thé tiède'], ['dimanche-gris', 'Dimanche gris'], ['sieste-du-chat', 'La sieste du chat'], ['page-suivante', 'Page suivante'], ['fenetre-ouverte', 'Fenêtre ouverte'], ['minuit-passe', 'Minuit passé'], ['marque-page', 'Marque-page'], ['derniere-lampe', 'Dernière lampe']];
  const RADIOS = { morceaux: { nom: 'Hors ligne' }, laut: { nom: 'laut.fm lofi', url: 'https://lofi.stream.laut.fm/lofi' }, code: { nom: 'Code Radio', url: 'https://coderadio-admin-v2.freecodecamp.org/listen/coderadio/radio.mp3' } };
  const attente = (ms) => new Promise((f) => setTimeout(f, ms)), doux = (v) => v * v; // l'oreille entend mieux une courbe au carre
  let ext = 'ogg', ctx = null, lu = new Map(), voix = new Map(), dodo = null;

  /* ----- boucles (Web Audio : reprise exacte, sans blanc) */
  let sortie = null, bout = null; // un limiteur doux : plusieurs sons forts ensemble ne grincent pas
  function contexte() { if (!ctx) { ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'playback' }); sortie = ctx.createDynamicsCompressor(); sortie.threshold.value = -9; sortie.knee.value = 6; sortie.ratio.value = 14; sortie.attack.value = .004; sortie.release.value = .25; if (mobile) { const f = bout = ctx.createMediaStreamDestination(); sortie.connect(f); sortieTel = new Audio(); sortieTel.srcObject = f.stream; sortieTel.play().catch(() => {}); } else sortie.connect(bout = ctx.destination); } clearTimeout(dodo); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const tampon = (nom) => { if (!lu.has(nom)) lu.set(nom, fetch('sons/' + nom + '.' + ext).then((r) => { if (!r.ok) throw Error(nom); return r.arrayBuffer(); }).then((b) => contexte().decodeAudioData(b)).catch((x) => { lu.delete(nom); throw x; })); return lu.get(nom); };
  async function mettre(cle, nom, niveau, temps = 1.2) {
    let v = voix.get(cle); if (v) { v.niveau = niveau; if (v.gain) viser(v, temps); return; } if (!niveau) return;
    v = { nom, niveau, gain: null, src: null }; voix.set(cle, v); contexte();
    try { const b = await tampon(nom); if (voix.get(cle) !== v) return menage(); if (!v.niveau) { voix.delete(cle); return menage(); }
      v.gain = ctx.createGain(); v.gain.gain.value = 0; v.src = ctx.createBufferSource(); v.src.buffer = b; v.src.loop = true; if (ext !== 'ogg') { v.src.loopStart = .25; v.src.loopEnd = .25 + Math.floor(b.duration - .45); } v.src.connect(v.gain).connect(sortie); v.src.start(0, .25 + Math.random() * (b.duration - .6)); viser(v, temps); } catch (x) { if (voix.get(cle) === v) voix.delete(cle); }
  }
  function viser(v, temps) {
    const t = ctx.currentTime, g = v.gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v.niveau, t, temps / 3); clearTimeout(v.fin);
    if (!v.niveau) v.fin = setTimeout(() => { if (v.niveau) return; try { v.src.stop(); } catch (x) {} v.src.disconnect(); v.gain.disconnect(); for (const [c, w] of voix) if (w === v) voix.delete(c); menage(); }, temps * 1600 + 200);
  }
  function menage() { const pris = new Set([...voix.values()].map((v) => v.nom)); for (const n of [...lu.keys()]) if (!pris.has(n)) lu.delete(n); if (!voix.size && ctx) { clearTimeout(dodo); dodo = setTimeout(() => { if (!voix.size && !(table && quoi)) ctx.suspend(); }, 3000); } }

  /* ----- fond de la piece : jour = oiseaux et brise, nuit = cheminee ; le chat ronronne de temps en temps */
  const FOND = { oiseaux: .22, vent: .11, feu: .23, ronron: .24 };
  let F = { oui: false, nuit: false, vol: .5 }, souffle = 1, chatVoix = false, hChat = null, hSouffle = null;
  const nivF = (n) => FOND[n] * doux(F.vol) * 2.6;
  function poserFond(temps = 4) { const j = F.oui && !F.nuit, s = F.oui && F.nuit; mettre('f-oiseaux', 'oiseaux', j ? nivF('oiseaux') * souffle : 0, temps); mettre('f-vent', 'vent', j ? nivF('vent') * (1.5 - souffle * .6) : 0, temps); mettre('f-feu', 'feu', s ? nivF('feu') : 0, temps); mettre('f-ronron', 'ronron', F.oui && chatVoix ? nivF('ronron') : 0, 3); }
  function respirer() { clearTimeout(hSouffle); if (!F.oui) return; hSouffle = setTimeout(() => { souffle = .25 + Math.random() * .75; poserFond(12); respirer(); }, 15000 + Math.random() * 25000); }
  function chatPlusTard(d) { clearTimeout(hChat); if (!F.oui) { chatVoix = false; return; } hChat = setTimeout(() => ronronner(14 + Math.random() * 16), d); }
  function ronronner(s) { if (!F.oui) return; chatVoix = true; poserFond(3); clearTimeout(hChat); hChat = setTimeout(() => { chatVoix = false; poserFond(3); chatPlusTard((100 + Math.random() * 170) * 1000); }, s * 1000); }
  function fond(o, sortieEn = 1.2) { const avant = F; F = { ...F, ...o }; if (F.oui !== avant.oui) { if (!F.oui) chatVoix = false; respirer(); chatPlusTard((25 + Math.random() * 40) * 1000); } if (F.oui !== avant.oui || F.nuit !== avant.nuit || F.vol !== avant.vol) poserFond(F.vol !== avant.vol ? .3 : F.oui !== avant.oui ? sortieEn : 4); }

  /* ----- bruits de « Je lis » */
  function melange(M, vol, temps = 1.1) { BRUITS.forEach(([n]) => mettre('m-' + n, n, M && M[n] ? doux(M[n]) * doux(vol) * 1.4 : 0, temps)); }

  /* ----- radio lo-fi */
  /* sur iPhone, un site ne peut pas changer le volume d'un lecteur : la musique passe donc par la meme table que les bruits */
  const ordinaire = new Audio(); let poste = ordinaire, mobile = false, sortieTel = null, table = null, branche = null, force = 1;
  const volume = (v) => { force = v; if (table && poste === branche) { table.gain.cancelScheduledValues(ctx.currentTime); table.gain.setTargetAtTime(v, ctx.currentTime, .02); } else poste.volume = v; };
  function prendre(simple) { const avant = poste; if (!mobile || simple) poste = ordinaire; else { contexte(); if (!branche) { branche = new Audio(); branche.preload = 'auto'; brancher(branche); table = ctx.createGain(); table.gain.value = 0; ctx.createMediaElementSource(branche).connect(table).connect(bout); } poste = branche; } if (avant !== poste) { avant.pause(); avant.removeAttribute('src'); } volume(force); } let quoi = null, volR = 0, cible = 0, pas = null, sac = [], titre = '', etat = 'coupe', url = null, garde = null, tour = 0, suivi = () => {};
  const dit = (e, t) => { etat = e; if (t !== undefined) titre = t; suivi(); };
  function glisser(v, fini) { cible = v; clearInterval(pas); pas = setInterval(() => { const d = cible - force; if (Math.abs(d) < .012) { volume(cible); clearInterval(pas); if (fini) fini(); } else volume(Math.max(0, Math.min(1, force + d * .16))); }, 40); }
  function lacher() { clearTimeout(garde); poste.pause(); poste.removeAttribute('src'); poste.load(); if (url) { URL.revokeObjectURL(url); url = null; } }
  async function morceau() {
    const T = ++tour; if (!sac.length) { sac = MORCEAUX.slice(); for (let i = sac.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [sac[i], sac[j]] = [sac[j], sac[i]]; } if (sac.at(-1)[1] === titre) sac.unshift(sac.pop()); }
    const [f, n] = sac.pop(); prendre(); dit('charge', n); try { const b = await (await fetch('sons/lofi-' + f + '.' + ext)).blob(); if (T !== tour) return; lacher(); url = URL.createObjectURL(new Blob([b], { type: ext === 'ogg' ? 'audio/ogg' : 'audio/mp4' })); poste.src = url; await poste.play(); if (T === tour) dit('joue'); } catch (x) { if (T === tour && x.name !== 'AbortError') dit('panne'); }
  }
  function direct(essai = 0) { const T = ++tour; lacher(); prendre(essai > 0); dit('charge', RADIOS[quoi].nom); garde = setTimeout(() => { if (T === tour && etat !== 'joue') rate(T, essai); }, 14000); poste.onerror = () => { if (T === tour && poste.getAttribute('src')) rate(T, essai); }; poste.src = mobile && essai === 0 ? '/api/radio/' + quoi : RADIOS[quoi].url; poste.play().catch(() => {}); }
  async function rate(T, essai) { if (T !== tour) return; lacher(); if (essai < 1) { await attente(1500); if (T === tour) direct(essai + 1); } else { tour++; dit('panne'); } }
  function brancher(p) { p.onplaying = () => { if (p === poste && quoi && quoi !== 'morceaux') { clearTimeout(garde); dit('joue'); } }; p.onended = () => { if (p !== poste) return; if (quoi === 'morceaux') morceau(); else if (quoi) direct(); }; } ordinaire.preload = 'auto'; brancher(ordinaire);
  function radio(q, vol) { volR = doux(vol); if (q === quoi) { if (q) glisser(volR); return; } quoi = q; if (!q) { tour++; const T = tour; clearTimeout(garde); dit('coupe'); return glisser(0, () => { if (T === tour && !quoi) { if (url) poste.pause(); else lacher(); } }); } volume(0); glisser(volR); if (q !== 'morceaux') direct(); else if (url && poste.src === url && !poste.ended) { tour++; if (mobile) contexte(); poste.play().then(() => dit('joue')).catch(() => morceau()); } else morceau(); }
  /* telephone : le son part au premier toucher, et continue si possible quand l'ecran s'eteint */
  const session = (t) => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (x) {} };
  function reveiller() { if (!mobile) return; const actif = voix.size || (quoi && poste === branche); if (actif && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); if (actif && sortieTel && sortieTel.paused) sortieTel.play().catch(() => {}); if (quoi && poste.paused && poste.getAttribute('src') && etat !== 'panne') poste.play().then(() => { if (quoi === 'morceaux') dit('joue'); }).catch(() => {}); }
  return { telephone: () => { ext = 'm4a'; mobile = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); if (mobile) document.body.classList.add('ios'); }, reveiller, session, BRUITS, RADIOS, MORCEAUX, fond, melange, radio, ronronner: () => ronronner(9), suivant: () => { if (quoi === 'morceaux') morceau(); }, reessayer: () => { if (quoi === 'morceaux') morceau(); else if (quoi) direct(); }, suivre: (f) => { suivi = f; }, get radioEtat() { return { quoi, etat, titre }; },
    etat: () => ({ ctx: ctx && ctx.state, voix: Object.fromEntries([...voix].map(([c, v]) => [c, v.gain ? +v.gain.gain.value.toFixed(4) : null])), cibles: Object.fromEntries([...voix].map(([c, v]) => [c, +v.niveau.toFixed(4)])), tampons: [...lu.keys()], radio: { quoi, etat, titre, vol: +force.toFixed(3), pause: poste.paused, simple: poste === ordinaire, t: +poste.currentTime.toFixed(2), d: poste.duration }, fond: F }), _ctx: () => ctx, _table: () => table, get _poste() { return poste; }, get sansVolume() { return mobile && poste === ordinaire && !!quoi; } };
})();
