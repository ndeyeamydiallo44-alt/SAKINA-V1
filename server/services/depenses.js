/* =========================================================
   SAKINA — services/depenses.js
   Dépenses enregistrées sur le serveur. Les catégories sont
   validées ici, et la distinction « exploitation » / « achat
   de marchandises » est décidée par le serveur.
   ========================================================= */

const base = require("../db");

const CATEGORIES = {
  "achat-marchandises": { libelle: "Achats de marchandises", exploitation: false },
  "transport": { libelle: "Transport", exploitation: true },
  "livraison": { libelle: "Livraison", exploitation: true },
  "emballage": { libelle: "Emballages", exploitation: true },
  "communication": { libelle: "Communication et publicité", exploitation: true },
  "frais-paiement": { libelle: "Frais de paiement", exploitation: true },
  "autres": { libelle: "Autres dépenses", exploitation: true }
};

function erreurMetier(message, statut) {
  return Object.assign(new Error(message), { statut: statut || 400, metier: true });
}

function lister() {
  return base.prepare("SELECT * FROM depenses ORDER BY date DESC, id DESC").all().map(function (d) {
    const cat = CATEGORIES[d.categorie] || { libelle: d.categorie, exploitation: true };
    return {
      id: d.id,
      date: d.date,
      categorie: d.categorie,
      libelle: cat.libelle,
      exploitation: cat.exploitation,
      montant: d.montant,
      description: d.libelle || ""
    };
  });
}

function creer(d) {
  const categorie = String(d.categorie || "");
  const montant = Number(d.montant);
  const date = String(d.date || "");
  const description = String(d.description || "").trim();

  if (!CATEGORIES[categorie]) throw erreurMetier("Catégorie de dépense inconnue.");
  if (!Number.isInteger(montant) || montant < 1) {
    throw erreurMetier("Le montant doit être un nombre entier supérieur à 0.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw erreurMetier("La date est invalide.");

  base.prepare(
    "INSERT INTO depenses (date, categorie, montant, libelle) VALUES (?, ?, ?, ?)"
  ).run(date, categorie, montant, description || null);

  return { statut: "enregistree" };
}

function supprimer(id) {
  const resultat = base.prepare("DELETE FROM depenses WHERE id = ?").run(id);
  if (resultat.changes === 0) throw erreurMetier("Cette dépense n'existe pas.", 404);
  return { statut: "supprimee" };
}

// Résultat commercial complet, calculé sur le serveur
function resultat() {
  const commandes = base.prepare("SELECT total, montant_recu, statut_paiement, statut_commande FROM commandes").all();
  const lignes = base.prepare(`
    SELECT l.quantite, l.prix, l.produit_id
    FROM lignes_commande l
    JOIN commandes c ON c.numero = l.numero
    WHERE c.statut_paiement = 'payee'
  `).all();

  const payees = commandes.filter(c => c.statut_paiement === "payee");
  const actives = commandes.filter(c => c.statut_commande !== "annulee" && c.statut_commande !== "expiree");

  const caVentes = payees.reduce((s, c) => s + c.total, 0);
  const encaisse = commandes.reduce((s, c) => s + (c.montant_recu || 0), 0);
  const aRecevoir = actives.reduce((s, c) => s + (c.total - (c.montant_recu || 0)), 0);

  // Coût des articles vendus : prix d'achat enregistré du produit, lu sur le serveur
  let coutVentes = 0;
  let lignesSansPrixAchat = 0;
  lignes.forEach(function (l) {
    const p = base.prepare("SELECT prix_achat FROM produits WHERE id = ?").get(l.produit_id);
    if (!p || p.prix_achat === null) {
      lignesSansPrixAchat++;
      return;
    }
    coutVentes += p.prix_achat * l.quantite;
  });

  const depenses = lister();
  const achats = depenses.filter(d => !d.exploitation).reduce((s, d) => s + d.montant, 0);
  const depensesExploitation = depenses.filter(d => d.exploitation).reduce((s, d) => s + d.montant, 0);
  const beneficeBrut = caVentes - coutVentes;

  return {
    caVentes: caVentes,
    encaisse: encaisse,
    aRecevoir: aRecevoir,
    coutVentes: coutVentes,
    lignesSansPrixAchat: lignesSansPrixAchat,
    achats: achats,
    depensesExploitation: depensesExploitation,
    beneficeBrut: beneficeBrut,
    beneficeNet: beneficeBrut - depensesExploitation
  };
}

module.exports = { lister, creer, supprimer, resultat, CATEGORIES, erreurMetier };
