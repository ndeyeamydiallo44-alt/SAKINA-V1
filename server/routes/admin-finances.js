/* =========================================================
   SAKINA — routes/admin-finances.js
   Dépenses et résultat commercial. Toutes exigent un jeton.
   ========================================================= */

const express = require("express");
const securite = require("../securite");
const depenses = require("../services/depenses");

const routeur = express.Router();
routeur.use(securite.exigerAdmin);

function repondreErreur(reponse, erreur) {
  if (erreur.metier) return reponse.status(erreur.statut).json({ erreur: erreur.message });
  console.error(erreur);
  reponse.status(500).json({ erreur: "Erreur interne. Réessayez dans un instant." });
}

routeur.get("/resultat", function (requete, reponse) {
  reponse.json(depenses.resultat());
});

routeur.get("/depenses", function (requete, reponse) {
  reponse.json(depenses.lister());
});

routeur.post("/depenses", function (requete, reponse) {
  try {
    reponse.status(201).json(depenses.creer(requete.body || {}));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

routeur.delete("/depenses/:id", function (requete, reponse) {
  try {
    reponse.json(depenses.supprimer(Number(requete.params.id)));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

module.exports = routeur;
