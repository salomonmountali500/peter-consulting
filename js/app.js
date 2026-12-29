/* Peter Consulting — application gestionnaire et propriétaire */
(function () {
  'use strict';
  var C = window.PC, V = window.PCVault;
  var IS_OWNER = /\/proprietaire\//.test(location.pathname);
  var ROLE = IS_OWNER ? 'proprietaire' : 'gestionnaire';
  var SESSION_KEY = 'pc_session_v1';
  var AGENT_KEY = 'pc_agent_v1';

  var vault = null, state = null, dataKey = null;
  var tab = 'bord', listMonth = C.monthKey(), modal = null, draft = null, analysePeriode = 'tous', analyseLimit = 12;
  var saving = 'idle', toastTimer = null, journalLimit = 40, deferredPrompt = null;
  var saveChain = Promise.resolve(), pollTimer = null;

  /* ---------- utilitaires ---------- */
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function nowISO() { return new Date().toISOString(); }
  function stamp(iso) {
    if (!iso) return ''; var d = new Date(iso); if (isNaN(d.getTime())) return '';
    return C.formatDateShort(C.todayISO(d)) + ' à ' + C.pad(d.getHours()) + ':' + C.pad(d.getMinutes());
  }
  function fcfa(n) { return C.fcfa(n); }
  function monthOptions(selected) {
    var keys = {}; keys[C.monthKey()] = 1; keys[selected] = 1;
    state.ventes.concat(state.achats, state.depenses).forEach(function (x) { if (x.date) keys[String(x.date).slice(0, 7)] = 1; });
    var arr = Object.keys(keys).sort().reverse();
    return arr.map(function (k) { return '<option value="' + k + '"' + (k === selected ? ' selected' : '') + '>' + esc(C.monthLabel(k)) + '</option>'; }).join('');
  }
  function monthPicker() {
    return '<div class="field" style="max-width:230px"><label for="fMonth">Mois affiché</label><select id="fMonth" data-b="month">' + monthOptions(listMonth) + '</select></div>';
  }

  /* ---------- icônes ---------- */
  var ICONS = {
    home: '<path d="M3 10.8 12 3.2l9 7.6"/><path d="M5.2 9.4V20.5h13.6V9.4"/><path d="M9.6 20.5v-6.2h4.8v6.2"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.3l2.4 11.2h10.6l2.2-8H6.1"/>',
    bag: '<path d="M4.5 8h15l1 12.5h-17z"/><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16.5 14.5h1.5"/>',
    box: '<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4"/><path d="M12 11.5v9"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8"/>',
    bell: '<path d="M18 8.5a6 6 0 1 0-12 0c0 6.5-2.8 8-2.8 8h17.6s-2.8-1.5-2.8-8"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4.2L19 9.2 14.8 5 4 15.8z"/><path d="M13.2 6.6 17.4 10.8"/>',
    trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/>',
    check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
    warn: '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="8" r=".6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    chart: '<path d="M4 20.5h16"/><path d="M7.5 20.5v-6.5"/><path d="M12 20.5V4.5"/><path d="M16.5 20.5v-10"/>',
    download: '<path d="M12 4v11"/><path d="M7.5 11l4.5 4.5 4.5-4.5"/><path d="M4.5 20h15"/>'
  };
  function ico(n, s) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"' + (s ? ' width="' + s + '" height="' + s + '"' : '') + ' aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }

  /* ---------- toast et pastille d'enregistrement ---------- */
  function toast(msg, isError) {
    var el = $('toast'); if (!el) return;
    el.textContent = msg; el.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { var e = $('toast'); if (e) e.className = 'toast'; }, 2800);
  }
  function pillHtml() {
    if (saving === 'saving') return '<span class="save-pill saving"><span class="dot"></span>Enregistrement…</span>';
    if (saving === 'error') return '<span class="save-pill error" data-act="retry"><span class="dot"></span>Réessayer</span>';
    return '<span class="save-pill"><span class="dot"></span>À jour</span>';
  }
  function updatePill() { var el = document.querySelector('.save-pill'); if (el) el.outerHTML = pillHtml(); }

  /* ---------- enregistrement chiffré ---------- */
  function save() {
    saving = 'saving'; updatePill();
    saveChain = saveChain.then(function () {
      return V.resealVault(vault, state, dataKey).then(function (nv) {
        return V.saveVault(nv).then(function () { vault = nv; saving = 'saved'; updatePill(); });
      });
    }).catch(function () {
      saving = 'error'; updatePill();
      toast('Enregistrement impossible. Vérifiez la connexion puis touchez « Réessayer ».', true);
    });
    return saveChain;
  }
  function syncNow() {
    return V.fetchVault().then(function (v) {
      if (v && v.rev && vault && v.rev > vault.rev) { return V.unlockWithDataKey(v, dataKey).then(function (u) { vault = v; state = C.migrate(u.state); return true; }); }
      return false;
    }).catch(function () { return false; });
  }

  /* ---------- connexion ---------- */
  function renderLogin(message) {
    var install;
    if (deferredPrompt) install = '<div class="install-box"><div class="small bold" style="color:var(--navy)">Installer sur ce téléphone</div><p class="tiny muted" style="margin:3px 0 8px">L\'application s\'ajoute à l\'écran d\'accueil et s\'ouvre comme une vraie application.</p><button class="btn btn-soft btn-block btn-sm" data-act="install">' + ico('download') + ' Installer</button></div>';
    else install = '<div class="install-box"><div class="small bold" style="color:var(--navy)">Installer sur ce téléphone</div><p class="tiny muted" style="margin:3px 0 0">Dans Chrome : menu ⋮ puis « Ajouter à l\'écran d\'accueil ». L\'application s\'ouvre ensuite en plein écran.</p></div>';
    $('app').innerHTML = '<div class="auth-screen"><div class="auth-wrap">' +
      '<div class="auth-brand"><img src="../assets/logo.png" alt="Peter Consulting"><div class="kicker">Imprimerie &amp; Conseil</div><h1>Peter Consulting</h1><p>' + (IS_OWNER ? 'Tableau de bord du propriétaire' : 'Espace gestionnaire') + '</p></div>' +
      '<div class="auth-card"><h2>' + (IS_OWNER ? 'Accès propriétaire' : 'Accès gestionnaire') + '</h2><p class="sub">' + (IS_OWNER ? 'Saisissez votre code personnel pour consulter en temps réel la situation du cyber et être averti des modifications du gérant.' : 'Saisissez votre code personnel pour enregistrer les ventes, les achats, les dépenses et le stock.') + '</p>' +
      '<form id="loginForm" autocomplete="off"><div class="field"><label for="code">Code personnel</label><input class="code-input" type="password" id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="PETER-…" required></div>' +
      '<div id="loginMsg">' + (message ? '<div class="alert error">' + esc(message) + '</div>' : '') + '</div>' +
      '<button class="btn btn-primary btn-block" id="loginBtn" type="submit">' + (IS_OWNER ? 'Consulter le tableau de bord' : 'Ouvrir l\'espace de gestion') + '</button></form>' +
      install + '</div><div class="auth-foot">Créé par docteur Salomon – 06 872 42 25</div></div></div>';
    $('loginForm').addEventListener('submit', onLogin);
  }
  function onLogin(ev) {
    ev.preventDefault();
    var input = $('code'), btn = $('loginBtn'), msg = $('loginMsg');
    var code = C.normalizeCode(input.value);
    if (!code) return;
    btn.disabled = true; btn.textContent = 'Vérification…'; msg.innerHTML = '';
    V.fetchVault().then(function (v) {
      if (!v || v.v !== 1 || v.app !== 'peter-consulting') throw new Error('non_initialise');
      return V.unlockVault(v, code, ROLE).then(function (u) { onLogged(v, u); });
    }).catch(function (e) {
      var m = e && e.message;
      if (m === 'Code incorrect.') m = 'Code incorrect. Vérifiez votre code personnel et réessayez.';
      else if (m === 'non_initialise') m = 'L\'application n\'est pas encore initialisée. Contactez le docteur Salomon au 06 872 42 25.';
      else if (m === 'reseau') m = 'Connexion Internet indisponible. Vérifiez votre réseau puis réessayez.';
      else m = 'Connexion impossible pour le moment. Réessayez dans un instant.';
      msg.innerHTML = '<div class="alert error">' + esc(m) + '</div>';
      btn.disabled = false; btn.textContent = IS_OWNER ? 'Consulter le tableau de bord' : 'Ouvrir l\'espace de gestion';
    });
  }
  function onLogged(v, u) {
    vault = v; state = C.migrate(u.state); dataKey = u.dataKeyB64;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ role: ROLE, dataKey: dataKey })); } catch (e) {}
    tab = 'bord'; listMonth = C.monthKey(); analysePeriode = 'tous'; analyseLimit = 12; modal = null; draft = null; saving = 'saved';
    render(); startPolling();
  }
  function logout() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    vault = null; state = null; dataKey = null; modal = null; draft = null; saving = 'idle';
    renderLogin();
  }
  var pollingStarted = false;
  function startPolling() {
    if (pollingStarted) return; pollingStarted = true;
    pollTimer = setInterval(function () {
      if (document.hidden || !vault || modal || saving === 'saving') return;
      syncNow().then(function (changed) { if (changed) render(); });
    }, 30000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && vault && !modal && saving !== 'saving') syncNow().then(function (c) { if (c) render(); }); });
  }

  /* ---------- structure générale ---------- */
  var TABS_MANAGER = [ { id: 'bord', nom: 'Bord', ico: 'home' }, { id: 'ventes', nom: 'Ventes', ico: 'cart' }, { id: 'achats', nom: 'Achats', ico: 'bag' }, { id: 'depenses', nom: 'Dépenses', ico: 'wallet' }, { id: 'stock', nom: 'Stock', ico: 'box' }, { id: 'reglages', nom: 'Réglages', ico: 'gear' } ];
  var TABS_OWNER = [ { id: 'bord', nom: 'Bord', ico: 'home' }, { id: 'ventes', nom: 'Ventes', ico: 'cart' }, { id: 'achats', nom: 'Achats', ico: 'bag' }, { id: 'depenses', nom: 'Dépenses', ico: 'wallet' }, { id: 'stock', nom: 'Stock', ico: 'box' }, { id: 'analyse', nom: 'Analyse', ico: 'chart' }, { id: 'journal', nom: 'Journal', ico: 'bell' } ];

  function headerHtml() {
    var unread = IS_OWNER ? C.unreadCount(state) : 0;
    var right = IS_OWNER
      ? '<button class="icon-btn" data-act="go-journal" style="position:relative" title="Journal des modifications">' + ico('bell') + (unread ? '<span style="position:absolute;top:-4px;right:-4px;background:#B9362A;color:#fff;font-size:.62rem;font-weight:800;min-width:17px;height:17px;border-radius:999px;display:flex;align-items:center;justify-content:center;padding:0 4px">' + unread + '</span>' : '') + '</button>'
      : '';
    return '<header class="app-header"><div class="app-header-inner"><img src="../assets/logo.png" alt="Peter Consulting"><div class="app-title"><strong>Peter Consulting</strong><span>' + (IS_OWNER ? 'Propriétaire' : 'Gestionnaire') + '</span></div><div class="header-spacer"></div>' + right + pillHtml() + '<button class="icon-btn" data-act="logout" title="Verrouiller l\'accès">' + ico('lock') + '</button></div></header>';
  }

  function navHtml() {
    var tabs = IS_OWNER ? TABS_OWNER : TABS_MANAGER;
    var unread = IS_OWNER ? C.unreadCount(state) : 0;
    return '<nav class="bottom-nav' + (tabs.length > 6 ? ' dense' : '') + '">' + tabs.map(function (t) {
      var dot = (t.id === 'journal' && unread) ? '<span style="position:absolute;top:1px;right:calc(50% - 21px);background:#B9362A;color:#fff;font-size:.6rem;font-weight:800;min-width:16px;height:16px;border-radius:999px;display:flex;align-items:center;justify-content:center;padding:0 3px">' + (unread > 9 ? '9+' : unread) + '</span>' : '';
      return '<button class="nav-btn' + (tab === t.id ? ' active' : '') + '" data-act="nav" data-tab="' + t.id + '" style="position:relative"><span class="nav-ico">' + ico(t.ico) + '</span>' + esc(t.nom) + dot + '</button>';
    }).join('') + '</nav>';
  }

  function render() {
    if (!state) return;
    $('app').innerHTML = headerHtml() + '<main class="app-main">' + viewHtml() + '</main>' + navHtml() + '<div id="modalRoot">' + (modal ? modalHtml() : '') + '</div>' + '<div class="toast" id="toast"></div>';
    afterRender();
  }
  function afterRender() {
    if (modal && modal.focus) { var f = $(modal.focus); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { try { f.focus(); } catch (e2) {} } } }
  }

  function viewHtml() {
    var h = '';
    if (IS_OWNER && tab !== 'journal') {
      var unread = C.unreadCount(state);
      if (unread) h += '<div class="alert warn" style="display:flex;align-items:center;gap:10px;justify-content:space-between"><div style="min-width:0"><b>Le gérant a enregistré ' + unread + ' changement' + (unread > 1 ? 's' : '') + '</b> depuis votre dernière consultation.</div><button class="btn btn-sm btn-soft" data-act="go-journal" style="flex:none">Voir le journal</button></div>';
    }
    switch (tab) {
      case 'bord': return h + (IS_OWNER ? ownerDashHtml() : managerDashHtml());
      case 'ventes': return h + ventesHtml();
      case 'achats': return h + achatsHtml();
      case 'depenses': return h + depensesHtml();
      case 'stock': return h + stockHtml();
      case 'analyse': return h + analyseHtml();
      case 'journal': return journalHtml();
      case 'reglages': return reglagesHtml();
      default: return h;
    }
  }

  /* ---------- graphique en barres ---------- */
  function niceMax(v) { if (v <= 0) return 1000; var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)); var n = v / p; var m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10; return m * p; }
  function chartHtml(serie) {
    var max = niceMax(Math.max.apply(null, serie.map(function (d) { return Math.max(d.recettes, d.sorties); })));
    var cols = serie.map(function (d) {
      var hr = Math.round(d.recettes / max * 100), hs = Math.round(d.sorties / max * 100);
      var dd = String(d.date).slice(8, 10);
      return '<div style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px" title="' + esc(C.formatDateShort(d.date)) + ' — Recettes ' + esc(fcfa(d.recettes)) + ' · Sorties ' + esc(fcfa(d.sorties)) + '">' +
        '<div style="height:118px;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:2px">' +
        '<div style="width:42%;max-width:11px;height:' + Math.max(d.recettes > 0 ? 4 : 1, hr) + '%;background:linear-gradient(180deg,#1D7FD0,#0B5FA5);border-radius:4px 4px 2px 2px;opacity:' + (d.recettes > 0 ? 1 : .25) + '"></div>' +
        '<div style="width:42%;max-width:11px;height:' + Math.max(d.sorties > 0 ? 4 : 1, hs) + '%;background:linear-gradient(180deg,#E4766A,#B9362A);border-radius:4px 4px 2px 2px;opacity:' + (d.sorties > 0 ? 1 : .25) + '"></div>' +
        '</div><div class="tiny muted" style="font-size:.62rem;line-height:1">' + dd + '</div></div>';
    }).join('');
    return '<div class="chart"><div style="display:flex;gap:2px;align-items:flex-end">' + cols + '</div><div class="legend"><span><i style="background:#0B5FA5"></i>Recettes</span><span><i style="background:#B9362A"></i>Sorties (dépenses + achats)</span><span class="muted">Montants en FCFA · 14 derniers jours</span></div></div>';
  }

  /* ---------- tableau de bord gestionnaire ---------- */
  function managerDashHtml() {
    var d = C.dashboard(state);
    var alerts = C.stockAlertes(state);
    var h = '<div class="hero-card"><div class="eyebrow">Espace gestionnaire</div><h1>Peter Consulting</h1><p>' + esc(C.formatDateLong(C.todayISO())) + '</p>' +
      '<div class="hero-stats"><div class="hero-stat"><div class="lbl">Recettes du jour</div><div class="val">' + esc(fcfa(d.recettesJour)) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Recettes du mois</div><div class="val">' + esc(fcfa(d.recettesMois)) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Sorties du mois</div><div class="val">' + esc(fcfa(d.sortiesMois)) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Solde du mois</div><div class="val">' + esc(fcfa(d.soldeMois)) + '</div></div></div></div>';
    h += '<div class="quick-grid mb16">' +
      '<button class="quick-btn" data-act="new-vente"><span class="qi">' + ico('cart') + '</span>Nouvelle vente</button>' +
      '<button class="quick-btn" data-act="new-achat"><span class="qi">' + ico('bag') + '</span>Nouvel achat</button>' +
      '<button class="quick-btn" data-act="new-depense"><span class="qi">' + ico('wallet') + '</span>Nouvelle dépense</button>' +
      '<button class="quick-btn" data-act="new-mouvement"><span class="qi">' + ico('box') + '</span>Mouvement de stock</button></div>';
    h += '<div class="stat-grid"><div class="stat"><div class="lbl">Dépenses du mois</div><div class="val">' + esc(fcfa(d.depensesMois)) + '</div><div class="hint">' + d.depensesMoisNb + ' écriture(s)</div></div>' +
      '<div class="stat"><div class="lbl">Achats &amp; invest.</div><div class="val">' + esc(fcfa(d.achatsMois)) + '</div><div class="hint">' + d.achatsMoisNb + ' opération(s)</div></div>' +
      '<div class="stat blue"><div class="lbl">Valeur du stock</div><div class="val">' + esc(fcfa(C.stockValeur(state))) + '</div><div class="hint">au dernier prix d\'achat</div></div>' +
      '<div class="stat ' + (alerts.length ? 'warn' : 'good') + '"><div class="lbl">Alertes de stock</div><div class="val">' + alerts.length + '</div><div class="hint">article(s) au seuil</div></div></div>';
    h += '<div class="card"><div class="row between mb8"><h2>Recettes et sorties</h2><button class="link" data-act="nav" data-tab="ventes">Voir les ventes</button></div>' + chartHtml(C.series(state, C.lastDays(14))) + '</div>';
    if (alerts.length) h += '<div class="card"><h2 class="mb8">Stock à surveiller</h2>' + alerts.slice(0, 6).map(function (a) { return '<div class="list-line"><div class="mini-ico ' + (a.solde <= 0 ? 'out' : 'in') + '">' + ico('box') + '</div><div class="grow"><div class="small bold">' + esc(a.nom) + '</div><div class="tiny muted">Solde : ' + a.solde + ' · seuil : ' + a.seuil + '</div></div><span class="badge ' + (a.solde <= 0 ? 'bad' : 'warn') + '">' + (a.solde <= 0 ? 'Rupture' : 'Stock bas') + '</span></div>'; }).join('') + '</div>';
    h += '<div class="card"><h2 class="mb8">Dernières opérations</h2>' + dernieresOperationsHtml() + '</div>';
    return h;
  }

  function dernieresOperationsHtml() {
    var ops = [];
    state.ventes.forEach(function (v) { ops.push({ at: v.updatedAt || v.createdAt || '', date: v.date, type: 'Vente', texte: 'Vente — ' + (v.agent || ''), montant: C.venteTotal(v), sens: 'in' }); });
    state.depenses.forEach(function (x) { ops.push({ at: x.updatedAt || x.createdAt || '', date: x.date, type: 'Dépense', texte: x.libelle + ' (' + x.categorie + ')', montant: C.num(x.montant), sens: 'out' }); });
    state.achats.forEach(function (a) { ops.push({ at: a.updatedAt || a.createdAt || '', date: a.date, type: a.type === 'investissement' ? 'Investissement' : 'Achat', texte: a.type === 'investissement' ? (a.designation || 'Investissement') : ((a.lignes || []).length + ' article(s)' + (a.fournisseur ? ' — ' + a.fournisseur : '')), montant: C.achatTotal(a), sens: 'out' }); });
    ops.sort(function (a, b) { return String(b.date + b.at).localeCompare(String(a.date + a.at)); });
    ops = ops.slice(0, 8);
    if (!ops.length) return '<div class="empty"><div class="e-ico">' + ico('info') + '</div><p>Aucune opération enregistrée pour le moment.</p></div>';
    return ops.map(function (o) { return '<div class="list-line"><div class="mini-ico ' + (o.sens === 'in' ? 'in' : 'out') + '">' + ico(o.type === 'Vente' ? 'cart' : o.type === 'Dépense' ? 'wallet' : 'bag') + '</div><div class="grow"><div class="small bold truncate">' + esc(o.texte) + '</div><div class="tiny muted">' + esc(C.formatDateShort(o.date)) + ' · ' + esc(o.type) + '</div></div><span class="' + (o.sens === 'in' ? 'amount-in' : 'amount-out') + '">' + (o.sens === 'in' ? '+' : '−') + ' ' + esc(fcfa(o.montant)) + '</span></div>'; }).join('');
  }

  /* ---------- tableau de bord propriétaire ---------- */
  function ownerDashHtml() {
    var d = C.dashboard(state);
    var alerts = C.stockAlertes(state);
    var recCat = C.recettesParCategorie(state, d.mois);
    var depCat = C.depensesParCategorie(state, d.mois);
    var h = '<div class="hero-card"><div class="eyebrow">Tableau de bord du propriétaire</div><h1>Peter Consulting</h1><p>Situation arrêtée au ' + esc(C.formatDateLong(C.todayISO())) + '</p>' +
      '<div class="hero-stats"><div class="hero-stat"><div class="lbl">Recettes du jour</div><div class="val">' + esc(fcfa(d.recettesJour)) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Recettes du mois</div><div class="val">' + esc(fcfa(d.recettesMois)) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Sorties du mois</div><div class="val">' + esc(fcfa(d.sortiesMois)) + '</div></div>' +
      '<div class="hero-stat"><div class="lbl">Solde du mois</div><div class="val">' + esc(fcfa(d.soldeMois)) + '</div></div></div></div>';
    h += '<div class="stat-grid"><div class="stat"><div class="lbl">Dépenses du mois</div><div class="val">' + esc(fcfa(d.depensesMois)) + '</div><div class="hint">' + d.depensesMoisNb + ' écriture(s)</div></div>' +
      '<div class="stat"><div class="lbl">Achats &amp; invest.</div><div class="val">' + esc(fcfa(d.achatsMois)) + '</div><div class="hint">' + d.achatsMoisNb + ' opération(s)</div></div>' +
      '<div class="stat blue"><div class="lbl">Valeur du stock</div><div class="val">' + esc(fcfa(C.stockValeur(state))) + '</div><div class="hint">au dernier prix d\'achat</div></div>' +
      '<div class="stat ' + (alerts.length ? 'warn' : 'good') + '"><div class="lbl">Alertes de stock</div><div class="val">' + alerts.length + '</div><div class="hint">article(s) au seuil</div></div></div>';
    h += '<div class="card"><h2 class="mb8">Analyse &amp; données</h2><p class="small muted" style="margin:0 0 10px">Chiffre d\'affaires par article vendu, chiffre d\'affaires mois par mois, et téléchargement de la base en fichier CSV pour Excel.</p><div class="btn-row"><button class="btn btn-soft" data-act="nav" data-tab="analyse">' + ico('chart') + ' Voir l\'analyse</button><button class="btn btn-outline" data-act="csv" data-kind="complete">' + ico('download') + ' Base complète (CSV)</button></div></div>';
    h += '<div class="card"><h2 class="mb8">Recettes et sorties — 14 derniers jours</h2>' + chartHtml(C.series(state, C.lastDays(14))) + '</div>';
    if (recCat.length) {
      var tot = recCat.reduce(function (s, x) { return s + x.montant; }, 0) || 1;
      h += '<div class="card"><h2 class="mb8">Recettes du mois par activité</h2>' + recCat.map(function (x) {
        var pct = Math.round(x.montant / tot * 100);
        return '<div style="margin-bottom:10px"><div class="row between small"><span class="bold">' + esc(x.nom) + '</span><span>' + esc(fcfa(x.montant)) + ' · ' + pct + ' %</span></div><div style="height:8px;background:#E8F1F9;border-radius:99px;margin-top:4px;overflow:hidden"><div style="height:100%;width:' + Math.max(pct, 2) + '%;background:linear-gradient(90deg,#0B5FA5,#1D7FD0);border-radius:99px"></div></div></div>';
      }).join('') + '</div>';
    }
    if (depCat.length) {
      var totD = depCat.reduce(function (s, x) { return s + x.montant; }, 0) || 1;
      h += '<div class="card"><h2 class="mb8">Dépenses du mois par poste</h2>' + depCat.map(function (x) {
        var pct = Math.round(x.montant / totD * 100);
        return '<div style="margin-bottom:10px"><div class="row between small"><span class="bold">' + esc(x.nom) + '</span><span>' + esc(fcfa(x.montant)) + ' · ' + pct + ' %</span></div><div style="height:8px;background:#FDE8E5;border-radius:99px;margin-top:4px;overflow:hidden"><div style="height:100%;width:' + Math.max(pct, 2) + '%;background:linear-gradient(90deg,#B9362A,#E4766A);border-radius:99px"></div></div></div>';
      }).join('') + '</div>';
    }
    var top = C.topArticles(state, d.mois, 5);
    if (top.length) h += '<div class="card"><div class="row between mb8"><h2>Top 5 des articles du mois</h2><button class="link" data-act="nav" data-tab="analyse">Tout voir</button></div>' + top.map(function (t, i) { return '<div class="list-line"><div class="avatar" style="width:32px;height:32px;font-size:.8rem">' + (i + 1) + '</div><div class="grow small bold truncate">' + esc(t.nom) + '</div><span class="amount-in">' + esc(fcfa(t.montant)) + '</span></div>'; }).join('') + '</div>';
    if (alerts.length) h += '<div class="card"><h2 class="mb8">Stock à surveiller</h2>' + alerts.slice(0, 6).map(function (a) { return '<div class="list-line"><div class="mini-ico ' + (a.solde <= 0 ? 'out' : 'in') + '">' + ico('box') + '</div><div class="grow"><div class="small bold">' + esc(a.nom) + '</div><div class="tiny muted">Solde : ' + a.solde + ' · seuil : ' + a.seuil + '</div></div><span class="badge ' + (a.solde <= 0 ? 'bad' : 'warn') + '">' + (a.solde <= 0 ? 'Rupture' : 'Stock bas') + '</span></div>'; }).join('') + '</div>';
    h += '<div class="card"><h2 class="mb8">Dernières opérations</h2>' + dernieresOperationsHtml() + '</div>';
    return h;
  }

  /* ---------- analyse du chiffre d'affaires (espace propriétaire) ---------- */
  var MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  function periodeOptions(selected) {
    var rows = C.caParMois(state);
    var html = '<option value="tous"' + (selected === 'tous' ? ' selected' : '') + '>Tous les mois (cumul depuis l\'ouverture)</option>';
    html += rows.map(function (m) { return '<option value="' + m.mois + '"' + (m.mois === selected ? ' selected' : '') + '>' + esc(m.libelle) + (m.mois === C.monthKey() ? ' (en cours)' : '') + '</option>'; }).join('');
    return html;
  }

  function monthlyChartHtml(rows) {
    var list = rows.slice().sort(function (a, b) { return a.mois.localeCompare(b.mois); });
    if (list.length > 12) list = list.slice(list.length - 12);
    var max = niceMax(Math.max.apply(null, list.map(function (m) { return m.recettes; })));
    var cols = list.map(function (m) {
      var hp = Math.round(m.recettes / max * 100);
      var p = m.mois.split('-');
      var lab = MOIS_COURTS[Number(p[1]) - 1] || m.mois;
      return '<div style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px" title="' + esc(m.libelle) + ' — ' + esc(fcfa(m.recettes)) + '">' +
        '<div style="height:104px;width:100%;display:flex;align-items:flex-end;justify-content:center">' +
        '<div style="width:62%;max-width:26px;height:' + Math.max(m.recettes > 0 ? 4 : 1, hp) + '%;background:linear-gradient(180deg,#1D7FD0,#0B5FA5);border-radius:6px 6px 2px 2px;opacity:' + (m.recettes > 0 ? 1 : .25) + '"></div>' +
        '</div><div class="tiny muted" style="font-size:.62rem;line-height:1.15;text-align:center;white-space:nowrap">' + esc(lab) + '<br>' + esc(p[0]) + '</div></div>';
    }).join('');
    return '<div class="chart"><div style="display:flex;gap:3px;align-items:flex-end">' + cols + '</div><div class="legend"><span><i style="background:#0B5FA5"></i>Chiffre d\'affaires</span><span class="muted">Montants en FCFA · ' + (rows.length > 12 ? '12 derniers mois' : 'tous les mois') + '</span></div></div>';
  }

  function analyseHtml() {
    var total = C.caTotal(state);
    var mois = C.caParMois(state);
    var mk = C.monthKey();
    var courant = null; mois.forEach(function (m) { if (m.mois === mk) courant = m; });
    var h = '<div class="page-head"><div><h1>Analyse du chiffre d\'affaires</h1><p>Par article vendu et par mois</p></div></div>';
    h += '<div class="stat-grid"><div class="stat blue"><div class="lbl">Chiffre d\'affaires total</div><div class="val" style="font-size:1.02rem">' + esc(fcfa(total)) + '</div><div class="hint">depuis l\'ouverture</div></div>' +
      '<div class="stat"><div class="lbl">' + esc(C.monthLabel(mk)) + '</div><div class="val" style="font-size:1.02rem">' + esc(fcfa(courant ? courant.recettes : 0)) + '</div><div class="hint">' + ((courant && courant.nbJours) || 0) + ' journée(s) de vente</div></div></div>';

    /* Chiffre d'affaires mois par mois */
    h += '<div class="card"><h2 class="mb8">Chiffre d\'affaires par mois</h2>';
    if (total > 0 || mois.length > 1) {
      h += monthlyChartHtml(mois);
      var cumul = total || 1;
      h += '<div class="mt12">' + mois.map(function (m) {
        var part = Math.round(m.recettes / cumul * 100);
        return '<div class="list-line"><div class="grow" style="min-width:0"><div class="small bold">' + esc(m.libelle) + (m.mois === mk ? ' <span class="badge info">En cours</span>' : '') + '</div>' +
          '<div class="tiny muted">Sorties ' + esc(fcfa(m.sorties)) + ' · Solde <b style="color:' + (m.solde < 0 ? 'var(--bad)' : 'var(--ok)') + '">' + esc(fcfa(m.solde)) + '</b></div></div>' +
          '<div class="right" style="flex:none"><div class="small bold" style="color:var(--navy);white-space:nowrap">' + esc(fcfa(m.recettes)) + '</div><div class="tiny muted">' + part + ' % du CA</div></div></div>';
      }).join('') + '</div>';
    } else h += '<p class="small muted" style="margin:0">Aucune vente enregistrée pour le moment. Le chiffre d\'affaires de chaque mois apparaîtra ici dès la première vente.</p>';
    h += '</div>';

    /* Chiffre d'affaires par article vendu */
    var art = C.caParArticle(state, analysePeriode);
    var totalArt = art.reduce(function (s, x) { return s + x.montant; }, 0);
    h += '<div class="card"><h2 class="mb8">Chiffre d\'affaires par article vendu</h2>' +
      '<div class="field" style="max-width:300px"><label for="caPeriode">Période analysée</label><select id="caPeriode" data-b="caPeriode">' + periodeOptions(analysePeriode) + '</select></div>';
    if (!art.length) h += '<p class="small muted" style="margin:0">Aucune vente enregistrée pour cette période.</p>';
    else {
      h += '<p class="tiny muted" style="margin:-6px 0 10px">' + art.length + ' article' + (art.length > 1 ? 's' : '') + ' vendu' + (art.length > 1 ? 's' : '') + ' pour ' + esc(fcfa(totalArt)) + ' de recettes sur la période. Classement du plus fort chiffre d\'affaires au plus faible.</p>';
      h += art.slice(0, analyseLimit).map(function (x, i) {
        var pct = Math.round(x.part * 10) / 10;
        return '<div style="margin-bottom:12px"><div class="row between" style="gap:8px;align-items:flex-start"><div class="row grow" style="min-width:0;gap:8px;align-items:flex-start">' +
          '<div class="avatar" style="width:28px;height:28px;font-size:.74rem' + (i === 0 ? '' : ';background:#EDF2F7;color:#5D6C7D;border-color:#DDE6EF') + '">' + (i + 1) + '</div>' +
          '<div class="grow" style="min-width:0"><div class="small bold" style="line-height:1.25">' + esc(x.nom) + (i === 0 ? ' <span class="badge ok">Meilleure vente</span>' : '') + '</div>' +
          '<div class="tiny muted">' + esc(x.catNom) + ' · vendu sur ' + x.nbJours + ' jour' + (x.nbJours > 1 ? 's' : '') + '</div></div></div>' +
          '<div class="right" style="flex:none"><div class="small bold" style="color:var(--navy);white-space:nowrap">' + esc(fcfa(x.montant)) + '</div><div class="tiny muted">' + String(pct).replace('.', ',') + ' %</div></div></div>' +
          '<div style="height:8px;background:#E8F1F9;border-radius:99px;margin-top:5px;overflow:hidden"><div style="height:100%;width:' + Math.max(x.part, 2) + '%;background:linear-gradient(90deg,' + (i === 0 ? '#0B5FA5,#1D7FD0' : '#7FB4DF,#9CC8EA') + ');border-radius:99px"></div></div></div>';
      }).join('');
      if (art.length > analyseLimit) h += '<button class="btn btn-outline btn-block mt8" data-act="analyse-more">Afficher les ' + (art.length - analyseLimit) + ' autre' + (art.length - analyseLimit > 1 ? 's' : '') + ' article' + (art.length - analyseLimit > 1 ? 's' : '') + '</button>';
    }
    h += '</div>';

    /* Téléchargement CSV */
    var cat = C.csvCatalogue(state);
    h += '<div class="card"><div class="row between mb8"><h2>Télécharger les données (CSV)</h2><span class="badge info">Excel</span></div>' +
      '<p class="small muted" style="margin:0 0 10px">Fichiers tableur lisibles dans Excel, LibreOffice ou Google Sheets (séparateur point-virgule, accents conservés). Ils reprennent les enregistrements du gérant ; le téléchargement ne modifie rien.</p>' +
      '<button class="btn btn-primary btn-block" data-act="csv" data-kind="complete">' + ico('download') + ' Télécharger la base complète</button>' +
      '<p class="tiny muted center" style="margin:6px 0 0">' + (cat[0] ? cat[0].lignes : 0) + ' ligne(s) : ventes, achats, dépenses et stock réunis dans un seul fichier</p>' +
      '<div class="sec-head"><h2 style="font-size:.95rem">Un fichier par table</h2></div>' +
      cat.slice(1).map(function (c) {
        return '<div class="list-line" style="align-items:flex-start"><div class="grow" style="min-width:0"><div class="small bold">' + esc(c.titre) + '</div><div class="tiny muted" style="margin-top:2px">' + esc(c.desc) + '</div><div class="tiny muted" style="margin-top:2px">' + c.lignes + ' ligne' + (c.lignes > 1 ? 's' : '') + '</div></div><button class="btn btn-sm btn-soft" data-act="csv" data-kind="' + c.kind + '" aria-label="Télécharger ' + esc(c.titre) + '">' + ico('download') + ' CSV</button></div>';
      }).join('') +
      '</div>';
    return h;
  }

  function exportCsv(kind) {
    var f = C.csvExport(state, kind);
    if (!f) { toast('Export indisponible.', true); return; }
    try {
      var blob = new Blob([f.content], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = f.filename; a.rel = 'noopener'; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 4000);
      toast('Fichier prêt : ' + f.filename + ' (' + f.lignes + ' ligne' + (f.lignes > 1 ? 's' : '') + ').');
    } catch (e) { toast('Téléchargement impossible sur ce navigateur.', true); }
  }

  /* ---------- listes : ventes, achats, dépenses ---------- */
  function emptyHtml(txt, ic) { return '<div class="card"><div class="empty"><div class="e-ico">' + ico(ic || 'info') + '</div><p>' + esc(txt) + '</p></div></div>'; }
  function byDateDesc(a, b) { return String(b.date + (b.createdAt || '')).localeCompare(String(a.date + (a.createdAt || ''))); }

  function ventesHtml() {
    var list = C.ventesDuMois(state, listMonth).slice().sort(byDateDesc);
    var total = C.totalVentes(list);
    var h = '<div class="page-head"><div><h1>Ventes</h1><p>Journal journalier du chiffre d\'affaires</p></div>' + (IS_OWNER ? '' : '<button class="btn btn-primary btn-sm" data-act="new-vente">' + ico('plus') + ' Nouvelle vente</button>') + '</div>';
    h += monthPicker();
    h += '<div class="card tight" style="background:linear-gradient(135deg,#0B2C4D,#0B5FA5);color:#fff;border:none"><div class="tiny" style="text-transform:uppercase;letter-spacing:.08em;color:#C8E0F5;font-weight:700">Total des ventes — ' + esc(C.monthLabel(listMonth)) + '</div><div style="font-size:1.5rem;font-weight:800;margin-top:2px">' + esc(fcfa(total)) + '</div><div class="tiny" style="color:#D9EAFA">' + list.length + ' journée(s) enregistrée(s)</div></div>';
    if (!list.length) return h + emptyHtml('Aucune vente enregistrée pour ce mois.', 'cart');
    return h + list.map(venteCard).join('');
  }
  function venteCard(v) {
    var tot = C.venteTotal(v), lignes = v.lignes || [];
    var details = lignes.map(function (l) { return '<div class="kv"><span class="k">' + esc(l.nom) + '</span><span class="v">' + esc(fcfa(l.montant)) + '</span></div>'; }).join('');
    var actions = IS_OWNER ? '' : '<div class="btn-row mt8"><button class="btn btn-sm btn-soft" data-act="edit-vente" data-id="' + v.id + '">' + ico('edit') + ' Modifier</button><button class="btn btn-sm btn-danger" data-act="ask-del" data-module="ventes" data-id="' + v.id + '">' + ico('trash') + ' Supprimer</button></div>';
    return '<div class="card tight" style="margin-bottom:10px"><div class="row between"><div class="row grow" style="min-width:0"><div class="mini-ico" style="background:var(--sky);color:var(--blue)">' + ico('cart') + '</div><div class="grow"><div class="bold small">Vente du ' + esc(C.formatDateShort(v.date)) + '</div><div class="tiny muted truncate">Agent : ' + esc(v.agent || '—') + ' · ' + lignes.length + ' ligne' + (lignes.length > 1 ? 's' : '') + '</div></div></div><div class="amount-in">' + esc(fcfa(tot)) + '</div></div>' +
      '<details class="mt8"><summary class="small bold" style="color:var(--blue);cursor:pointer">Voir le détail</summary><div class="mt8">' + details + (v.note ? '<div class="tiny muted mt8">Observation : ' + esc(v.note) + '</div>' : '') + actions + '</div></details></div>';
  }

  function achatsHtml() {
    var list = C.achatsDuMois(state, listMonth).slice().sort(byDateDesc);
    var h = '<div class="page-head"><div><h1>Achats &amp; investissements</h1><p>Approvisionnements et équipements</p></div>' + (IS_OWNER ? '' : '<button class="btn btn-primary btn-sm" data-act="new-achat">' + ico('plus') + ' Nouvel achat</button>') + '</div>';
    h += monthPicker();
    h += '<div class="stat-grid"><div class="stat"><div class="lbl">Achats de marchandises</div><div class="val">' + esc(fcfa(C.totalAchatsMarchandises(list))) + '</div><div class="hint">' + esc(C.monthLabel(listMonth)) + '</div></div><div class="stat"><div class="lbl">Investissements</div><div class="val">' + esc(fcfa(C.totalInvestissements(list))) + '</div><div class="hint">' + esc(C.monthLabel(listMonth)) + '</div></div></div>';
    if (!list.length) return h + emptyHtml('Aucun achat enregistré pour ce mois.', 'bag');
    return h + list.map(achatCard).join('');
  }
  function achatCard(a) {
    var tot = C.achatTotal(a), inv = a.type === 'investissement';
    var details = '';
    if (inv) details = '<div class="kv"><span class="k">Désignation</span><span class="v">' + esc(a.designation || '—') + '</span></div>' + (a.categorieInvest ? '<div class="kv"><span class="k">Nature</span><span class="v">' + esc(a.categorieInvest) + '</span></div>' : '') + (a.fournisseur ? '<div class="kv"><span class="k">Fournisseur</span><span class="v">' + esc(a.fournisseur) + '</span></div>' : '');
    else details = (a.lignes || []).map(function (l) { return '<div class="kv"><span class="k">' + esc(l.nom) + ' · ' + l.qte + ' × ' + esc(fcfa(l.pu)) + '</span><span class="v">' + esc(fcfa(C.num(l.qte) * C.num(l.pu))) + '</span></div>'; }).join('');
    var actions = IS_OWNER ? '' : '<div class="btn-row mt8"><button class="btn btn-sm btn-soft" data-act="edit-achat" data-id="' + a.id + '">' + ico('edit') + ' Modifier</button><button class="btn btn-sm btn-danger" data-act="ask-del" data-module="achats" data-id="' + a.id + '">' + ico('trash') + ' Supprimer</button></div>';
    return '<div class="card tight" style="margin-bottom:10px"><div class="row between"><div class="row grow" style="min-width:0"><div class="mini-ico" style="background:var(--warn-bg);color:var(--warn)">' + ico('bag') + '</div><div class="grow"><div class="bold small">' + (inv ? 'Investissement' : 'Achat') + ' du ' + esc(C.formatDateShort(a.date)) + '</div><div class="tiny muted truncate">' + esc(inv ? (a.designation || '') : ((a.lignes || []).length + ' article(s)' + (a.fournisseur ? ' · ' + a.fournisseur : ''))) + '</div></div></div><div class="amount-out">' + esc(fcfa(tot)) + '</div></div>' +
      '<details class="mt8"><summary class="small bold" style="color:var(--blue);cursor:pointer">Voir le détail</summary><div class="mt8">' + details + (a.note ? '<div class="tiny muted mt8">Observation : ' + esc(a.note) + '</div>' : '') + actions + '</div></details></div>';
  }

  function depensesHtml() {
    var list = C.depensesDuMois(state, listMonth).slice().sort(byDateDesc);
    var total = C.totalDepenses(list);
    var h = '<div class="page-head"><div><h1>Dépenses</h1><p>Charges et frais du cyber</p></div>' + (IS_OWNER ? '' : '<button class="btn btn-primary btn-sm" data-act="new-depense">' + ico('plus') + ' Nouvelle dépense</button>') + '</div>';
    h += monthPicker();
    h += '<div class="card tight" style="background:linear-gradient(135deg,#7A1D16,#B9362A);color:#fff;border:none"><div class="tiny" style="text-transform:uppercase;letter-spacing:.08em;color:#FAD3CE;font-weight:700">Total des dépenses — ' + esc(C.monthLabel(listMonth)) + '</div><div style="font-size:1.5rem;font-weight:800;margin-top:2px">' + esc(fcfa(total)) + '</div><div class="tiny" style="color:#FDE8E5">' + list.length + ' écriture(s)</div></div>';
    if (!list.length) return h + emptyHtml('Aucune dépense enregistrée pour ce mois.', 'wallet');
    return h + list.map(function (x) {
      var actions = IS_OWNER ? '' : '<div class="btn-row mt8"><button class="btn btn-sm btn-soft" data-act="edit-depense" data-id="' + x.id + '">' + ico('edit') + ' Modifier</button><button class="btn btn-sm btn-danger" data-act="ask-del" data-module="depenses" data-id="' + x.id + '">' + ico('trash') + ' Supprimer</button></div>';
      return '<div class="card tight" style="margin-bottom:10px"><div class="row between"><div class="row grow" style="min-width:0"><div class="mini-ico" style="background:var(--bad-bg);color:var(--bad)">' + ico('wallet') + '</div><div class="grow"><div class="bold small truncate">' + esc(x.libelle) + '</div><div class="tiny muted truncate">' + esc(x.categorie) + ' · ' + esc(C.formatDateShort(x.date)) + '</div></div></div><div class="amount-out">' + esc(fcfa(x.montant)) + '</div></div>' +
        ((x.note || actions) ? '<details class="mt8"><summary class="small bold" style="color:var(--blue);cursor:pointer">Voir le détail</summary><div class="mt8">' + (x.note ? '<div class="tiny muted">Observation : ' + esc(x.note) + '</div>' : '') + actions + '</div></details>' : '') + '</div>';
    }).join('');
  }

  /* ---------- stock ---------- */
  function norm(s) { return String(s || '').toLowerCase().normalize ? String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : String(s || '').toLowerCase(); }
  function stockHtml() {
    var infos = C.stockInfo(state);
    var alerts = infos.filter(function (x) { return x.alerte; });
    infos.sort(function (a, b) { return (b.alerte - a.alerte) || a.nom.localeCompare(b.nom, 'fr'); });
    var h = '<div class="page-head"><div><h1>Stock</h1><p>Entrées, sorties et seuils d\'alerte</p></div>' + (IS_OWNER ? '' : '<button class="btn btn-primary btn-sm" data-act="new-mouvement">' + ico('plus') + ' Mouvement</button>') + '</div>';
    h += '<div class="stat-grid" style="grid-template-columns:repeat(3,1fr)"><div class="stat blue"><div class="lbl">Valeur du stock</div><div class="val" style="font-size:1.05rem">' + esc(fcfa(C.stockValeur(state))) + '</div></div><div class="stat"><div class="lbl">Articles</div><div class="val">' + infos.length + '</div></div><div class="stat ' + (alerts.length ? 'warn' : 'good') + '"><div class="lbl">Alertes</div><div class="val">' + alerts.length + '</div></div></div>';
    h += '<div class="search-box"><input type="search" id="stockSearch" placeholder="Rechercher un article…" autocomplete="off"></div>';
    if (!infos.length) return h + emptyHtml('Aucun article dans le stock.', 'box');
    h += '<div id="stockList">' + infos.map(function (it) {
      var badge = it.solde <= 0 ? '<span class="badge bad">Rupture</span>' : it.alerte ? '<span class="badge warn">Stock bas</span>' : '<span class="badge ok">Disponible</span>';
      var act = IS_OWNER ? '' : '<button class="btn btn-sm btn-soft" data-act="new-mouvement" data-article="' + it.id + '" style="margin-left:auto">Mouvement</button>';
      return '<div class="card tight stock-item" data-nom="' + esc(norm(it.nom)) + '" style="margin-bottom:8px"><div class="row between"><div class="row grow" style="min-width:0"><div class="mini-ico" style="background:var(--sky);color:var(--blue)">' + ico('box') + '</div><div class="grow"><div class="small bold">' + esc(it.nom) + '</div><div class="tiny muted">Solde : <b style="color:var(--navy)">' + it.solde + '</b> unité(s) · Seuil : ' + it.seuil + ' · Entrées ' + it.entrees + ' / Sorties ' + it.sorties + '</div></div></div>' + badge + '</div>' + (act ? '<div class="row mt8">' + act + '</div>' : '') + '</div>';
    }).join('') + '</div>';
    return h;
  }

  /* ---------- journal du propriétaire ---------- */
  function journalHtml() {
    var list = state.journal || [];
    var unread = C.unreadCount(state);
    var h = '<div class="page-head"><div><h1>Journal des modifications</h1><p>Chaque changement enregistré par le gérant</p></div></div>';
    if (unread) h += '<div class="alert warn row between" style="flex-wrap:wrap"><div class="small bold">' + unread + ' changement' + (unread > 1 ? 's' : '') + ' depuis votre dernière consultation.</div><button class="btn btn-sm btn-soft" data-act="journal-read">' + ico('check') + ' Tout marquer comme lu</button></div>';
    if (!list.length) return h + emptyHtml('Aucune modification enregistrée pour le moment. Le journal se remplira dès que le gérant enregistrera une vente, un achat, une dépense ou un mouvement de stock.', 'bell');
    var labels = { ajout: 'Ajout', modification: 'Modification', suppression: 'Suppression', mouvement: 'Mouvement' };
    h += '<div class="card tight">' + list.slice(0, journalLimit).map(function (e) {
      var ic = e.action === 'suppression' ? 'trash' : e.action === 'modification' ? 'edit' : 'plus';
      var bg = !e.lu ? '#FFF1D9' : (e.action === 'suppression' ? 'var(--bad-bg)' : e.action === 'modification' ? 'var(--warn-bg)' : 'var(--sky)');
      var col = !e.lu ? '#A76500' : (e.action === 'suppression' ? 'var(--bad)' : e.action === 'modification' ? 'var(--warn)' : 'var(--blue)');
      return '<div class="list-line" style="align-items:flex-start"><div class="mini-ico" style="background:' + bg + ';color:' + col + '">' + ico(ic) + '</div><div class="grow" style="min-width:0"><div class="small bold">' + (!e.lu ? '<span class="badge warn" style="margin-right:5px">Nouveauté</span>' : '') + esc(labels[e.action] || e.action || 'Modification') + ' — ' + esc(e.titre || '') + '</div>' +
        (e.detail || []).map(function (x) { return '<div class="tiny" style="color:var(--ink);margin-top:3px">• ' + esc(x) + '</div>'; }).join('') +
        '<div class="tiny muted" style="margin-top:4px">' + esc(stamp(e.at)) + ' · par ' + esc(e.par || 'Gérant') + '</div></div></div>';
    }).join('') + '</div>';
    if (list.length > journalLimit) h += '<button class="btn btn-outline btn-block" data-act="journal-more">Afficher plus anciennes (' + (list.length - journalLimit) + ')</button>';
    return h;
  }

  /* ---------- réglages du gestionnaire ---------- */
  function reglagesHtml() {
    var agent = '';
    try { agent = localStorage.getItem(AGENT_KEY) || ''; } catch (e) {}
    var h = '<div class="page-head"><div><h1>Réglages</h1><p>Catalogue, seuils et sécurité</p></div></div>';
    h += '<div class="card"><h2 class="mb8">Nom du gérant</h2><p class="small muted">Ce nom pré-remplit la case « Agent » quand vous enregistrez une vente.</p><div class="field"><label for="agentDef">Nom du gérant</label><input type="text" id="agentDef" data-b="agentDef" value="' + esc(agent) + '" placeholder="Ex. Jean" autocomplete="off"></div></div>';
    var byCat = C.CATS.map(function (c) { return { nom: c.nom, n: state.catalogue.filter(function (x) { return x.cat === c.id; }).length }; });
    h += '<div class="card"><div class="row between mb8"><h2>Catalogue des ventes</h2><span class="badge info">' + state.catalogue.length + ' articles</span></div><p class="small muted">Les articles et services proposés à la saisie des ventes. Ils viennent du formulaire journalier du cyber.</p>' + byCat.map(function (c) { return '<div class="kv"><span class="k">' + esc(c.nom) + '</span><span class="v">' + c.n + '</span></div>'; }).join('') + '<button class="btn btn-soft btn-block mt12" data-act="new-article">' + ico('plus') + ' Ajouter un article ou service</button></div>';
    h += '<div class="card"><div class="row between mb8"><h2>Articles de stock</h2><span class="badge info">' + state.stockArticles.length + ' articles</span></div><p class="small muted">Modifiez le seuil d\'alerte de chaque article. Dès que le solde atteint ce seuil, une alerte apparaît chez vous et chez le propriétaire.</p>' +
      '<div style="max-height:340px;overflow-y:auto">' + state.stockArticles.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).map(function (a) { return '<div class="row between" style="padding:6px 0;border-bottom:1px dashed #E3EBF3"><span class="small bold grow truncate">' + esc(a.nom) + '</span><input type="number" min="0" step="1" value="' + a.seuil + '" data-b="seuil" data-id="' + a.id + '" style="width:82px;min-height:36px;padding:5px 8px;text-align:center" aria-label="Seuil d\'alerte pour ' + esc(a.nom) + '"></div>'; }).join('') + '</div>' +
      '<button class="btn btn-soft btn-block mt12" data-act="new-stock-article">' + ico('plus') + ' Ajouter un article de stock</button></div>';
    h += '<div class="card"><h2 class="mb8">Sécurité &amp; synchronisation</h2><p class="small muted" style="margin:0 0 8px">Les données de Peter Consulting sont chiffrées dans la base en ligne. Le propriétaire consulte le même dossier en lecture seule avec son propre code. Chaque ajout, modification ou suppression que vous faites est inscrit dans son journal.</p><p class="small muted" style="margin:0">Une connexion Internet est nécessaire pour enregistrer.</p></div>';
    h += '<button class="btn btn-danger btn-block" data-act="logout">' + ico('lock') + ' Verrouiller l\'accès</button>';
    return h;
  }

  /* ---------- fenêtres modales ---------- */
  function mHead(title) { return '<div class="modal-head"><h2>' + esc(title) + '</h2><button type="button" class="modal-close" data-act="close-modal" aria-label="Fermer">×</button></div>'; }
  function formError(msg) { var e = $('modalErr'); if (e) { e.innerHTML = '<div class="alert error">' + esc(msg) + '</div>'; } }
  function modalHtml() {
    var body = '';
    if (modal.type === 'vente') body = venteModal();
    else if (modal.type === 'achat') body = achatModal();
    else if (modal.type === 'depense') body = depenseModal();
    else if (modal.type === 'mouvement') body = mouvementModal();
    else if (modal.type === 'article') body = articleModal();
    else if (modal.type === 'stockarticle') body = stockArticleModal();
    else if (modal.type === 'confirm') body = confirmModal();
    return '<div class="modal-backdrop" data-act="backdrop"><div class="modal">' + body + '</div></div>';
  }

  function venteModal() {
    var isEdit = !!draft.id;
    var h = mHead(isEdit ? 'Modifier la vente' : 'Nouvelle vente');
    h += '<div class="form-row"><div class="field"><label for="vDate">Date</label><input type="date" id="vDate" data-b="vDate" value="' + esc(draft.date) + '"></div><div class="field"><label for="vAgent">Agent responsable</label><input type="text" id="vAgent" data-b="vAgent" value="' + esc(draft.agent) + '" placeholder="Ex. Jean" autocomplete="off"></div></div>';
    h += '<p class="tiny muted" style="margin:-4px 0 6px">Saisissez le montant de chaque article ou service vendu. Laissez vide ou 0 si aucune vente.</p>';
    C.CATS.forEach(function (group) {
      var items = state.catalogue.filter(function (x) { return x.cat === group.id; });
      if (!items.length) return;
      h += '<div class="sec-head" style="margin-top:13px"><h2 style="font-size:.93rem">' + esc(group.nom) + '</h2></div>';
      h += items.map(function (it) { return '<div class="row between" style="gap:8px;padding:3px 0"><label for="amt_' + it.id + '" class="small" style="flex:1;min-width:0;font-weight:600;color:var(--ink)">' + esc(it.nom) + '</label><input id="amt_' + it.id + '" type="number" inputmode="numeric" min="0" step="1" placeholder="0" data-b="amt" data-item="' + it.id + '" value="' + esc(draft.montants[it.id] || '') + '" style="width:118px;min-height:40px;padding:7px 9px;text-align:right;flex:none"></div>'; }).join('');
    });
    h += '<div class="sec-head" style="margin-top:14px"><h2 style="font-size:.93rem">Autres recettes non listées</h2></div>';
    if (draft.autres.length) h += draft.autres.map(function (a, i) { return '<div class="row" style="gap:6px;margin-bottom:6px"><input type="text" placeholder="Désignation" data-b="autreNom" data-i="' + i + '" value="' + esc(a.nom) + '" style="flex:1;min-width:0"><input type="number" inputmode="numeric" min="0" placeholder="Montant" data-b="autreMontant" data-i="' + i + '" value="' + esc(a.montant) + '" style="width:104px;flex:none;text-align:right"><button type="button" class="icon-btn" style="background:var(--bad-bg);color:var(--bad);flex:none" data-act="del-autre" data-i="' + i + '" aria-label="Retirer">' + ico('x') + '</button></div>'; }).join('');
    h += '<button type="button" class="btn btn-sm btn-soft" data-act="add-autre">' + ico('plus') + ' Ajouter une autre recette</button>';
    h += '<div class="card tight mt12" style="display:flex;justify-content:space-between;align-items:center;background:var(--sky);border:none;margin-bottom:10px"><span class="small bold" style="color:var(--navy)">Total de la journée</span><span id="venteTotal" style="font-size:1.22rem;font-weight:800;color:var(--navy)">' + esc(fcfa(draftVenteTotal())) + '</span></div>';
    h += '<div class="field"><label for="vNote">Observation (optionnel)</label><textarea id="vNote" data-b="vNote" placeholder="Ex. journée chargée, remarque sur la caisse…">' + esc(draft.note || '') + '</textarea></div>';
    h += '<div id="modalErr"></div><div class="btn-row"><button type="button" class="btn btn-outline" data-act="close-modal">Annuler</button><button type="button" class="btn btn-primary" data-act="save-vente">' + ico('check') + (isEdit ? ' Enregistrer les modifications' : ' Enregistrer la vente') + '</button></div>';
    return h;
  }

  function achatModal() {
    var isEdit = !!draft.id;
    var inv = draft.type === 'investissement';
    var h = mHead(isEdit ? 'Modifier l\'achat' : 'Nouvel achat');
    h += '<div class="field"><label for="aDate">Date</label><input type="date" id="aDate" data-b="aDate" value="' + esc(draft.date) + '"></div>';
    h += '<div class="segmented"><button type="button" class="' + (!inv ? 'active' : '') + '" data-act="achat-type" data-type="achat">Achat de marchandises</button><button type="button" class="' + (inv ? 'active' : '') + '" data-act="achat-type" data-type="investissement">Investissement</button></div>';
    h += '<div class="field"><label for="aFou">Fournisseur (optionnel)</label><input type="text" id="aFou" data-b="aFou" value="' + esc(draft.fournisseur) + '" placeholder="Nom du fournisseur" autocomplete="off"></div>';
    if (inv) {
      h += '<div class="field"><label for="aDes">Désignation de l\'investissement</label><input type="text" id="aDes" data-b="aDesignation" value="' + esc(draft.designation) + '" placeholder="Ex. Imprimante, ordinateur, meuble…" autocomplete="off"></div>';
      h += '<div class="form-row"><div class="field"><label for="aMont">Montant</label><div class="input-group"><input type="number" inputmode="numeric" min="0" id="aMont" data-b="aMontant" value="' + esc(draft.montant) + '" placeholder="0"><span class="suffix">FCFA</span></div></div><div class="field"><label for="aCat">Nature</label><select id="aCat" data-b="aCategorieInvest">' + ['Équipement', 'Aménagement', 'Informatique', 'Véhicule', 'Autre'].map(function (x) { return '<option value="' + x + '"' + (draft.categorieInvest === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div>';
      h += '<p class="tiny muted">Un investissement est un équipement durable : il n\'augmente pas le stock de marchandises.</p>';
    } else {
      h += '<div class="sec-head" style="margin-top:4px"><h2 style="font-size:.93rem">Articles achetés</h2></div>';
      h += draft.lignes.map(function (l, i) {
        var opts = '<option value="">Choisir un article…</option>' + state.stockArticles.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).map(function (a) { return '<option value="' + a.id + '"' + (l.articleId === a.id ? ' selected' : '') + '>' + esc(a.nom) + '</option>'; }).join('');
        return '<div style="border:1px solid var(--line);border-radius:12px;padding:9px;margin-bottom:8px">' +
          '<div class="row" style="gap:6px;margin-bottom:6px"><select data-b="ligneArticle" data-i="' + i + '" style="flex:1;min-width:0">' + opts + '</select><button type="button" class="icon-btn" style="background:var(--bad-bg);color:var(--bad);flex:none" data-act="del-ligne" data-i="' + i + '" aria-label="Retirer la ligne">' + ico('x') + '</button></div>' +
          '<div class="row" style="gap:6px"><input type="number" inputmode="numeric" min="0" placeholder="Qté" data-b="ligneQte" data-i="' + i + '" value="' + esc(l.qte) + '" style="width:64px;flex:none;text-align:center" aria-label="Quantité"><input type="number" inputmode="numeric" min="0" placeholder="Prix unitaire" data-b="lignePu" data-i="' + i + '" value="' + esc(l.pu) + '" style="flex:1;min-width:0;text-align:right" aria-label="Prix unitaire"><div id="lgTot_' + i + '" class="small bold" style="min-width:84px;text-align:right">' + esc(fcfa(ligneAchatTotal(l))) + '</div></div></div>';
      }).join('');
      h += '<button type="button" class="btn btn-sm btn-soft" data-act="add-ligne">' + ico('plus') + ' Ajouter un article</button>';
      h += '<div class="card tight mt12" style="display:flex;justify-content:space-between;align-items:center;background:var(--warn-bg);border:none;margin-bottom:10px"><span class="small bold" style="color:var(--navy)">Total de l\'achat</span><span id="achatTotalVal" style="font-size:1.18rem;font-weight:800;color:var(--navy)">' + esc(fcfa(draftAchatTotal())) + '</span></div>';
      h += '<p class="tiny muted" style="margin-top:-2px">Chaque article acheté entre automatiquement en stock.</p>';
    }
    h += '<div class="field"><label for="aNote">Observation (optionnel)</label><textarea id="aNote" data-b="aNote" placeholder="Ex. réapprovisionnement de début de mois…">' + esc(draft.note || '') + '</textarea></div>';
    h += '<div id="modalErr"></div><div class="btn-row"><button type="button" class="btn btn-outline" data-act="close-modal">Annuler</button><button type="button" class="btn btn-primary" data-act="save-achat">' + ico('check') + (isEdit ? ' Enregistrer les modifications' : ' Enregistrer l\'achat') + '</button></div>';
    return h;
  }

  function depenseModal() {
    var isEdit = !!draft.id;
    var h = mHead(isEdit ? 'Modifier la dépense' : 'Nouvelle dépense');
    h += '<div class="form-row"><div class="field"><label for="dDate">Date</label><input type="date" id="dDate" data-b="dDate" value="' + esc(draft.date) + '"></div><div class="field"><label for="dCat">Catégorie</label><select id="dCat" data-b="dCategorie">' + C.CATS_DEPENSES.map(function (c) { return '<option value="' + esc(c) + '"' + (draft.categorie === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div></div>';
    h += '<div class="field"><label for="dLib">Libellé de la dépense</label><input type="text" id="dLib" data-b="dLibelle" value="' + esc(draft.libelle) + '" placeholder="Ex. Facture ENEO du mois" autocomplete="off"></div>';
    h += '<div class="field"><label for="dMont">Montant</label><div class="input-group"><input type="number" inputmode="numeric" min="0" id="dMont" data-b="dMontant" value="' + esc(draft.montant) + '" placeholder="0"><span class="suffix">FCFA</span></div></div>';
    h += '<div class="field"><label for="dNote">Observation (optionnel)</label><textarea id="dNote" data-b="dNote" placeholder="Précisions éventuelles…">' + esc(draft.note || '') + '</textarea></div>';
    h += '<div id="modalErr"></div><div class="btn-row"><button type="button" class="btn btn-outline" data-act="close-modal">Annuler</button><button type="button" class="btn btn-primary" data-act="save-depense">' + ico('check') + (isEdit ? ' Enregistrer les modifications' : ' Enregistrer la dépense') + '</button></div>';
    return h;
  }

  function mouvementModal() {
    var entree = draft.sens === 'entree';
    var h = mHead('Mouvement de stock');
    h += '<div class="field"><label for="mArticle">Article concerné</label><select id="mArticle" data-b="mArticle">' + state.stockArticles.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).map(function (a) { return '<option value="' + a.id + '"' + (draft.articleId === a.id ? ' selected' : '') + '>' + esc(a.nom) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="segmented"><button type="button" class="' + (entree ? 'active' : '') + '" data-act="mvt-sens" data-sens="entree">Entrée (+)</button><button type="button" class="' + (!entree ? 'active' : '') + '" data-act="mvt-sens" data-sens="sortie">Sortie (−)</button></div>';
    h += '<div class="form-row"><div class="field"><label for="mDate">Date</label><input type="date" id="mDate" data-b="mDate" value="' + esc(draft.date) + '"></div><div class="field"><label for="mQte">Quantité</label><input type="number" inputmode="numeric" min="1" step="1" id="mQte" data-b="mQte" value="' + esc(draft.qte) + '" placeholder="0"></div></div>';
    h += '<div class="field"><label for="mMotif">Motif</label><select id="mMotif" data-b="mMotif">' + (entree ? C.MOTIFS_ENTREE : C.MOTIFS_SORTIE).map(function (m) { return '<option value="' + esc(m) + '"' + (draft.motif === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select></div>';
    if (entree) h += '<div class="field"><label for="mPu">Prix unitaire d\'achat (optionnel)</label><div class="input-group"><input type="number" inputmode="numeric" min="0" id="mPu" data-b="mPu" value="' + esc(draft.pu) + '" placeholder="0"><span class="suffix">FCFA</span></div><div class="hint">Sert à valoriser le stock de cet article.</div></div>';
    h += '<div class="field"><label for="mNote">Observation (optionnel)</label><input type="text" id="mNote" data-b="mNote" value="' + esc(draft.note || '') + '" placeholder="Ex. inventaire du soir" autocomplete="off"></div>';
    h += '<div id="modalErr"></div><div class="btn-row"><button type="button" class="btn btn-outline" data-act="close-modal">Annuler</button><button type="button" class="btn btn-primary" data-act="save-mouvement">' + ico('check') + ' Enregistrer le mouvement</button></div>';
    return h;
  }

  function articleModal() {
    var h = mHead('Ajouter un article ou service');
    h += '<div class="field"><label for="nArtNom">Nom de l\'article ou du service</label><input type="text" id="nArtNom" data-b="newNom" value="' + esc(draft.nom) + '" placeholder="Ex. Reliure spirale" autocomplete="off"></div>';
    h += '<div class="field"><label for="nArtCat">Catégorie</label><select id="nArtCat" data-b="newCat">' + C.CATS.map(function (c) { return '<option value="' + c.id + '"' + (draft.cat === c.id ? ' selected' : '') + '>' + esc(c.nom) + '</option>'; }).join('') + '</select></div>';
    h += '<p class="tiny muted">Il apparaîtra aussitôt dans le formulaire de vente, à la bonne catégorie.</p>';
    h += '<div id="modalErr"></div><div class="btn-row"><button type="button" class="btn btn-outline" data-act="close-modal">Annuler</button><button type="button" class="btn btn-primary" data-act="save-article">' + ico('check') + ' Ajouter au catalogue</button></div>';
    return h;
  }
  function stockArticleModal() {
    var h = mHead('Ajouter un article de stock');
    h += '<div class="field"><label for="nStkN">Nom de l\'article</label><input type="text" id="nStkN" data-b="newNom" value="' + esc(draft.nom) + '" placeholder="Ex. Cartouche encre noire" autocomplete="off"></div>';
    h += '<div class="field"><label for="nStkS">Seuil d\'alerte (unités)</label><input type="number" inputmode="numeric" min="0" step="1" id="nStkS" data-b="newSeuil" value="' + esc(draft.seuil) + '"></div>';
    h += '<p class="tiny muted">Quand le solde descendra à ce seuil ou en dessous, l\'article passera en « Stock bas ».</p>';
    h += '<div id="modalErr"></div><div class="btn-row"><button type="button" class="btn btn-outline" data-act="close-modal">Annuler</button><button type="button" class="btn btn-primary" data-act="save-stockarticle">' + ico('check') + ' Ajouter l\'article</button></div>';
    return h;
  }
  function confirmModal() {
    var m = modal, label = '';
    if (m.module === 'ventes') { var v = state.ventes.find(function (x) { return x.id === m.id; }); if (v) label = 'la vente du ' + C.formatDateShort(v.date) + ' — ' + (v.agent || '') + ' (' + fcfa(C.venteTotal(v)) + ')'; }
    else if (m.module === 'achats') { var a = state.achats.find(function (x) { return x.id === m.id; }); if (a) label = a.type === 'investissement' ? 'l\'investissement « ' + (a.designation || '') + ' » (' + fcfa(C.achatTotal(a)) + ')' : 'l\'achat du ' + C.formatDateShort(a.date) + ' (' + fcfa(C.achatTotal(a)) + ')'; }
    else if (m.module === 'depenses') { var d = state.depenses.find(function (x) { return x.id === m.id; }); if (d) label = 'la dépense « ' + d.libelle + ' » (' + fcfa(d.montant) + ')'; }
    return mHead('Confirmer la suppression') + '<p class="small">Voulez-vous vraiment supprimer <b>' + esc(label) + '</b> ? Cette action est définitive.</p><div class="alert warn small">La suppression sera inscrite dans le journal du propriétaire, avec la date, l\'heure et le montant concerné.</div><div class="btn-row"><button type="button" class="btn btn-outline" data-act="close-modal">Annuler</button><button type="button" class="btn btn-danger" data-act="confirm-del">' + ico('trash') + ' Supprimer définitivement</button></div>';
  }

  /* ---------- ouverture des formulaires ---------- */
  function openVente(id) {
    var v = id ? state.ventes.find(function (x) { return x.id === id; }) : null;
    if (v) {
      draft = { id: v.id, date: v.date, agent: v.agent || '', montants: {}, autres: [], note: v.note || '' };
      (v.lignes || []).forEach(function (l) { if (l.itemId && l.itemId !== 'autre' && state.catalogue.some(function (c) { return c.id === l.itemId; })) draft.montants[l.itemId] = String(l.montant); else draft.autres.push({ nom: l.nom, montant: String(l.montant) }); });
    } else {
      var ag = ''; try { ag = localStorage.getItem(AGENT_KEY) || ''; } catch (e) {}
      draft = { id: null, date: C.todayISO(), agent: ag, montants: {}, autres: [], note: '' };
    }
    modal = { type: 'vente' }; render();
  }
  function openAchat(id) {
    var a = id ? state.achats.find(function (x) { return x.id === id; }) : null;
    if (a) {
      if (a.type === 'investissement') draft = { id: a.id, date: a.date, type: 'investissement', fournisseur: a.fournisseur || '', designation: a.designation || '', montant: String(a.montant || ''), categorieInvest: a.categorieInvest || 'Équipement', note: a.note || '', lignes: [{ articleId: '', qte: '', pu: '' }] };
      else draft = { id: a.id, date: a.date, type: 'achat', fournisseur: a.fournisseur || '', designation: '', montant: '', categorieInvest: 'Équipement', note: a.note || '', lignes: (a.lignes || []).map(function (l) { return { articleId: l.articleId, qte: String(l.qte), pu: String(l.pu) }; }) };
    } else draft = { id: null, date: C.todayISO(), type: 'achat', fournisseur: '', designation: '', montant: '', categorieInvest: 'Équipement', note: '', lignes: [{ articleId: '', qte: '', pu: '' }] };
    modal = { type: 'achat' }; render();
  }
  function openDepense(id) {
    var x = id ? state.depenses.find(function (d) { return d.id === id; }) : null;
    if (x) draft = { id: x.id, date: x.date, categorie: x.categorie || C.CATS_DEPENSES[0], libelle: x.libelle || '', montant: String(x.montant || ''), note: x.note || '' };
    else draft = { id: null, date: C.todayISO(), categorie: C.CATS_DEPENSES[0], libelle: '', montant: '', note: '' };
    modal = { type: 'depense' }; render();
  }
  function openMouvement(articleId) {
    var first = articleId || (state.stockArticles[0] && state.stockArticles[0].id) || '';
    draft = { articleId: first, sens: 'sortie', date: C.todayISO(), qte: '', motif: C.MOTIFS_SORTIE[0], pu: '', note: '' };
    modal = { type: 'mouvement' }; render();
  }

  /* ---------- calculs des brouillons ---------- */
  function draftVenteTotal() { var t = 0; Object.keys(draft.montants).forEach(function (k) { t += C.num(draft.montants[k]); }); draft.autres.forEach(function (a) { t += C.num(a.montant); }); return t; }
  function refreshVenteTotal() { var e = $('venteTotal'); if (e) e.textContent = fcfa(draftVenteTotal()); }
  function ligneAchatTotal(l) { return C.num(l.qte) * C.num(l.pu); }
  function draftAchatTotal() { return draft.lignes.reduce(function (s, l) { return s + ligneAchatTotal(l); }, 0); }
  function refreshAchatTotals() { draft.lignes.forEach(function (l, i) { var e = $('lgTot_' + i); if (e) e.textContent = fcfa(ligneAchatTotal(l)); }); var t = $('achatTotalVal'); if (t) t.textContent = fcfa(draftAchatTotal()); }

  /* ---------- journalisation des modifications ---------- */
  function linesVenteMap(lignes) { var m = {}; (lignes || []).forEach(function (l) { var k = (l.itemId && l.itemId !== 'autre') ? l.itemId : ('nom:' + String(l.nom || '').toLowerCase()); m[k] = { nom: l.nom, montant: C.num(l.montant) }; }); return m; }
  function diffVente(old, neu) {
    var d = [];
    if (old.date !== neu.date) d.push('Date : ' + C.formatDateShort(old.date) + ' → ' + C.formatDateShort(neu.date));
    if ((old.agent || '') !== (neu.agent || '')) d.push('Agent : ' + (old.agent || '—') + ' → ' + (neu.agent || '—'));
    var a = linesVenteMap(old.lignes), b = linesVenteMap(neu.lignes), keys = Object.keys(a).concat(Object.keys(b).filter(function (k) { return !a[k]; }));
    keys.forEach(function (k) {
      if (!a[k]) d.push('Ajout : « ' + b[k].nom + ' » ' + fcfa(b[k].montant));
      else if (!b[k]) d.push('Suppression : « ' + a[k].nom + ' » ' + fcfa(a[k].montant));
      else if (a[k].montant !== b[k].montant) d.push('« ' + b[k].nom + ' » : ' + fcfa(a[k].montant) + ' → ' + fcfa(b[k].montant));
    });
    var ot = C.venteTotal(old), nt = C.venteTotal(neu);
    if (ot !== nt) d.push('Total : ' + fcfa(ot) + ' → ' + fcfa(nt));
    if ((old.note || '') !== (neu.note || '')) d.push('Observation modifiée');
    return d;
  }
  function linesAchatMap(lignes) { var m = {}; (lignes || []).forEach(function (l) { m[l.articleId] = { nom: l.nom, qte: C.num(l.qte), pu: C.num(l.pu) }; }); return m; }
  function diffAchat(old, neu) {
    var d = [];
    var tOld = old.type === 'investissement' ? 'Investissement' : 'Achat', tNeu = neu.type === 'investissement' ? 'Investissement' : 'Achat';
    if (tOld !== tNeu) d.push('Type : ' + tOld + ' → ' + tNeu);
    if (old.date !== neu.date) d.push('Date : ' + C.formatDateShort(old.date) + ' → ' + C.formatDateShort(neu.date));
    if ((old.fournisseur || '') !== (neu.fournisseur || '')) d.push('Fournisseur : ' + (old.fournisseur || '—') + ' → ' + (neu.fournisseur || '—'));
    if (tOld !== tNeu) { d.push('Montant : ' + fcfa(C.achatTotal(old)) + ' → ' + fcfa(C.achatTotal(neu))); }
    else if (tNeu === 'investissement') {
      if ((old.designation || '') !== (neu.designation || '')) d.push('Désignation : ' + (old.designation || '—') + ' → ' + (neu.designation || '—'));
      if (C.num(old.montant) !== C.num(neu.montant)) d.push('Montant : ' + fcfa(old.montant) + ' → ' + fcfa(neu.montant));
      if ((old.categorieInvest || '') !== (neu.categorieInvest || '')) d.push('Nature : ' + (old.categorieInvest || '—') + ' → ' + (neu.categorieInvest || '—'));
    } else {
      var a = linesAchatMap(old.lignes), b = linesAchatMap(neu.lignes), keys = Object.keys(a).concat(Object.keys(b).filter(function (k) { return !a[k]; }));
      keys.forEach(function (k) {
        if (!a[k]) d.push('Ajout : « ' + b[k].nom + ' » ' + b[k].qte + ' × ' + fcfa(b[k].pu));
        else if (!b[k]) d.push('Retrait : « ' + a[k].nom + ' » ' + a[k].qte + ' × ' + fcfa(a[k].pu));
        else { if (a[k].qte !== b[k].qte) d.push('« ' + b[k].nom + ' » : quantité ' + a[k].qte + ' → ' + b[k].qte); if (a[k].pu !== b[k].pu) d.push('« ' + b[k].nom + ' » : prix unitaire ' + fcfa(a[k].pu) + ' → ' + fcfa(b[k].pu)); }
      });
      var ot = C.achatTotal(old), nt = C.achatTotal(neu);
      if (ot !== nt) d.push('Total : ' + fcfa(ot) + ' → ' + fcfa(nt));
    }
    if ((old.note || '') !== (neu.note || '')) d.push('Observation modifiée');
    return d;
  }
  function diffDepense(old, neu) {
    var d = [];
    if (old.date !== neu.date) d.push('Date : ' + C.formatDateShort(old.date) + ' → ' + C.formatDateShort(neu.date));
    if ((old.categorie || '') !== (neu.categorie || '')) d.push('Catégorie : ' + (old.categorie || '—') + ' → ' + (neu.categorie || '—'));
    if ((old.libelle || '') !== (neu.libelle || '')) d.push('Libellé : ' + (old.libelle || '—') + ' → ' + (neu.libelle || '—'));
    if (C.num(old.montant) !== C.num(neu.montant)) d.push('Montant : ' + fcfa(old.montant) + ' → ' + fcfa(neu.montant));
    if ((old.note || '') !== (neu.note || '')) d.push('Observation modifiée');
    return d;
  }

  /* ---------- enregistrement des formulaires ---------- */
  function closeModal() { modal = null; draft = null; render(); }
  function saveVente() {
    var d = draft;
    if (!d.date) return formError('La date est obligatoire.');
    var agent = String(d.agent || '').trim();
    if (!agent) return formError('Indiquez le nom de l\'agent responsable de la vente.');
    var lignes = [];
    state.catalogue.forEach(function (it) { var m = C.num(d.montants[it.id]); if (m > 0) lignes.push({ itemId: it.id, nom: it.nom, cat: it.cat, montant: m }); });
    d.autres.forEach(function (a) { var m = C.num(a.montant); if (m > 0) lignes.push({ itemId: 'autre', nom: String(a.nom || '').trim() || 'Autre recette', cat: 'autre', montant: m }); });
    if (!lignes.length) return formError('Saisissez au moins un montant de vente supérieur à 0.');
    var total = lignes.reduce(function (s, l) { return s + l.montant; }, 0);
    var note = String(d.note || '').trim();
    try { localStorage.setItem(AGENT_KEY, agent); } catch (e) {}
    var stamp2 = nowISO();
    if (d.id) {
      var old = state.ventes.find(function (x) { return x.id === d.id; });
      if (!old) return closeModal();
      var neu = { date: d.date, agent: agent, lignes: lignes, total: total, note: note, updatedAt: stamp2 };
      var changes = diffVente(old, neu);
      if (!changes.length) { closeModal(); toast('Aucune modification.'); return; }
      C.logChange(state, 'ventes', 'modification', 'Vente modifiée du ' + C.formatDateShort(d.date) + ' — ' + agent, changes);
      Object.assign(old, neu);
      closeModal(); save(); toast('Modification de la vente enregistrée.');
    } else {
      var rec = { id: C.uid('v'), date: d.date, agent: agent, lignes: lignes, total: total, note: note, createdAt: stamp2, updatedAt: stamp2 };
      state.ventes.push(rec);
      C.logChange(state, 'ventes', 'ajout', 'Vente du ' + C.formatDateShort(d.date) + ' — ' + agent, ['Montant total : ' + fcfa(total), lignes.length + ' ligne(s) de vente']);
      closeModal(); save(); toast('Vente enregistrée.');
    }
  }

  function saveAchat() {
    var d = draft, stamp2 = nowISO();
    if (!d.date) return formError('La date est obligatoire.');
    var neu;
    if (d.type === 'investissement') {
      var des = String(d.designation || '').trim();
      if (!des) return formError('Indiquez la désignation de l\'investissement.');
      var mont = C.num(d.montant);
      if (!(mont > 0)) return formError('Saisissez un montant d\'investissement supérieur à 0.');
      neu = { date: d.date, type: 'investissement', designation: des, montant: mont, categorieInvest: d.categorieInvest || 'Équipement', fournisseur: String(d.fournisseur || '').trim(), lignes: [], total: mont, note: String(d.note || '').trim(), updatedAt: stamp2 };
    } else {
      var lignes = [];
      for (var i = 0; i < d.lignes.length; i++) {
        var l = d.lignes[i];
        var vide = !l.articleId && !String(l.qte || '').trim() && !String(l.pu || '').trim();
        if (vide) continue;
        if (!l.articleId) return formError('Choisissez l\'article de la ligne ' + (i + 1) + '.');
        var q = C.num(l.qte), pu = C.num(l.pu);
        if (!(q > 0) || Math.floor(q) !== q) return formError('La quantité de la ligne ' + (i + 1) + ' doit être un nombre entier supérieur à 0.');
        if (pu < 0) return formError('Le prix unitaire de la ligne ' + (i + 1) + ' ne peut pas être négatif.');
        lignes.push({ articleId: l.articleId, nom: C.stockNom(state, l.articleId), qte: q, pu: pu });
      }
      if (!lignes.length) return formError('Ajoutez au moins un article acheté.');
      var total = lignes.reduce(function (s, x) { return s + x.qte * x.pu; }, 0);
      neu = { date: d.date, type: 'achat', fournisseur: String(d.fournisseur || '').trim(), lignes: lignes, total: total, note: String(d.note || '').trim(), updatedAt: stamp2 };
    }
    var id = d.id;
    if (id) {
      var old = state.achats.find(function (x) { return x.id === id; });
      if (!old) return closeModal();
      var changes = diffAchat(old, neu);
      if (!changes.length) { closeModal(); toast('Aucune modification.'); return; }
      C.logChange(state, 'achats', 'modification', (neu.type === 'investissement' ? 'Investissement modifié — ' + neu.designation : 'Achat modifié du ' + C.formatDateShort(neu.date)), changes);
      Object.assign(old, neu); delete old.total;
      if (old.type === 'achat') old.total = total; else old.total = neu.total;
    } else {
      id = C.uid('a');
      var rec = Object.assign({ id: id, createdAt: stamp2 }, neu);
      state.achats.push(rec);
      if (neu.type === 'investissement') C.logChange(state, 'achats', 'ajout', 'Investissement — ' + neu.designation, ['Montant : ' + fcfa(neu.montant), 'Nature : ' + neu.categorieInvest]);
      else C.logChange(state, 'achats', 'ajout', 'Achat du ' + C.formatDateShort(neu.date) + ' — ' + neu.lignes.length + ' article(s)', ['Montant total : ' + fcfa(neu.total), 'Articles : ' + neu.lignes.map(function (x) { return x.nom + ' ×' + x.qte; }).slice(0, 5).join(', ') + (neu.lignes.length > 5 ? '…' : '')]);
    }
    /* Mettre à jour les entrées de stock liées à cet achat */
    state.mouvements = state.mouvements.filter(function (m) { return m.refId !== id; });
    if (neu.type === 'achat') neu.lignes.forEach(function (x) { state.mouvements.push({ id: C.uid('m'), date: neu.date, articleId: x.articleId, nom: x.nom, sens: 'entree', qte: x.qte, pu: x.pu, motif: 'Achat fournisseur', refId: id, createdAt: stamp2 }); });
    closeModal(); save(); toast('Achat enregistré.');
  }

  function saveDepense() {
    var d = draft, stamp2 = nowISO();
    if (!d.date) return formError('La date est obligatoire.');
    var lib = String(d.libelle || '').trim();
    if (!lib) return formError('Indiquez le libellé de la dépense.');
    var mont = C.num(d.montant);
    if (!(mont > 0)) return formError('Saisissez un montant supérieur à 0.');
    var neu = { date: d.date, categorie: d.categorie || 'Divers', libelle: lib, montant: mont, note: String(d.note || '').trim(), updatedAt: stamp2 };
    if (d.id) {
      var old = state.depenses.find(function (x) { return x.id === d.id; });
      if (!old) return closeModal();
      var changes = diffDepense(old, neu);
      if (!changes.length) { closeModal(); toast('Aucune modification.'); return; }
      C.logChange(state, 'depenses', 'modification', 'Dépense modifiée : ' + lib, changes);
      Object.assign(old, neu);
      closeModal(); save(); toast('Modification de la dépense enregistrée.');
    } else {
      state.depenses.push(Object.assign({ id: C.uid('d'), createdAt: stamp2 }, neu));
      C.logChange(state, 'depenses', 'ajout', 'Dépense : ' + lib, ['Montant : ' + fcfa(mont), 'Catégorie : ' + neu.categorie]);
      closeModal(); save(); toast('Dépense enregistrée.');
    }
  }

  function saveMouvement() {
    var d = draft, stamp2 = nowISO();
    if (!d.date) return formError('La date est obligatoire.');
    if (!d.articleId) return formError('Choisissez l\'article concerné.');
    var q = C.num(d.qte);
    if (!(q > 0) || Math.floor(q) !== q) return formError('La quantité doit être un nombre entier supérieur à 0.');
    var nom = C.stockNom(state, d.articleId);
    if (d.sens === 'sortie') {
      var info = C.stockInfo(state).find(function (x) { return x.id === d.articleId; });
      var solde = info ? info.solde : 0;
      if (q > solde) return formError('Stock insuffisant : le solde de « ' + nom + ' » est de ' + solde + ' unité(s).');
    }
    var pu = d.sens === 'entree' ? C.num(d.pu) : 0;
    state.mouvements.push({ id: C.uid('m'), date: d.date, articleId: d.articleId, nom: nom, sens: d.sens, qte: q, pu: pu, motif: d.motif || '', note: String(d.note || '').trim(), createdAt: stamp2 });
    C.logChange(state, 'stock', d.sens === 'entree' ? 'ajout' : 'mouvement', 'Stock — ' + (d.sens === 'entree' ? 'entrée' : 'sortie') + ' de ' + q + ' ' + nom, ['Motif : ' + (d.motif || '—'), pu > 0 ? 'Prix unitaire : ' + fcfa(pu) : '', d.note ? 'Observation : ' + d.note : '']);
    closeModal(); save(); toast('Mouvement de stock enregistré.');
  }

  function saveArticle() {
    var nom = String(draft.nom || '').trim();
    if (!nom) return formError('Indiquez le nom de l\'article ou du service.');
    if (state.catalogue.some(function (x) { return x.nom.toLowerCase() === nom.toLowerCase(); })) return formError('Cet article existe déjà dans le catalogue.');
    state.catalogue.push({ id: C.uid('art'), nom: nom, cat: draft.cat || C.CATS[0].id });
    C.logChange(state, 'catalogue', 'ajout', 'Nouveau service au catalogue : ' + nom, ['Catégorie : ' + C.catNom(draft.cat)]);
    closeModal(); save(); toast('Article ajouté au catalogue.');
  }
  function saveStockArticle() {
    var nom = String(draft.nom || '').trim();
    if (!nom) return formError('Indiquez le nom de l\'article.');
    if (state.stockArticles.some(function (x) { return x.nom.toLowerCase() === nom.toLowerCase(); })) return formError('Cet article existe déjà dans le stock.');
    var seuil = Math.max(0, Math.floor(C.num(draft.seuil)));
    state.stockArticles.push({ id: C.uid('stk'), nom: nom, seuil: seuil });
    C.logChange(state, 'catalogue', 'ajout', 'Nouvel article de stock : ' + nom, ['Seuil d\'alerte : ' + seuil + ' unité(s)']);
    closeModal(); save(); toast('Article de stock ajouté.');
  }

  function confirmDel() {
    var m = modal, titre = '', details = [];
    if (m.module === 'ventes') {
      var v = state.ventes.find(function (x) { return x.id === m.id; }); if (!v) return closeModal();
      titre = 'Vente supprimée du ' + C.formatDateShort(v.date) + ' — ' + (v.agent || '');
      details = ['Total : ' + fcfa(C.venteTotal(v)), (v.lignes || []).length + ' ligne(s) : ' + (v.lignes || []).map(function (l) { return l.nom; }).slice(0, 3).join(', ') + ((v.lignes || []).length > 3 ? '…' : '')];
      state.ventes = state.ventes.filter(function (x) { return x.id !== m.id; });
    } else if (m.module === 'achats') {
      var a = state.achats.find(function (x) { return x.id === m.id; }); if (!a) return closeModal();
      if (a.type === 'investissement') { titre = 'Investissement supprimé — ' + (a.designation || ''); details = ['Montant : ' + fcfa(C.achatTotal(a)), 'Nature : ' + (a.categorieInvest || '—')]; }
      else { titre = 'Achat supprimé du ' + C.formatDateShort(a.date) + (a.fournisseur ? ' — ' + a.fournisseur : ''); details = ['Montant : ' + fcfa(C.achatTotal(a)), 'Articles : ' + (a.lignes || []).map(function (l) { return l.nom + ' ×' + l.qte; }).slice(0, 4).join(', ')]; }
      state.achats = state.achats.filter(function (x) { return x.id !== m.id; });
      state.mouvements = state.mouvements.filter(function (x) { return x.refId !== m.id; });
    } else if (m.module === 'depenses') {
      var d = state.depenses.find(function (x) { return x.id === m.id; }); if (!d) return closeModal();
      titre = 'Dépense supprimée : ' + d.libelle;
      details = ['Montant : ' + fcfa(d.montant), 'Catégorie : ' + d.categorie, 'Date : ' + C.formatDateShort(d.date)];
      state.depenses = state.depenses.filter(function (x) { return x.id !== m.id; });
    }
    C.logChange(state, m.module, 'suppression', titre, details);
    modal = null; draft = null; render(); save(); toast('Suppression enregistrée dans le journal.');
  }

  function markRead() {
    syncNow().then(function () { C.markAllRead(state); render(); save(); toast('Journal marqué comme lu.'); });
  }

  /* ---------- événements ---------- */
  function onInput(ev) {
    var el = ev.target;
    if (!el || !el.getAttribute) return;
    if (el.id === 'stockSearch') { filterStock(el.value); return; }
    if (el.id === 'fMonth') { listMonth = el.value || C.monthKey(); render(); return; }
    if (el.id === 'caPeriode') { analysePeriode = el.value || 'tous'; analyseLimit = 12; render(); return; }
    var b = el.getAttribute('data-b');
    if (!b) return;
    if (b === 'agentDef') { try { localStorage.setItem(AGENT_KEY, String(el.value || '').trim()); } catch (e) {} return; }
    if (b === 'seuil') { if (ev.type !== 'change') return; var a = state.stockArticles.find(function (x) { return x.id === el.getAttribute('data-id'); }); if (a) { a.seuil = Math.max(0, Math.floor(C.num(el.value))); el.value = a.seuil; save(); toast('Seuil d\'alerte mis à jour.'); } return; }
    if (!draft || !modal) return;
    var i = Number(el.getAttribute('data-i') || -1);
    if (modal.type === 'vente') {
      if (b === 'vDate') draft.date = el.value;
      else if (b === 'vAgent') draft.agent = el.value;
      else if (b === 'vNote') draft.note = el.value;
      else if (b === 'amt') { draft.montants[el.getAttribute('data-item')] = el.value; refreshVenteTotal(); }
      else if (b === 'autreNom' || b === 'autreMontant') { if (draft.autres[i]) { if (b === 'autreNom') draft.autres[i].nom = el.value; else { draft.autres[i].montant = el.value; refreshVenteTotal(); } } }
    } else if (modal.type === 'achat') {
      if (b === 'aDate') draft.date = el.value;
      else if (b === 'aFou') draft.fournisseur = el.value;
      else if (b === 'aDesignation') draft.designation = el.value;
      else if (b === 'aMontant') draft.montant = el.value;
      else if (b === 'aCategorieInvest') draft.categorieInvest = el.value;
      else if (b === 'aNote') draft.note = el.value;
      else if (b === 'ligneArticle' || b === 'ligneQte' || b === 'lignePu') { var l = draft.lignes[i]; if (l) { if (b === 'ligneArticle') l.articleId = el.value; else if (b === 'ligneQte') l.qte = el.value; else l.pu = el.value; refreshAchatTotals(); } }
    } else if (modal.type === 'depense') {
      if (b === 'dDate') draft.date = el.value; else if (b === 'dCategorie') draft.categorie = el.value; else if (b === 'dLibelle') draft.libelle = el.value; else if (b === 'dMontant') draft.montant = el.value; else if (b === 'dNote') draft.note = el.value;
    } else if (modal.type === 'mouvement') {
      if (b === 'mArticle') draft.articleId = el.value; else if (b === 'mDate') draft.date = el.value; else if (b === 'mQte') draft.qte = el.value; else if (b === 'mMotif') draft.motif = el.value; else if (b === 'mPu') draft.pu = el.value; else if (b === 'mNote') draft.note = el.value;
    } else if (modal.type === 'article') {
      if (b === 'newNom') draft.nom = el.value; else if (b === 'newCat') draft.cat = el.value;
    } else if (modal.type === 'stockarticle') {
      if (b === 'newNom') draft.nom = el.value; else if (b === 'newSeuil') draft.seuil = el.value;
    }
  }
  function filterStock(q) {
    var t = norm(q || '').trim(); var items = document.querySelectorAll('.stock-item');
    for (var i = 0; i < items.length; i++) { items[i].style.display = (!t || items[i].getAttribute('data-nom').indexOf(t) >= 0) ? '' : 'none'; }
  }

  function onClick(ev) {
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'backdrop') { if (ev.target === el) closeModal(); return; }
    if (act === 'nav') { tab = el.getAttribute('data-tab'); modal = null; draft = null; render(); window.scrollTo(0, 0); return; }
    if (act === 'go-journal') { tab = 'journal'; render(); window.scrollTo(0, 0); return; }
    if (act === 'logout') { logout(); return; }
    if (act === 'retry') { save(); return; }
    if (act === 'install') { if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; } return; }
    if (act === 'new-vente') return openVente(null);
    if (act === 'edit-vente') return openVente(el.getAttribute('data-id'));
    if (act === 'new-achat') return openAchat(null);
    if (act === 'edit-achat') return openAchat(el.getAttribute('data-id'));
    if (act === 'new-depense') return openDepense(null);
    if (act === 'edit-depense') return openDepense(el.getAttribute('data-id'));
    if (act === 'new-mouvement') return openMouvement(el.getAttribute('data-article') || null);
    if (act === 'new-article') { draft = { nom: '', cat: C.CATS[0].id }; modal = { type: 'article' }; render(); return; }
    if (act === 'new-stock-article') { draft = { nom: '', seuil: (state.reglages && state.reglages.seuilDefaut) || 5 }; modal = { type: 'stockarticle' }; render(); return; }
    if (act === 'ask-del') { modal = { type: 'confirm', module: el.getAttribute('data-module'), id: el.getAttribute('data-id') }; render(); return; }
    if (act === 'confirm-del') return confirmDel();
    if (act === 'close-modal') return closeModal();
    if (act === 'add-autre') { draft.autres.push({ nom: '', montant: '' }); render(); return; }
    if (act === 'del-autre') { draft.autres.splice(Number(el.getAttribute('data-i')), 1); render(); return; }
    if (act === 'achat-type') { var t = el.getAttribute('data-type'); if (draft.type !== t) { draft.type = t; if (!draft.lignes || !draft.lignes.length) draft.lignes = [{ articleId: '', qte: '', pu: '' }]; render(); } return; }
    if (act === 'add-ligne') { draft.lignes.push({ articleId: '', qte: '', pu: '' }); render(); return; }
    if (act === 'del-ligne') { draft.lignes.splice(Number(el.getAttribute('data-i')), 1); if (!draft.lignes.length) draft.lignes.push({ articleId: '', qte: '', pu: '' }); render(); return; }
    if (act === 'mvt-sens') { var s = el.getAttribute('data-sens'); if (draft.sens !== s) { draft.sens = s; draft.motif = s === 'entree' ? C.MOTIFS_ENTREE[0] : C.MOTIFS_SORTIE[0]; render(); } return; }
    if (act === 'save-vente') return saveVente();
    if (act === 'save-achat') return saveAchat();
    if (act === 'save-depense') return saveDepense();
    if (act === 'save-mouvement') return saveMouvement();
    if (act === 'save-article') return saveArticle();
    if (act === 'save-stockarticle') return saveStockArticle();
    if (act === 'journal-read') return markRead();
    if (act === 'journal-more') { journalLimit += 40; render(); return; }
    if (act === 'analyse-more') { analyseLimit += 20; render(); return; }
    if (act === 'csv') { exportCsv(el.getAttribute('data-kind')); return; }
  }

  /* ---------- démarrage ---------- */
  function boot() {
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onInput);
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; if (!state) renderLogin(); });
    window.addEventListener('appinstalled', function () { deferredPrompt = null; });
    if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); }); }
    var saved = null; try { saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) {}
    if (saved && saved.role === ROLE && saved.dataKey) {
      $('app').innerHTML = '<div class="loading-screen"><img src="../assets/logo.png" alt="Peter Consulting"><div class="spinner"></div><p>Ouverture de l\'espace…</p></div>';
      V.fetchVault().then(function (v) { if (!v || v.v !== 1 || v.app !== 'peter-consulting') throw new Error('non_initialise'); return V.unlockWithDataKey(v, saved.dataKey); }).then(function (u) {
        vault = null; return V.fetchVault().then(function (v) { vault = v; state = C.migrate(u.state); dataKey = u.dataKeyB64; tab = 'bord'; listMonth = C.monthKey(); analysePeriode = 'tous'; analyseLimit = 12; saving = 'saved'; render(); startPolling(); });
      }).catch(function () { try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {} renderLogin(); });
    } else renderLogin();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
