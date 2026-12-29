# Peter Consulting — Imprimerie & Conseil

Application web de gestion du cyber **Peter Consulting** (ventes, achats et investissements, dépenses, stock), avec un **espace gestionnaire** et un **tableau de bord propriétaire** en lecture seule.

## Adresses (GitHub Pages)

- Accueil : https://salomonmountali500.github.io/peter-consulting/
- Espace gestionnaire : https://salomonmountali500.github.io/peter-consulting/gestion/
- Tableau de bord du propriétaire : https://salomonmountali500.github.io/peter-consulting/proprietaire/

## Fonctionnement

- Application installable sur Android/iPhone (manifeste + service worker), fondée sur la même base que l'application du Grand Aigle.
- Les données sont chiffrées (AES-GCM 256, clé dérivée par PBKDF2) et enregistrées dans une ligne dédiée de la base Supabase. Chaque espace possède son propre code.
- Le gérant enregistre au jour le jour le chiffre d'affaires par article ou service (catalogue repris du formulaire Kobo journalier), les achats de marchandises (entrées automatiques en stock), les investissements, les dépenses et les mouvements de stock (31 articles du formulaire Kobo de gestion des stocks).
- Toute création, modification ou suppression du gérant est inscrite dans le **journal des modifications** : le propriétaire voit une pastille « Nouveauté », un compteur non lu et une bannière, puis peut marquer le journal comme lu.
- Synchronisation automatique toutes les 30 secondes et au retour sur l'application.
- **Analyse du chiffre d'affaires (espace propriétaire)** : onglet « Analyse » avec le chiffre d'affaires total depuis l'ouverture, le chiffre d'affaires mois par mois (graphique et détail recettes / sorties / solde, mois en cours inclus), et le classement des articles vendus par chiffre d'affaires (cumul ou mois choisi), avec part des recettes, nombre de jours de vente et badge « Meilleure vente ».
- **Téléchargement CSV (espace propriétaire)** : la base complète (ventes, achats, dépenses, stock en un seul fichier) et un fichier par table (CA par mois, CA par article, ventes par article et par jour, ventes par jour, achats, dépenses, mouvements de stock, état du stock, journal). Fichiers UTF-8 avec BOM, séparateur point-virgule, prêts pour Excel.

## Fichiers

- `index.html` — choix de l'espace
- `gestion/`, `proprietaire/` — pages, manifestes, services workers
- `js/core.js` — catalogue, calculs, journal
- `js/vault.js` — chiffrement et synchronisation Supabase
- `js/app.js` — interface et logique des deux espaces
- `css/app.css` — feuille de style
- `assets/` — logo et icônes

Créé par docteur Salomon – 06 872 42 25.
