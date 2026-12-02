/* =========================================================
   SAKINA — routes/produits.js
   Lecture des produits et de leurs variantes.
   Ces routes ne modifient rien : elles sont publiques,
   donc la boutique peut les appeler directement.
   ========================================================= */

const express = require("express");
const base = require("../db");

const routeur = express.Router();

// Assemble un produit et ses variantes à partir de la base
function produitComplet(ligne) {
  const variantes = base.prepare(`
    SELECT taille, statut, quantite, delai
    FROM variantes
    WHERE produit_id = ?
    ORDER BY taille
  `).all(ligne.id);

  return {
    id: ligne.id,
    nom: ligne.nom,
    reference: ligne.reference,
    categorie: ligne.categorie,
    prix: ligne.prix,
    description: ligne.description,
    photo: ligne.photo,
    nouveaute: ligne.nouveaute,
    archive: !!ligne.archive,
    variantes: variantes.map(function (v) {
      const sortie = { taille: v.taille, statut: v.statut };
      if (v.quantite !== null) sortie.quantite = v.quantite;
      if (v.delai) sortie.delai = v.delai;
      return sortie;
    })
  };
}

// GET /api/produits : tous les produits actifs (non archivés)
routeur.get("/", function (requete, reponse) {
  const lignes = base.prepare(`
    SELECT * FROM produits WHERE archive = 0 ORDER BY nouveaute DESC, id
  `).all();

  reponse.json(lignes.map(produitComplet));
});

// GET /api/produits/:id : un produit précis, s'il n'est pas archivé
routeur.get("/:id", function (requete, reponse) {
  const id = Number(requete.params.id);
  if (!Number.isInteger(id)) {
    return reponse.status(400).json({ erreur: "Identifiant invalide." });
  }

  const ligne = base.prepare("SELECT * FROM produits WHERE id = ? AND archive = 0").get(id);
  if (!ligne) {
    return reponse.status(404).json({ erreur: "Ce produit n'existe pas ou n'est plus disponible." });
  }

  reponse.json(produitComplet(ligne));
});

module.exports = routeur;
