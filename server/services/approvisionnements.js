/* =========================================================
   SAKINA — services/approvisionnements.js
   Demandes aux fournisseurs : créer, passer commande,
   recevoir (partiel ou total), annuler. La réception
   ajoute le stock physique dans une seule transaction.
   ========================================================= */

const base = require("../db");

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

function erreurMetier(message, statut) {
  return Object.assign(new Error(message), { statut: statut || 409, metier: true });
}

function maintenant() {
  return new Date().toISOString();
}

function tracer(id, action) {
  base.prepare("INSERT INTO historique_appro (appro_id, date, action) VALUES (?, ?, ?)")
    .run(id, maintenant(), action);
}

// En retard : commandée, pas totalement reçue, et le délai annoncé est dépassé
function estEnRetard(a) {
  if (!["commande", "partiel"].includes(a.statut)) return false;
  if (!a.date_commande) return false;
  return Date.now() > new Date(a.date_commande).getTime() + a.delai_jours * MS_PAR_JOUR;
}

function formater(a) {
  const historique = base.prepare(
    "SELECT date, action FROM historique_appro WHERE appro_id = ? ORDER BY id"
  ).all(a.id);

  return {
    id: a.id,
    produitId: a.produit_id,
    taille: a.taille,
    fournisseur: a.fournisseur,
    quantite: a.quantite,
    recu: a.recu,
    reste: a.quantite - a.recu,
    coutEstime: a.cout_estime,
    delaiJours: a.delai_jours,
    dateCreation: a.date_creation,
    dateCommande: a.date_commande,
    statut: estEnRetard(a) ? "retarde" : a.statut,
    historique: historique
  };
}

function prochainNumero() {
  const dernier = base.prepare("SELECT id FROM approvisionnements ORDER BY id DESC LIMIT 1").get();
  const n = dernier ? Number(dernier.id.replace("AP-", "")) + 1 : 1;
  return "AP-" + String(n).padStart(3, "0");
}

function lister() {
  return base.prepare("SELECT * FROM approvisionnements ORDER BY id DESC").all().map(formater);
}

function trouver(id) {
  const a = base.prepare("SELECT * FROM approvisionnements WHERE id = ?").get(id);
  if (!a) throw erreurMetier("Cette demande n'existe pas.", 404);
  return a;
}

// d : { produitId, taille, fournisseur, quantite, coutEstime, delaiJours }
function creer(d) {
  const produitId = Number(d.produitId);
  const taille = String(d.taille || "");
  const fournisseur = String(d.fournisseur || "").trim();
  const quantite = Number(d.quantite);
  const delaiJours = Number(d.delaiJours);
  const coutEstime = d.coutEstime === null || d.coutEstime === undefined || d.coutEstime === ""
    ? null
    : Number(d.coutEstime);

  if (!base.prepare("SELECT 1 FROM variantes WHERE produit_id = ? AND taille = ?").get(produitId, taille)) {
    throw erreurMetier("Choisissez un produit et une taille existants.", 400);
  }
  if (fournisseur.length < 2) throw erreurMetier("Indiquez le fournisseur.", 400);
  if (!Number.isInteger(quantite) || quantite < 1) {
    throw erreurMetier("La quantité doit être un entier supérieur à 0.", 400);
  }
  if (!Number.isInteger(delaiJours) || delaiJours < 1) {
    throw erreurMetier("Indiquez un délai d'au moins 1 jour.", 400);
  }
  if (coutEstime !== null && (!Number.isInteger(coutEstime) || coutEstime < 0)) {
    throw erreurMetier("Le coût estimé doit être un nombre entier positif.", 400);
  }

  const id = prochainNumero();
  base.prepare(`
    INSERT INTO approvisionnements (id, produit_id, taille, fournisseur, quantite, recu, cout_estime, delai_jours, date_creation, date_commande, statut)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, 'a-commander')
  `).run(id, produitId, taille, fournisseur, quantite, coutEstime, delaiJours, maintenant());

  tracer(id, "Demande créée");
  return formater(trouver(id));
}

function passerCommande(id) {
  const a = trouver(id);
  if (a.statut !== "a-commander") throw erreurMetier("Cette demande a déjà été passée au fournisseur.");

  base.prepare("UPDATE approvisionnements SET statut = 'commande', date_commande = ? WHERE id = ?")
    .run(maintenant(), id);
  tracer(id, "Commande passée au fournisseur");
  return formater(trouver(id));
}

function annuler(id) {
  const a = trouver(id);
  if (a.statut === "recu") throw erreurMetier("Une demande entièrement reçue ne peut pas être annulée.");
  if (a.recu > 0) throw erreurMetier("Des quantités ont déjà été reçues : l'annulation n'est plus possible.");

  base.prepare("UPDATE approvisionnements SET statut = 'annule' WHERE id = ?").run(id);
  tracer(id, "Demande annulée");
  return formater(trouver(id));
}

// Réception : le stock physique augmente ici, et seulement ici
function recevoir(id, quantiteRecue) {
  const transaction = base.transaction(function () {
    const a = trouver(id);
    const reste = a.quantite - a.recu;

    if (!["commande", "partiel"].includes(a.statut) && !estEnRetard(a)) {
      throw erreurMetier("Cette demande ne peut pas encore recevoir de marchandise.");
    }
    if (!Number.isInteger(quantiteRecue) || quantiteRecue < 1) {
      throw erreurMetier("La quantité reçue doit être un entier supérieur à 0.", 400);
    }
    if (quantiteRecue > reste) {
      throw erreurMetier("Il reste " + reste + " exemplaire(s) à recevoir pour cette demande.");
    }

    const variante = base.prepare("SELECT * FROM variantes WHERE produit_id = ? AND taille = ?")
      .get(a.produit_id, a.taille);
    if (!variante) throw erreurMetier("Cette taille n'existe plus dans le catalogue.", 404);

    base.prepare(`
      UPDATE variantes SET quantite = ?, statut = 'en-stock', delai = NULL
      WHERE produit_id = ? AND taille = ?
    `).run((variante.quantite || 0) + quantiteRecue, a.produit_id, a.taille);

    base.prepare(`
      INSERT INTO mouvements_stock (date, produit_id, taille, type, quantite, motif)
      VALUES (?, ?, ?, 'entree', ?, ?)
    `).run(maintenant(), a.produit_id, a.taille, quantiteRecue, "Réception fournisseur : " + a.fournisseur);

    const nouveauRecu = a.recu + quantiteRecue;
    const nouveauStatut = nouveauRecu === a.quantite ? "recu" : "partiel";
    base.prepare("UPDATE approvisionnements SET recu = ?, statut = ? WHERE id = ?")
      .run(nouveauRecu, nouveauStatut, id);

    tracer(id, "Réception de " + quantiteRecue + " exemplaire(s)");
    return formater(trouver(id));
  });

  return transaction();
}

module.exports = { lister, creer, passerCommande, annuler, recevoir };
