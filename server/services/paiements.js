/* =========================================================
   SAKINA — services/paiements.js
   Confirmation d'un paiement côté serveur. Les unités
   réservées sortent du stock physique, la commande passe
   en « payée ». Une seule transaction : tout ou rien.
   ========================================================= */

const base = require("../db");
const { expirerReservations } = require("./reservations");

function erreurMetier(message, statut) {
  return Object.assign(new Error(message), { statut: statut || 409, metier: true });
}

function maintenant() {
  return new Date().toISOString();
}

function confirmerPaiement(numero) {
  const transaction = base.transaction(function () {
    // Une réservation expirée ne peut pas être payée : elle doit être refaite
    expirerReservations();

    const commande = base.prepare("SELECT * FROM commandes WHERE numero = ?").get(numero);
    if (!commande) throw erreurMetier("Cette commande n'existe pas.", 404);

    if (commande.statut_paiement === "payee") {
      throw erreurMetier("Ce paiement est déjà confirmé.");
    }
    if (commande.statut_commande === "annulee" || commande.statut_commande === "expiree") {
      throw erreurMetier("Commande annulée ou expirée : le paiement ne peut pas être confirmé.");
    }

    const lignes = base.prepare("SELECT * FROM lignes_commande WHERE numero = ?").all(numero);

    const lireVariante = base.prepare("SELECT * FROM variantes WHERE produit_id = ? AND taille = ?");
    const majVariante = base.prepare(
      "UPDATE variantes SET quantite = ?, statut = ? WHERE produit_id = ? AND taille = ?"
    );
    const tracerMouvement = base.prepare(`
      INSERT INTO mouvements_stock (date, produit_id, taille, type, quantite, motif)
      VALUES (?, ?, ?, 'sortie', ?, ?)
    `);

    lignes.forEach(function (l) {
      // Seules les lignes en stock physique sortent de l'entrepôt
      if (l.statut !== "en-stock") return;

      const variante = lireVariante.get(l.produit_id, l.taille);
      if (!variante || variante.quantite === null) {
        throw erreurMetier(l.nom + " (taille " + l.taille + ") : stock introuvable.", 409);
      }
      if (variante.quantite < l.quantite) {
        throw erreurMetier(
          l.nom + " (taille " + l.taille + ") : stock physique insuffisant, vérifiez les mouvements."
        );
      }

      const nouvelle = variante.quantite - l.quantite;
      majVariante.run(
        nouvelle === 0 ? null : nouvelle,
        nouvelle === 0 ? "epuise" : "en-stock",
        l.produit_id,
        l.taille
      );

      tracerMouvement.run(maintenant(), l.produit_id, l.taille, l.quantite, "Vente " + numero);
    });

    base.prepare(`
      UPDATE commandes SET statut_paiement = 'payee', montant_recu = total WHERE numero = ?
    `).run(numero);

    base.prepare("INSERT INTO historique (numero, date, action) VALUES (?, ?, ?)")
      .run(numero, maintenant(), "Paiement confirmé par l'administratrice");

    require('./messages').envoyer(numero, 'paiement');
    return { numero: numero, statutPaiement: 'payee', montantRecu: commande.total };
  });

  return transaction();
}

module.exports = { confirmerPaiement };

