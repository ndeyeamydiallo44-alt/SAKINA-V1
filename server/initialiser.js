/* =========================================================
   SAKINA — initialiser.js
   Crée la base et insère les produits de départ.
   À lancer une seule fois : node server\initialiser.js
   ========================================================= */

const base = require("./db");
const fs = require("fs");
const path = require("path");

// Lit donnees.js sans le modifier : on en extrait le tableau produits
const source = fs.readFileSync(path.join(__dirname, "..", "public", "js", "donnees.js"), "utf8");
const produits = new Function(source + "; return produits;")();

const insererProduit = base.prepare(`
  INSERT OR IGNORE INTO produits (id, nom, reference, categorie, prix, description, nouveaute)
  VALUES (@id, @nom, @reference, @categorie, @prix, @description, @nouveaute)
`);

const insererVariante = base.prepare(`
  INSERT OR IGNORE INTO variantes (produit_id, taille, statut, quantite, delai)
  VALUES (@produit_id, @taille, @statut, @quantite, @delai)
`);

const transaction = base.transaction(function (liste) {
  liste.forEach(function (p) {
    insererProduit.run({
      id: p.id,
      nom: p.nom,
      reference: p.reference,
      categorie: p.categorie,
      prix: p.prix,
      description: p.description || null,
      nouveaute: p.nouveaute || 0
    });
    p.variantes.forEach(function (v) {
      insererVariante.run({
        produit_id: p.id,
        taille: v.taille,
        statut: v.statut,
        quantite: v.quantite === undefined ? null : v.quantite,
        delai: v.delai || null
      });
    });
  });
});

transaction(produits);

// Mot de passe administrateur : provisoire, à changer depuis la page Paramètres
base.prepare("INSERT OR IGNORE INTO administrateur (id, mot_de_passe) VALUES (1, ?)").run("sakina2026");

console.log("Base initialisée : " + produits.length + " produit(s) importé(s).");
