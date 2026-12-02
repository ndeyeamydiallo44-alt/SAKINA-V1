/* =========================================================
   SAKINA — routes/auth.js
   Connexion, déconnexion et vérification de session admin.
   ========================================================= */

const express = require("express");
const base = require("../db");
const securite = require("../securite");

const routeur = express.Router();

// POST /api/auth/connexion : { "motDePasse": "..." } → { token }
routeur.post("/connexion", function (requete, reponse) {
  const motDePasse = typeof requete.body?.motDePasse === "string" ? requete.body.motDePasse : "";
  const admin = base.prepare("SELECT mot_de_passe FROM administrateur WHERE id = 1").get();

  // Même message dans tous les cas d'échec : on ne dit pas ce qui est faux
  if (!motDePasse || !admin || !securite.verifier(motDePasse, admin.mot_de_passe)) {
    return reponse.status(401).json({ erreur: "Mot de passe incorrect." });
  }

  reponse.json({ token: securite.creerSession() });
});

// GET /api/auth/session : vérifie qu'un jeton est encore valide
routeur.get("/session", securite.exigerAdmin, function (requete, reponse) {
  reponse.json({ statut: "connecte" });
});

// POST /api/auth/deconnexion : invalide le jeton envoyé
routeur.post("/deconnexion", securite.exigerAdmin, function (requete, reponse) {
  securite.supprimerSession(requete.tokenAdmin);
  reponse.json({ statut: "deconnecte" });
});

module.exports = routeur;
