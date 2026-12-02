/* =========================================================
   SAKINA — routes/admin-produits.js
   Routes admin du catalogue. Toutes exigent un jeton valide.
   ========================================================= */

const express = require("express");
const securite = require("../securite");
const produits = require("../services/produits");

const routeur = express.Router();
routeur.use(securite.exigerAdmin);

function repondreErreur(reponse, erreur) {
  if (erreur.metier) return reponse.status(erreur.statut).json({ erreur: erreur.message });
  console.error(erreur);
  reponse.status(500).json({ erreur: "Erreur interne. Réessayez dans un instant." });
}

function identifiant(requete) {
  const id = Number(requete.params.id);
  return Number.isInteger(id) ? id : null;
}

routeur.get("/", function (requete, reponse) {
  reponse.json(produits.listerTous());
});

routeur.get("/:id", function (requete, reponse) {
  const id = identifiant(requete);
  const produit = id === null ? null : produits.lire(id);
  if (!produit) return reponse.status(404).json({ erreur: "Ce produit n'existe pas." });
  reponse.json(produit);
});

routeur.post("/", function (requete, reponse) {
  try {
    reponse.status(201).json(produits.creer(requete.body || {}));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

routeur.put("/:id", function (requete, reponse) {
  const id = identifiant(requete);
  if (id === null) return reponse.status(400).json({ erreur: "Identifiant invalide." });
  try {
    reponse.json(produits.modifier(id, requete.body || {}));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

// POST /api/admin/produits/:id/tailles : ajoute une taille à un produit existant
routeur.post("/:id/tailles", function (requete, reponse) {
  const id = identifiant(requete);
  if (id === null) return reponse.status(400).json({ erreur: "Identifiant invalide." });
  try {
    reponse.status(201).json(produits.ajouterTaille(id, requete.body || {}));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

module.exports = routeur;
