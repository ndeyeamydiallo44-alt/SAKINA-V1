/* =========================================================
   SAKINA — services/stock.js
   Stock physique, réservé et disponible ; mouvements
   (entrée, sortie, perte) ; seuils d'alerte.
   Toutes les règles sont appliquées dans une transaction.
   ========================================================= */

const base = require("../db");
const { expirerReservations } = require("./reservations");

function erreurMetier(message, statut) {
  return Object.assign(new Error(message), { statut: statut || 409, metier: true });
}

function maintenant() {
  return new Date().toISOString();
}

// Quantité bloquée par des réservations encore valables (seules les lignes en stock physique comptent)
function quantiteReservee(produitId, taille) {
  const ligne = base.prepare(`
    SELECT COALESCE(SUM(l.quantite), 0) AS total
    FROM lignes_commande l
    JOIN commandes c ON c.numero = l.numero
    WHERE l.produit_id = ? AND l.taille = ? AND l.statut = 'en-stock'
      AND c.statut_paiement != 'payee'
      AND c.statut_commande NOT IN ('annulee', 'expiree')
      AND c.expiration > ?
  `).get(produitId, taille, maintenant());
  return ligne.total;
}

// Une ligne par taille de produit actif, avec les quatre indicateurs
function listerStock() {
  expirerReservations();

  const lignes = base.prepare(`
    SELECT p.id, p.nom, v.taille, v.statut, v.quantite, s.seuil
    FROM produits p
    JOIN variantes v ON v.produit_id = p.id
    LEFT JOIN seuils s ON s.produit_id = p.id AND s.taille = v.taille
    WHERE p.archive = 0
    ORDER BY p.id, v.taille
  `).all();

  return lignes.map(function (l) {
    const physique = l.quantite || 0;
    const reserve = quantiteReservee(l.id, l.taille);
    const disponible = Math.max(0, physique - reserve);
    return {
      produitId: l.id,
      nom: l.nom,
      taille: l.taille,
      statut: l.statut,
      physique: physique,
      reserve: reserve,
      disponible: disponible,
      seuil: l.seuil === undefined ? null : l.seuil,
      alerte: l.seuil !== null && l.seuil !== undefined && disponible <= l.seuil
    };
  });
}

function listerMouvements() {
  return base.prepare(`
    SELECT m.date, m.taille, m.type, m.quantite, m.motif, p.nom
    FROM mouvements_stock m
    LEFT JOIN produits p ON p.id = m.produit_id
    ORDER BY m.id DESC
    LIMIT 30
  `).all();
}

// d : { produitId, taille, type: "entree" | "sortie" | "perte", quantite, motif }
function enregistrerMouvement(d) {
  const produitId = Number(d.produitId);
  const taille = String(d.taille || "");
  const type = d.type;
  const quantite = Number(d.quantite);
  const motif = String(d.motif || "").trim();

  if (!Number.isInteger(produitId)) throw erreurMetier("Choisissez un produit et une taille.", 400);
  if (!["entree", "sortie", "perte"].includes(type)) throw erreurMetier("Type de mouvement invalide.", 400);
  if (!Number.isInteger(quantite) || quantite < 1) {
    throw erreurMetier("La quantité doit être un nombre entier supérieur à 0.", 400);
  }

  const transaction = base.transaction(function () {
    expirerReservations();

    const variante = base.prepare("SELECT * FROM variantes WHERE produit_id = ? AND taille = ?")
      .get(produitId, taille);
    if (!variante) throw erreurMetier("Cette taille n'existe pas.", 404);

    const physique = variante.quantite || 0;

    if (type === "entree") {
      // Une réception rend la taille disponible, même si elle était épuisée ou sur commande
      base.prepare(`
        UPDATE variantes SET quantite = ?, statut = 'en-stock', delai = NULL
        WHERE produit_id = ? AND taille = ?
      `).run(physique + quantite, produitId, taille);
    } else {
      // Une sortie ou une perte ne peut pas toucher les unités réservées
      const disponible = Math.max(0, physique - quantiteReservee(produitId, taille));
      if (quantite > disponible) {
        throw erreurMetier(
          "Impossible : seuls " + disponible + " exemplaire(s) sont disponibles, le reste est réservé."
        );
      }
      const nouvelle = physique - quantite;
      base.prepare("UPDATE variantes SET quantite = ?, statut = ? WHERE produit_id = ? AND taille = ?")
        .run(nouvelle === 0 ? null : nouvelle, nouvelle === 0 ? "epuise" : "en-stock", produitId, taille);
    }

    base.prepare(`
      INSERT INTO mouvements_stock (date, produit_id, taille, type, quantite, motif)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(maintenant(), produitId, taille, type, quantite, motif || null);
  });

  transaction();
  return { statut: "enregistre" };
}

function definirSeuil(d) {
  const produitId = Number(d.produitId);
  const taille = String(d.taille || "");
  const seuil = Number(d.seuil);

  if (!Number.isInteger(produitId) || taille === "") {
    throw erreurMetier("Choisissez un produit et une taille.", 400);
  }
  if (!Number.isInteger(seuil) || seuil < 0) {
    throw erreurMetier("Le seuil doit être un nombre entier positif ou nul.", 400);
  }

  base.prepare(`
    INSERT INTO seuils (produit_id, taille, seuil) VALUES (?, ?, ?)
    ON CONFLICT(produit_id, taille) DO UPDATE SET seuil = excluded.seuil
  `).run(produitId, taille, seuil);

  return { statut: "enregistre" };
}

module.exports = { listerStock, listerMouvements, enregistrerMouvement, definirSeuil, erreurMetier };
