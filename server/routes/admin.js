/* =========================================================
   SAKINA — routes/admin.js
   Actions réservées à l'administratrice : liste et fiche des
   commandes, paiement, avancement, annulation.
   Toutes les routes exigent un jeton valide.
   ========================================================= */

const express = require("express");
const base = require("../db");
const securite = require("../securite");
const paiements = require("../services/paiements");
const { expirerReservations } = require("../services/reservations");

const routeur = express.Router();
routeur.use(securite.exigerAdmin);

const ORDRE = ["enregistree", "acceptee", "en-preparation", "prete", "expediee", "livree"];
const TERMINEES = ["livree", "annulee", "expiree"];
const APRES_PAIEMENT = ["en-preparation", "prete", "expediee", "livree"];
const LIBELLES = {
  "enregistree": "Enregistrée",
  "acceptee": "Acceptée",
  "en-preparation": "En préparation",
  "prete": "Prête",
  "expediee": "Expédiée",
  "livree": "Livrée ou récupérée",
  "annulee": "Annulée",
  "expiree": "Expirée"
};

function erreurMetier(message, statut) {
  return Object.assign(new Error(message), { statut: statut || 409, metier: true });
}
// Étape suivante. Pour un retrait, « expediee » est sautée.
function etapeSuivante(c) {
  if (TERMINEES.includes(c.statut_commande)) return null;
  const i = ORDRE.indexOf(c.statut_commande);
  if (i < 0 || i === ORDRE.length - 1) return null;
  let suivante = ORDRE[i + 1];
  if (suivante === "expediee" && c.mode !== "livraison") suivante = "livree";
  return suivante;
}
function tracer(numero, action) {
  base.prepare("INSERT INTO historique (numero, date, action) VALUES (?, ?, ?)")
    .run(numero, new Date().toISOString(), action);

  const correspondances = {
    "Étape : Acceptée": "acceptee",
    "Étape : En préparation": "preparation",
    "Étape : Prête": "prete",
    "Étape : Expédiée": "expediee",
    "Étape : Livrée ou récupérée": "livree",
    "Commande annulée": "annulee"
  };
  if (correspondances[action]) require("../services/messages").envoyer(numero, correspondances[action]);
}

// Transforme une ligne de la base en données pour l'interface
function formater(c) {
  const lignes = base.prepare(
    "SELECT nom, taille, quantite, prix, statut FROM lignes_commande WHERE numero = ?"
  ).all(c.numero);
  const historique = base.prepare(
    "SELECT date, action FROM historique WHERE numero = ? ORDER BY id"
  ).all(c.numero);

  const terminee = TERMINEES.includes(c.statut_commande);
  const payee = c.statut_paiement === "payee";

  return {
    numero: c.numero,
    date: c.date,
    expiration: c.expiration,
    mode: c.mode,
    adresse: c.adresse,
    instructions: c.instructions,
    client: { nom: c.client_nom, telephone: c.client_tel },
    total: c.total,
    montantRecu: c.montant_recu,
    statutCommande: c.statut_commande,
    statutPaiement: c.statut_paiement,
    libelleStatut: LIBELLES[c.statut_commande] || c.statut_commande,
    prochaineEtape: etapeSuivante(c),
    peutPayer: !payee && !terminee,
    peutAnnuler: !payee && !terminee,
    lignes: lignes,
    historique: historique
  };
}

function avancer(c) {
  if (c.statut_commande === "expiree") {
    throw erreurMetier("Réservation expirée : cette commande ne peut plus avancer.");
  }
  const suivante = etapeSuivante(c);
  if (!suivante) throw erreurMetier("Cette commande n'a plus d'étape suivante.");
  if (APRES_PAIEMENT.includes(suivante) && c.statut_paiement !== "payee") {
    throw erreurMetier("Confirmez d'abord le paiement.");
  }
  base.prepare("UPDATE commandes SET statut_commande = ? WHERE numero = ?").run(suivante, c.numero);
  tracer(c.numero, "Étape : " + LIBELLES[suivante]);
}

function annuler(c) {
  if (c.statut_paiement === "payee") {
    throw erreurMetier("Une commande payée ne peut pas être annulée ici.");
  }
  if (TERMINEES.includes(c.statut_commande)) {
    throw erreurMetier("Cette commande ne peut plus être annulée.");
  }
  base.prepare("UPDATE commandes SET statut_commande = 'annulee' WHERE numero = ?").run(c.numero);
  tracer(c.numero, "Commande annulée");
}

// GET /api/admin/commandes : toutes les commandes, les plus récentes d'abord
routeur.get("/commandes", function (requete, reponse) {
  expirerReservations();
  const liste = base.prepare("SELECT * FROM commandes ORDER BY date DESC").all();
  reponse.json(liste.map(formater));
});

// GET /api/admin/commandes/:numero : une commande précise
routeur.get("/commandes/:numero", function (requete, reponse) {
  expirerReservations();
  const c = base.prepare("SELECT * FROM commandes WHERE numero = ?")
    .get(requete.params.numero.toUpperCase());
  if (!c) return reponse.status(404).json({ erreur: "Cette commande n'existe pas." });
  reponse.json(formater(c));
});

// POST /api/admin/commandes/:numero/action : { "action": "paiement" | "avancer" | "annuler" }
routeur.post("/commandes/:numero/action", function (requete, reponse) {
  const numero = requete.params.numero.toUpperCase();
  const action = requete.body && requete.body.action;

  try {
    expirerReservations();

    if (action === "paiement") {
      paiements.confirmerPaiement(numero);
    } else {
      const c = base.prepare("SELECT * FROM commandes WHERE numero = ?").get(numero);
      if (!c) return reponse.status(404).json({ erreur: "Cette commande n'existe pas." });

      if (action === "avancer") avancer(c);
      else if (action === "annuler") annuler(c);
      else return reponse.status(400).json({ erreur: "Action inconnue." });
    }

    const majour = base.prepare("SELECT * FROM commandes WHERE numero = ?").get(numero);
    reponse.json(formater(majour));
  } catch (erreur) {
    if (erreur.metier) return reponse.status(erreur.statut).json({ erreur: erreur.message });
    console.error(erreur);
    reponse.status(500).json({ erreur: "Erreur interne. Réessayez dans un instant." });
  }
});

module.exports = routeur;
