/* Peter Consulting — noyau : catalogue, calculs, journal (aucune dépendance) */
(function (global) {
  'use strict';

  var ENTREPRISE = 'Peter Consulting';
  var DEVISE = 'FCFA';
  var VERSION = 1;

  var CATS = [
    { id: 'scolarite',   nom: 'Inscriptions & scolarité' },
    { id: 'impression',  nom: 'Impression & reprographie' },
    { id: 'numerique',   nom: 'Saisie & transferts' },
    { id: 'conception',  nom: 'Conception & événementiel' },
    { id: 'photos',      nom: 'Photos' },
    { id: 'supports',    nom: 'Encadrement & supports' },
    { id: 'perso',       nom: 'Personnalisation' },
    { id: 'fournitures', nom: 'Fournitures bureautiques' }
  ];

  /* Articles et services vendus — repris du formulaire journalier du chiffre d'affaires */
  var CATALOGUE_VENTES = [
    { id: 'frais_inscription', nom: "Frais d'inscription", cat: 'scolarite' },
    { id: 'frais_mensuel', nom: 'Frais mensuels', cat: 'scolarite' },
    { id: 'photocopie', nom: 'Photocopie (NB et couleur)', cat: 'impression' },
    { id: 'impression', nom: 'Impression (NB et couleur)', cat: 'impression' },
    { id: 'impression_autocollant', nom: 'Impression papier autocollant', cat: 'impression' },
    { id: 'scannage_simple', nom: 'Scannage simple', cat: 'impression' },
    { id: 'scannage_modification', nom: 'Scannage avec modification', cat: 'impression' },
    { id: 'plastification', nom: 'Plastification', cat: 'impression' },
    { id: 'saisie', nom: 'Saisie', cat: 'numerique' },
    { id: 'transfert_chanson', nom: 'Transfert chanson', cat: 'numerique' },
    { id: 'transfert_video', nom: 'Transfert vidéo', cat: 'numerique' },
    { id: 'conception_anniversaire', nom: 'Conception (étiquettes, cartes, logo, affiches)', cat: 'conception' },
    { id: 'production_carte_anniversaire', nom: "Production carte d'anniversaire", cat: 'conception' },
    { id: 'conception_mariage', nom: 'Conception carte mariage', cat: 'conception' },
    { id: 'production_carte_mariage', nom: 'Production carte de mariage', cat: 'conception' },
    { id: 'etiquettes', nom: 'Étiquettes', cat: 'conception' },
    { id: 'photos_identite', nom: 'Photos identité', cat: 'photos' },
    { id: 'impression_photo', nom: 'Impression photo', cat: 'photos' },
    { id: 'encadrement_a3', nom: 'Encadrement A3', cat: 'supports' },
    { id: 'encadrement_a4', nom: 'Encadrement A4', cat: 'supports' },
    { id: 'portrait_a3', nom: 'Portrait A3', cat: 'supports' },
    { id: 'portrait_a4', nom: 'Portrait A4', cat: 'supports' },
    { id: 'sac_a4_vente', nom: 'Sac A4', cat: 'supports' },
    { id: 'sac_a3_vente', nom: 'Sac A3', cat: 'supports' },
    { id: 'porte_cles_vente', nom: 'Porte-clés', cat: 'supports' },
    { id: 'flocage', nom: 'Flocage', cat: 'perso' },
    { id: 'personnalisation_tshirt', nom: 'Personnalisation t-shirts', cat: 'perso' },
    { id: 'personnalisation_chemise', nom: 'Personnalisation chemise', cat: 'perso' },
    { id: 'personnalisation_pagne', nom: 'Personnalisation pagne', cat: 'perso' },
    { id: 'personnalisation_gourde', nom: 'Personnalisation gourde', cat: 'perso' },
    { id: 'personnalisation_tasse', nom: 'Personnalisation tasse', cat: 'perso' },
    { id: 'papier_ministere', nom: 'Papier ministère', cat: 'fournitures' },
    { id: 'chemise_cartonnee_vente', nom: 'Chemise cartonnée', cat: 'fournitures' },
    { id: 'enveloppe_kaki', nom: 'Enveloppe kaki', cat: 'fournitures' },
    { id: 'stylo_vente', nom: 'Stylo', cat: 'fournitures' },
    { id: 'sous_chemise', nom: 'Sous-chemise', cat: 'fournitures' },
    { id: 'badge_vente', nom: 'Badge', cat: 'fournitures' }
  ];

  /* Articles suivis en stock — repris du formulaire de gestion des stocks */
  var CATALOGUE_STOCK = [
    { id: 'bois_a4', nom: 'Bois A4' },
    { id: 'bois_a3', nom: 'Bois A3' },
    { id: 'cadre_a4', nom: 'Cadre A4' },
    { id: 'cadre_a3', nom: 'Cadre A3' },
    { id: 'tshirt', nom: 'T-shirt' },
    { id: 'gourde', nom: 'Gourde' },
    { id: 'tasse', nom: 'Tasse' },
    { id: 'porte_cles_stock', nom: 'Porte-clés' },
    { id: 'badge_stock', nom: 'Badge' },
    { id: 'fil_badge', nom: 'Fil Badge' },
    { id: 'papier_plastique', nom: 'Papier Plastique' },
    { id: 'papier_photo_a4', nom: 'Papier photo A4' },
    { id: 'papier_photo_a3', nom: 'Papier Photo A3' },
    { id: 'papier_photo_10x15', nom: 'Papier Photo 10x15' },
    { id: 'papier_ministre_stock', nom: 'Papier Ministre' },
    { id: 'papier_autocollant_stock', nom: 'Papier autocollant' },
    { id: 'enveloppe_kaki_a4', nom: 'Enveloppe Kaki A4' },
    { id: 'enveloppe_blanche', nom: 'Enveloppe Blanche' },
    { id: 'paquet_rame', nom: 'Paquet Rame' },
    { id: 'chemise_plastique', nom: 'Chemise plastique' },
    { id: 'chemise_cartonnee_stock', nom: 'Chemise cartonnée' },
    { id: 'sous_chemises', nom: 'Sous chemises' },
    { id: 'papier_brustol', nom: 'Papier Brustol' },
    { id: 'stylo_stock', nom: 'Stylo' },
    { id: 'batterie', nom: 'Batterie' },
    { id: 'chargeur_type_c', nom: 'Chargeur Type C' },
    { id: 'chargeur_android', nom: 'Chargeur Android' },
    { id: 'ecouteur', nom: 'Écouteur' },
    { id: 'cle_usb', nom: 'Clé USB' },
    { id: 'sac_a4_stock', nom: 'Sac A4' },
    { id: 'sac_a3_stock', nom: 'Sac A3' }
  ];

  var CATS_DEPENSES = ['Loyer', 'Électricité / Eau', 'Internet & téléphone', 'Salaires', 'Transport', 'Entretien & réparations', 'Fournitures & consommables', 'Impôts & taxes', 'Divers'];
  var MOTIFS_SORTIE = ['Vente comptoir', 'Casse ou perte', 'Usage interne', 'Retour fournisseur', 'Correction inventaire', 'Autre'];
  var MOTIFS_ENTREE = ['Stock initial', 'Retour client', 'Correction inventaire', 'Autre'];

  var MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  function pad(n) { return String(n).padStart(2, '0'); }
  function todayISO(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function monthKey(d) { if (typeof d === 'string') return d.slice(0, 7); d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function dateFromISO(iso) { var p = String(iso || '').split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1, 12, 0, 0); }
  function formatDateLong(iso) { var d = dateFromISO(iso); return JOURS_LONGS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS_LONGS[d.getMonth()] + ' ' + d.getFullYear(); }
  function formatDateShort(iso) { if (!iso) return ''; var d = dateFromISO(iso); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function monthLabel(key) { if (!key) return ''; var p = key.split('-'); return MOIS_LONGS[Number(p[1]) - 1] + ' ' + p[0]; }
  function addDaysISO(iso, n) { var d = dateFromISO(iso); d.setDate(d.getDate() + n); return todayISO(d); }
  function lastDays(n, endISO) { var out = []; var end = endISO || todayISO(); for (var i = n - 1; i >= 0; i--) out.push(addDaysISO(end, -i)); return out; }
  function formatNumber(n) { var v = Number(n || 0); try { return v.toLocaleString('fr-FR', { maximumFractionDigits: 0 }); } catch (e) { return String(Math.round(v)); } }
  function fcfa(n) { if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '—'; return formatNumber(n) + ' ' + DEVISE; }
  function normalizeCode(s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ''); }
  function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function initialState() {
    var stamp = new Date().toISOString();
    return {
      meta: { version: VERSION, entreprise: ENTREPRISE, createdAt: stamp, updatedAt: stamp },
      catalogue: clone(CATALOGUE_VENTES),
      stockArticles: CATALOGUE_STOCK.map(function (a) { return { id: a.id, nom: a.nom, seuil: 5 }; }),
      ventes: [], achats: [], depenses: [], mouvements: [], journal: [],
      reglages: { seuilDefaut: 5 }
    };
  }

  function migrate(state) {
    if (!state || typeof state !== 'object') state = initialState();
    if (!state.meta) state.meta = { version: VERSION, entreprise: ENTREPRISE, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    ['ventes', 'achats', 'depenses', 'mouvements', 'journal'].forEach(function (k) { if (!Array.isArray(state[k])) state[k] = []; });
    if (!Array.isArray(state.catalogue) || !state.catalogue.length) state.catalogue = clone(CATALOGUE_VENTES);
    if (!Array.isArray(state.stockArticles) || !state.stockArticles.length) state.stockArticles = CATALOGUE_STOCK.map(function (a) { return { id: a.id, nom: a.nom, seuil: 5 }; });
    if (!state.reglages) state.reglages = { seuilDefaut: 5 };
    /* Compléter le catalogue si de nouveaux articles par défaut ont été ajoutés depuis une version antérieure */
    CATALOGUE_VENTES.forEach(function (c) { if (!state.catalogue.some(function (x) { return x.id === c.id; })) state.catalogue.push(clone(c)); });
    CATALOGUE_STOCK.forEach(function (a) { if (!state.stockArticles.some(function (x) { return x.id === a.id; })) state.stockArticles.push({ id: a.id, nom: a.nom, seuil: 5 }); });
    state.stockArticles.forEach(function (a) { if (a.seuil === undefined || a.seuil === null) a.seuil = 5; });
    state.meta.version = VERSION;
    return state;
  }

  function catNom(id) { var c = CATS.find(function (x) { return x.id === id; }); return c ? c.nom : 'Autres'; }
  function catLabel(state, id) { var c = state.catalogue.find(function (x) { return x.id === id; }); return c ? c.nom : (id || ''); }
  function stockNom(state, id) { var c = state.stockArticles.find(function (x) { return x.id === id; }); return c ? c.nom : (id || ''); }

  function venteTotal(v) { return (v.lignes || []).reduce(function (s, l) { return s + num(l.montant); }, 0); }
  function achatTotal(a) { if (a.type === 'investissement') return num(a.montant); return (a.lignes || []).reduce(function (s, l) { return s + num(l.qte) * num(l.pu); }, 0); }

  function ventesDuJour(state, iso) { return state.ventes.filter(function (v) { return v.date === iso; }); }
  function ventesDuMois(state, mk) { return state.ventes.filter(function (v) { return String(v.date || '').slice(0, 7) === mk; }); }
  function achatsDuMois(state, mk) { return state.achats.filter(function (a) { return String(a.date || '').slice(0, 7) === mk; }); }
  function depensesDuMois(state, mk) { return state.depenses.filter(function (d) { return String(d.date || '').slice(0, 7) === mk; }); }
  function sum(list, fn) { return list.reduce(function (s, x) { return s + num(fn ? fn(x) : x); }, 0); }
  function totalVentes(list) { return sum(list, venteTotal); }
  function totalDepenses(list) { return sum(list, function (d) { return d.montant; }); }
  function totalAchats(list) { return sum(list, achatTotal); }
  function totalInvestissements(list) { return sum(list.filter(function (a) { return a.type === 'investissement'; }), achatTotal); }
  function totalAchatsMarchandises(list) { return sum(list.filter(function (a) { return a.type !== 'investissement'; }), achatTotal); }

  /* Stock : solde par article à partir des mouvements, valorisé au dernier prix d'achat connu */
  function stockInfo(state) {
    var map = {};
    state.stockArticles.forEach(function (a) { map[a.id] = { id: a.id, nom: a.nom, seuil: num(a.seuil), entrees: 0, sorties: 0, solde: 0, dernierPrix: 0 }; });
    state.mouvements.slice().sort(function (x, y) { return String(x.date + x.createdAt).localeCompare(String(y.date + y.createdAt)); }).forEach(function (m) {
      var it = map[m.articleId]; if (!it) return;
      if (m.sens === 'entree') { it.entrees += num(m.qte); it.solde += num(m.qte); if (num(m.pu) > 0) it.dernierPrix = num(m.pu); }
      else { it.sorties += num(m.qte); it.solde -= num(m.qte); }
    });
    return state.stockArticles.map(function (a) { return map[a.id]; }).map(function (it) {
      it.alerte = it.solde <= it.seuil; it.valeur = it.solde > 0 ? it.solde * it.dernierPrix : 0; return it;
    });
  }
  function stockValeur(state) { return sum(stockInfo(state), function (x) { return x.valeur; }); }
  function stockAlertes(state) { return stockInfo(state).filter(function (x) { return x.alerte; }); }

  function dashboard(state, mk) {
    mk = mk || monthKey();
    var vj = ventesDuJour(state, todayISO());
    var vm = ventesDuMois(state, mk);
    var am = achatsDuMois(state, mk);
    var dm = depensesDuMois(state, mk);
    var recettes = totalVentes(vm), achats = totalAchats(am), depenses = totalDepenses(dm);
    return {
      mois: mk, recettesJour: totalVentes(vj), nbVentesJour: vj.length,
      recettesMois: recettes, achatsMois: achats, investissementsMois: totalInvestissements(am), depensesMois: depenses,
      sortiesMois: achats + depenses, soldeMois: recettes - achats - depenses,
      ventesMois: vm.length, depensesMoisNb: dm.length, achatsMoisNb: am.length
    };
  }

  function series(state, days) {
    var out = [];
    days.forEach(function (iso) {
      var v = state.ventes.filter(function (x) { return x.date === iso; });
      var a = state.achats.filter(function (x) { return x.date === iso; });
      var d = state.depenses.filter(function (x) { return x.date === iso; });
      out.push({ date: iso, recettes: totalVentes(v), sorties: totalAchats(a) + totalDepenses(d) });
    });
    return out;
  }

  function recettesParCategorie(state, mk) {
    var map = {};
    ventesDuMois(state, mk).forEach(function (v) { (v.lignes || []).forEach(function (l) { map[l.cat || 'autre'] = (map[l.cat || 'autre'] || 0) + num(l.montant); }); });
    return Object.keys(map).map(function (k) { return { cat: k, nom: catNom(k), montant: map[k] }; }).sort(function (a, b) { return b.montant - a.montant; });
  }
  function topArticles(state, mk, n) {
    var map = {};
    ventesDuMois(state, mk).forEach(function (v) { (v.lignes || []).forEach(function (l) { var k = l.nom || catLabel(state, l.itemId); map[k] = (map[k] || 0) + num(l.montant); }); });
    return Object.keys(map).map(function (k) { return { nom: k, montant: map[k] }; }).sort(function (a, b) { return b.montant - a.montant; }).slice(0, n || 5);
  }
  function depensesParCategorie(state, mk) {
    var map = {};
    depensesDuMois(state, mk).forEach(function (d) { map[d.categorie || 'Divers'] = (map[d.categorie || 'Divers'] || 0) + num(d.montant); });
    return Object.keys(map).map(function (k) { return { nom: k, montant: map[k] }; }).sort(function (a, b) { return b.montant - a.montant; });
  }

  /* Journal des modifications : trace horodatée de chaque action du gérant */
  function logChange(state, module, action, titre, details) {
    var e = { id: uid('j'), at: new Date().toISOString(), par: 'Gérant', action: action, module: module, titre: titre, detail: (Array.isArray(details) ? details : (details ? [String(details)] : [])).filter(Boolean), lu: false };
    state.journal.unshift(e);
    if (state.journal.length > 600) state.journal.length = 600;
    return e;
  }
  function unreadCount(state) { return state.journal.filter(function (x) { return !x.lu; }).length; }
  function markAllRead(state) { state.journal.forEach(function (x) { x.lu = true; }); }

  global.PC = {
    ENTREPRISE: ENTREPRISE, DEVISE: DEVISE, VERSION: VERSION, CATS: CATS, CATALOGUE_VENTES: CATALOGUE_VENTES, CATALOGUE_STOCK: CATALOGUE_STOCK,
    CATS_DEPENSES: CATS_DEPENSES, MOTIFS_SORTIE: MOTIFS_SORTIE, MOTIFS_ENTREE: MOTIFS_ENTREE,
    pad: pad, todayISO: todayISO, monthKey: monthKey, dateFromISO: dateFromISO, formatDateLong: formatDateLong, formatDateShort: formatDateShort,
    monthLabel: monthLabel, addDaysISO: addDaysISO, lastDays: lastDays, formatNumber: formatNumber, fcfa: fcfa, normalizeCode: normalizeCode, uid: uid, num: num, clone: clone,
    initialState: initialState, migrate: migrate, catNom: catNom, catLabel: catLabel, stockNom: stockNom,
    venteTotal: venteTotal, achatTotal: achatTotal, ventesDuJour: ventesDuJour, ventesDuMois: ventesDuMois, achatsDuMois: achatsDuMois, depensesDuMois: depensesDuMois,
    totalVentes: totalVentes, totalDepenses: totalDepenses, totalAchats: totalAchats, totalInvestissements: totalInvestissements, totalAchatsMarchandises: totalAchatsMarchandises,
    stockInfo: stockInfo, stockValeur: stockValeur, stockAlertes: stockAlertes, dashboard: dashboard, series: series,
    recettesParCategorie: recettesParCategorie, topArticles: topArticles, depensesParCategorie: depensesParCategorie,
    logChange: logChange, unreadCount: unreadCount, markAllRead: markAllRead
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.PC;
})(typeof window !== 'undefined' ? window : globalThis);
