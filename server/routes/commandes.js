/* =========================================================
   SAKINA — routes/commandes.js
   Créer une commande (réservation de 2 heures) et suivre
   une commande avec son numéro ET son téléphone.
   ========================================================= */

const express = require("express");
const base = require("../db");
const reservations = require("../services/reservations");

const routeur = express.Router();

const MOYENS = ["wave", "orange-money", "virement", "especes"];

function normaliserTelephone(valeur) {
  return String(valeur || "").replace(/\s/g, "").replace(/^\+221/, "");
}

// Vérifie la demande et renvoie des données propres, ou un message d'erreur
function lireDemande(corps) {
  const client = corps.client || {};
  const nom = String(client.nom || "").trim();
  const telephone = normaliserTelephone(client.telephone);
  const mode = corps.mode;
  const adresse = String(corps.adresse || "").trim();
  const paiement = corps.paiement;
  const articles = Array.isArray(corps.articles) ? corps.articles : [];

  if (nom.length < 2) return { erreur: "Indiquez votre nom et prénom." };
  if (!/^\d{9}$/.test(telephone)) return { erreur: "Indiquez un numéro sénégalais valide (9 chiffres)." };
  if (mode !== "retrait" && mode !== "livraison") return { erreur: "Mode de récupération invalide." };
  if (mode === "livraison" && adresse.length < 5) return { erreur: "Indiquez une adresse de livraison." };
  if (!MOYENS.includes(paiement)) return { erreur: "Moyen de paiement invalide." };
  if (articles.length === 0) return { erreur: "Le panier est vide." };

  const valides = articles.every(function (a) {
    return a && Number.isInteger(a.produitId) && typeof a.taille === "string" &&
      Number.isInteger(a.quantite) && a.quantite >= 1;
  });
  if (!valides) return { erreur: "Un article est mal formé." };

  return {
    donnees: {
      client: { nom: nom, telephone: telephone },
      mode: mode,
      adresse: mode === "livraison" ? adresse : null,
      paiement: paiement,
      instructions: String(corps.instructions || "").trim(),
      articles: articles
    }
  };
}

// POST /api/commandes : crée la commande et réserve les quantités 2 heures
routeur.post("/", function (requete, reponse) {
  const lecture = lireDemande(requete.body || {});
  if (lecture.erreur) return reponse.status(400).json({ erreur: lecture.erreur });

  try {
    const resultat = reservations.creerCommande(lecture.donnees);
    reponse.status(201).json(resultat);
  } catch (erreur) {
    if (erreur.metier) return reponse.status(erreur.statut).json({ erreur: erreur.message });
    console.error(erreur);
    reponse.status(500).json({ erreur: "Erreur interne. Réessayez dans un instant." });
  }
});

// GET /api/commandes/suivi?numero=SK-123456&telephone=771234567
routeur.get("/suivi", function (requete, reponse) {
  reservations.expirerReservations();

  const numero = String(requete.query.numero || "").trim().toUpperCase();
  const telephone = normaliserTelephone(requete.query.telephone);

  const commande = base.prepare(
    "SELECT * FROM commandes WHERE numero = ? AND client_tel = ?"
  ).get(numero, telephone);

  // Même message si le numéro ou le téléphone est faux : on ne dit pas lequel
  if (!commande) {
    return reponse.status(404).json({ erreur: "Aucune commande ne correspond à ces informations." });
  }

  const lignes = base.prepare(
    "SELECT nom, taille, quantite, prix, statut FROM lignes_commande WHERE numero = ?"
  ).all(numero);

  const historique = base.prepare(
    "SELECT date, action FROM historique WHERE numero = ? ORDER BY id"
  ).all(numero);

  reponse.json({
    numero: commande.numero,
    date: commande.date,
    expiration: commande.expiration,
    mode: commande.mode,
    statutCommande: commande.statut_commande,
    statutPaiement: commande.statut_paiement,
    total: commande.total,
    montantRecu: commande.montant_recu,
    lignes: lignes,
    historique: historique,
    messages: require('../services/messages').lister(numero)
  });
});

module.exports = routeur;

