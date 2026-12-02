/* =========================================================
   SAKINA — routes/admin-approvisionnements.js
   Demandes aux fournisseurs. Toutes exigent un jeton.
   ========================================================= */

const express = require("express");
const securite = require("../securite");
const appro = require("../services/approvisionnements");

const routeur = express.Router();
routeur.use(securite.exigerAdmin);

function repondreErreur(reponse, erreur) {
  if (erreur.metier) return reponse.status(erreur.statut).json({ erreur: erreur.message });
  console.error(erreur);
  reponse.status(500).json({ erreur: "Erreur interne. Réessayez dans un instant." });
}

routeur.get("/", function (requete, reponse) {
  reponse.json(appro.lister());
});

routeur.post("/", function (requete, reponse) {
  try {
    reponse.status(201).json(appro.creer(requete.body || {}));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

// POST /api/admin/approvisionnements/:id/action : { "action": "commander" | "recevoir" | "annuler", "quantite": n }
routeur.post("/:id/action", function (requete, reponse) {
  const id = requete.params.id.toUpperCase();
  const corps = requete.body || {};
  try {
    if (corps.action === "commander") return reponse.json(appro.passerCommande(id));
    if (corps.action === "annuler") return reponse.json(appro.annuler(id));
    if (corps.action === "recevoir") return reponse.json(appro.recevoir(id, Number(corps.quantite)));
    reponse.status(400).json({ erreur: "Action inconnue." });
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

module.exports = routeur;
