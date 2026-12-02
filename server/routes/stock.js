/* =========================================================
   SAKINA — routes/stock.js
   Routes admin du stock. Toutes exigent un jeton valide.
   ========================================================= */

const express = require("express");
const securite = require("../securite");
const stock = require("../services/stock");

const routeur = express.Router();
routeur.use(securite.exigerAdmin);

function repondreErreur(reponse, erreur) {
  if (erreur.metier) return reponse.status(erreur.statut).json({ erreur: erreur.message });
  console.error(erreur);
  reponse.status(500).json({ erreur: "Erreur interne. Réessayez dans un instant." });
}

// GET /api/admin/stock
routeur.get("/", function (requete, reponse) {
  reponse.json(stock.listerStock());
});

// GET /api/admin/stock/mouvements
routeur.get("/mouvements", function (requete, reponse) {
  reponse.json(stock.listerMouvements());
});

// POST /api/admin/stock/mouvements : { produitId, taille, type, quantite, motif }
routeur.post("/mouvements", function (requete, reponse) {
  try {
    reponse.status(201).json(stock.enregistrerMouvement(requete.body || {}));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

// PUT /api/admin/stock/seuil : { produitId, taille, seuil }
routeur.put("/seuil", function (requete, reponse) {
  try {
    reponse.json(stock.definirSeuil(requete.body || {}));
  } catch (erreur) {
    repondreErreur(reponse, erreur);
  }
});

module.exports = routeur;
