/* =========================================================
   SAKINA — db.js
   Connexion à la base SQLite et création des tables.
   Les tables sont créées une seule fois, au premier démarrage.
   ========================================================= */

const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dossier = path.join(__dirname, "database");
fs.mkdirSync(dossier, { recursive: true });

const base = new Database(path.join(dossier, "sakina.db"));

// Active les clés étrangères : une ligne liée à une autre ne peut pas être orpheline
base.pragma("foreign_keys = ON");

base.exec(`
  CREATE TABLE IF NOT EXISTS produits (
    id            INTEGER PRIMARY KEY,
    nom           TEXT NOT NULL,
    reference     TEXT NOT NULL UNIQUE,
    categorie     TEXT NOT NULL,
    prix          INTEGER NOT NULL CHECK (prix >= 0),
    prix_achat    INTEGER CHECK (prix_achat IS NULL OR prix_achat >= 0),
    description   TEXT,
    photo         TEXT,
    nouveaute     INTEGER DEFAULT 0,
    archive       INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS variantes (
    produit_id    INTEGER NOT NULL REFERENCES produits(id) ON DELETE CASCADE,
    taille        TEXT NOT NULL,
    statut        TEXT NOT NULL CHECK (statut IN ('en-stock', 'sur-commande', 'epuise')),
    quantite      INTEGER CHECK (quantite IS NULL OR quantite >= 0),
    delai         TEXT,
    PRIMARY KEY (produit_id, taille)
  );

  CREATE TABLE IF NOT EXISTS commandes (
    numero          TEXT PRIMARY KEY,
    date            TEXT NOT NULL,
    expiration      TEXT NOT NULL,
    client_nom      TEXT NOT NULL,
    client_tel      TEXT NOT NULL,
    mode            TEXT NOT NULL CHECK (mode IN ('retrait', 'livraison')),
    adresse         TEXT,
    paiement        TEXT NOT NULL,
    instructions    TEXT,
    total           INTEGER NOT NULL,
    montant_recu    INTEGER NOT NULL DEFAULT 0,
    statut_paiement TEXT NOT NULL DEFAULT 'en-attente',
    statut_commande TEXT NOT NULL DEFAULT 'enregistree'
  );

  -- Chaque ligne garde le prix et le nom au moment de la vente
  CREATE TABLE IF NOT EXISTS lignes_commande (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    numero        TEXT NOT NULL REFERENCES commandes(numero) ON DELETE CASCADE,
    produit_id    INTEGER NOT NULL,
    nom           TEXT NOT NULL,
    taille        TEXT NOT NULL,
    prix          INTEGER NOT NULL,
    quantite      INTEGER NOT NULL CHECK (quantite > 0),
    statut        TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS historique (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    numero        TEXT NOT NULL REFERENCES commandes(numero) ON DELETE CASCADE,
    date          TEXT NOT NULL,
    action        TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS mouvements_stock (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    date          TEXT NOT NULL,
    produit_id    INTEGER NOT NULL,
    taille        TEXT NOT NULL,
    type          TEXT NOT NULL CHECK (type IN ('entree', 'sortie', 'perte')),
    quantite      INTEGER NOT NULL CHECK (quantite > 0),
    motif         TEXT
  );

  CREATE TABLE IF NOT EXISTS depenses (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    date          TEXT NOT NULL,
    categorie     TEXT NOT NULL,
    montant       INTEGER NOT NULL CHECK (montant > 0),
    libelle       TEXT
  );

  CREATE TABLE IF NOT EXISTS approvisionnements (
    id            TEXT PRIMARY KEY,
    produit_id    INTEGER NOT NULL,
    taille        TEXT NOT NULL,
    fournisseur   TEXT NOT NULL,
    quantite      INTEGER NOT NULL CHECK (quantite > 0),
    recu          INTEGER NOT NULL DEFAULT 0 CHECK (recu >= 0),
    cout_estime   INTEGER,
    delai_jours   INTEGER NOT NULL,
    date_creation TEXT NOT NULL,
    date_commande TEXT,
    statut        TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS seuils (
    produit_id    INTEGER NOT NULL,
    taille        TEXT NOT NULL,
    seuil         INTEGER NOT NULL CHECK (seuil >= 0),
    PRIMARY KEY (produit_id, taille)
  );

  CREATE TABLE IF NOT EXISTS administrateur (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    mot_de_passe  TEXT NOT NULL
  );
`);

module.exports = base;

// Migration : ajoute le prix par taille si la base existe déjà
const colonnesVariantes = base.prepare("PRAGMA table_info(variantes)").all().map(c => c.name);
if (!colonnesVariantes.includes("prix")) {
  base.exec("ALTER TABLE variantes ADD COLUMN prix INTEGER CHECK (prix IS NULL OR prix >= 0)");
}

// Historique des approvisionnements
base.exec(`
  CREATE TABLE IF NOT EXISTS historique_appro (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    appro_id  TEXT NOT NULL REFERENCES approvisionnements(id) ON DELETE CASCADE,
    date      TEXT NOT NULL,
    action    TEXT NOT NULL
  );
`);

// Messages envoyés au client, lisibles sur sa page de suivi
base.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    numero      TEXT NOT NULL REFERENCES commandes(numero) ON DELETE CASCADE,
    date        TEXT NOT NULL,
    type        TEXT NOT NULL,
    texte       TEXT NOT NULL,
    lu          INTEGER NOT NULL DEFAULT 0
  );
`);
