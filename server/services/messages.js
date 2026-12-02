/* =========================================================
   SAKINA — services/messages.js
   Messages au client, créés par le serveur à chaque événement
   de commande. Le client les lit sur sa page de suivi.
   ========================================================= */

const base = require("../db");

// Textes des messages selon le type d'événement
const MODELES = {
  "enregistree": "Votre commande {numero} est enregistrée. Réglez-la dans les 2 heures pour garder vos articles.",
  "acceptee": "Votre commande {numero} a été acceptée.",
  "paiement": "Votre paiement pour la commande {numero} est confirmé. Merci !",
  "preparation": "Votre commande {numero} est en préparation.",
  "prete": "Votre commande {numero} est prête.",
  "expediee": "Votre commande {numero} est expédiée.",
  "livree": "Votre commande {numero} est livrée ou récupérée. Merci de votre confiance !",
  "annulee": "Votre commande {numero} a été annulée.",
  "expiree": "Votre réservation {numero} a expiré faute de paiement. Les articles sont de nouveau disponibles.",
  "disponibilite": "Mise à jour : {produit} taille {taille} est de nouveau disponible."
};

function maintenant() {
  return new Date().toISOString();
}

// Ajoute un message pour une commande
function envoyer(numero, type, remplacements) {
  let texte = MODELES[type] || "";
  Object.keys(remplacements || {}).forEach(function (cle) {
    texte = texte.replace("{" + cle + "}", remplacements[cle]);
  });
  texte = texte.replace("{numero}", numero);

  base.prepare("INSERT INTO messages (numero, date, type, texte) VALUES (?, ?, ?, ?)")
    .run(numero, maintenant(), type, texte);
}

// Messages d'une commande, les plus récents en dernier
function lister(numero) {
  return base.prepare(
    "SELECT id, date, type, texte FROM messages WHERE numero = ? ORDER BY id"
  ).all(numero);
}

module.exports = { envoyer, lister };
