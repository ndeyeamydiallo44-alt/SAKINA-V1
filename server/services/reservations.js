/* =========================================================
   SAKINA — services/reservations.js
   Règles de réservation côté serveur : stock disponible,
   réservation de 2 heures, expiration automatique.
   Chaque création de commande est une transaction :
   tout passe, ou rien n'est écrit.
   ========================================================= */

const crypto = require("crypto");
const base = require("../db");

const DUREE_RESERVATION_MS = 2 * 60 * 60 * 1000;

// Erreur métier : renvoyée telle quelle au client, avec son code HTTP
function erreurMetier(message, statut) {
  return Object.assign(new Error(message), { statut: statut || 409, metier: true });
}

function maintenant() {
  return new Date().toISOString();
}

// Libère les réservations non payées dont le délai de 2 heures est dépassé
function expirerReservations() {
  const expirees = base.prepare(`
    SELECT numero FROM commandes
    WHERE statut_paiement = 'en-attente'
      AND statut_commande NOT IN ('annulee', 'expiree')
      AND expiration <= ?
  `).all(maintenant());

  const marquer = base.prepare("UPDATE commandes SET statut_commande = 'expiree' WHERE numero = ?");
  const tracer = base.prepare("INSERT INTO historique (numero, date, action) VALUES (?, ?, ?)");

  expirees.forEach(function (c) {
    marquer.run(c.numero);
    tracer.run(c.numero, maintenant(), "Réservation expirée");
  });

  return expirees.length;
}

// Quantité bloquée par des réservations encore valables.
// Seules les lignes « en-stock » bloquent le stock physique.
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

function nouveauNumero() {
  const existe = base.prepare("SELECT 1 FROM commandes WHERE numero = ?");
  let numero;
  do {
    numero = "SK-" + String(crypto.randomInt(100000, 1000000));
  } while (existe.get(numero));
  return numero;
}

// donnees : { client: { nom, telephone }, mode, adresse, paiement, instructions, articles: [{ produitId, taille, quantite }] }
function creerCommande(donnees) {
  const transaction = base.transaction(function () {
    expirerReservations();
    
    // Regrouper les lignes identiques : deux fois la même taille = une seule demande
    const demandes = new Map();
    donnees.articles.forEach(function (a) {
      const cle = a.produitId + "|" + a.taille;
      const entree = demandes.get(cle) || { produitId: a.produitId, taille: a.taille, quantite: 0 };
      entree.quantite += a.quantite;
      demandes.set(cle, entree);
    });

    const lignes = [];
    let total = 0;

    demandes.forEach(function (d) {
      const produit = base.prepare("SELECT * FROM produits WHERE id = ? AND archive = 0").get(d.produitId);
      if (!produit) throw erreurMetier("Un article n'est plus disponible dans la boutique.");

      const variante = base.prepare("SELECT * FROM variantes WHERE produit_id = ? AND taille = ?")
        .get(d.produitId, d.taille);
      if (!variante) throw erreurMetier(produit.nom + " : cette taille n'existe pas.");

      if (variante.statut === "epuise") {
        throw erreurMetier(produit.nom + " (taille " + d.taille + ") est épuisé.");
      }

      if (variante.statut === "en-stock") {
        const disponible = variante.quantite - quantiteReservee(d.produitId, d.taille);
        if (d.quantite > disponible) {
          throw erreurMetier(
            "Il ne reste que " + Math.max(0, disponible) + " exemplaire(s) de " +
            produit.nom + " en taille " + d.taille + "."
          );
        }
      }

      // Le prix vient de la base, jamais du navigateur
      const prixUnitaire = variante.prix ?? produit.prix;
      total += prixUnitaire * d.quantite;
      lignes.push({
        produit_id: produit.id,
        nom: produit.nom,
        taille: d.taille,
        prix: prixUnitaire,
        quantite: d.quantite,
        statut: variante.statut
      });
    });

    const date = new Date();
    const numero = nouveauNumero();
    const expiration = new Date(date.getTime() + DUREE_RESERVATION_MS).toISOString();

    base.prepare(`
      INSERT INTO commandes (numero, date, expiration, client_nom, client_tel, mode, adresse, paiement, instructions, total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      numero, date.toISOString(), expiration,
      donnees.client.nom, donnees.client.telephone,
      donnees.mode, donnees.adresse, donnees.paiement, donnees.instructions, total
    );

    const ajouterLigne = base.prepare(`
      INSERT INTO lignes_commande (numero, produit_id, nom, taille, prix, quantite, statut)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    lignes.forEach(function (l) {
      ajouterLigne.run(numero, l.produit_id, l.nom, l.taille, l.prix, l.quantite, l.statut);
    });

    base.prepare("INSERT INTO historique (numero, date, action) VALUES (?, ?, ?)")
      .run(numero, date.toISOString(), "Commande enregistrée");

    require('./messages').envoyer(numero, 'enregistree');
    return { numero: numero, total: total, expiration: expiration };
  });

  return transaction();
}

module.exports = { creerCommande, expirerReservations };


