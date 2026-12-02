/* =========================================================
   SAKINA — tableau.js
   Tableau de bord : indicateurs et dernières commandes,
   calculés à partir des commandes du serveur.
   ========================================================= */

function estActive(c) {
  return c.statutCommande !== "annulee" && c.statutCommande !== "expiree";
}

// Indicateurs calculés en une seule lecture des commandes
function calculerIndicateurs(commandes) {
  const actives = commandes.filter(estActive);
  const payees = commandes.filter(c => c.statutPaiement === "payee");

  return {
    nouvelles: commandes.filter(c => c.statutCommande === "enregistree").length,
    paiementsRecus: payees.length,
    paiementsEnAttente: actives.filter(c => c.statutPaiement === "en-attente").length,
    aPreparer: payees.filter(c =>
      c.statutCommande === "enregistree" || c.statutCommande === "acceptee" ||
      c.statutCommande === "en-preparation"
    ).length,
    aApprovisionner: actives.filter(c =>
      c.lignes.some(l => l.statut === "sur-commande")
    ).length,
    expirees: commandes.filter(c => c.statutCommande === "expiree").length,
    chiffreAffaires: payees.reduce((somme, c) => somme + c.total, 0)
  };
}

function afficherIndicateurs(ind) {
  const zone = document.getElementById("indicateurs");
  zone.innerHTML = "";

  [
    ["Nouvelles commandes", ind.nouvelles],
    ["Paiements reçus", ind.paiementsRecus],
    ["Paiements en attente", ind.paiementsEnAttente],
    ["Commandes à préparer", ind.aPreparer],
    ["Commandes à approvisionner", ind.aApprovisionner],
    ["Réservations expirées", ind.expirees],
    ["Chiffre d'affaires encaissé", formaterPrix(ind.chiffreAffaires)]
  ].forEach(function (element) {
    const carte = document.createElement("div");
    carte.className = "indicateur";

    const valeur = document.createElement("p");
    valeur.className = "valeur";
    valeur.textContent = element[1];

    const libelle = document.createElement("p");
    libelle.className = "libelle";
    libelle.textContent = element[0];

    carte.append(valeur, libelle);
    zone.appendChild(carte);
  });
}

function badgePaiement(c) {
  const badge = document.createElement("span");
  const payee = c.statutPaiement === "payee";
  badge.className = "badge " + (payee ? "payee" : "attente");
  badge.textContent = payee ? "Payé" : "En attente";
  return badge;
}

function badgeCommande(c) {
  const badge = document.createElement("span");
  const terminee = c.statutCommande === "annulee" || c.statutCommande === "expiree";
  badge.className = "badge " + (terminee ? c.statutCommande : "");
  badge.textContent = c.libelleStatut;
  return badge;
}

function afficherDernieresCommandes(commandes) {
  const corps = document.getElementById("dernieres-commandes");
  corps.innerHTML = "";

  if (commandes.length === 0) {
    const ligne = document.createElement("tr");
    const cellule = document.createElement("td");
    cellule.colSpan = 6;
    cellule.textContent = "Aucune commande pour le moment.";
    ligne.appendChild(cellule);
    corps.appendChild(ligne);
    return;
  }

  commandes.slice(0, 10).forEach(function (c) {
    const ligne = document.createElement("tr");

    const cellNumero = document.createElement("td");
    const lien = document.createElement("a");
    lien.href = "commande.html?numero=" + encodeURIComponent(c.numero);
    lien.textContent = c.numero;
    cellNumero.appendChild(lien);

    const cellClient = document.createElement("td");
    cellClient.textContent = c.client.nom;

    const cellTotal = document.createElement("td");
    cellTotal.textContent = formaterPrix(c.total);

    const cellPaiement = document.createElement("td");
    cellPaiement.appendChild(badgePaiement(c));

    const cellStatut = document.createElement("td");
    cellStatut.appendChild(badgeCommande(c));

    const cellDate = document.createElement("td");
    cellDate.textContent = new Date(c.date).toLocaleString("fr-FR");

    ligne.append(cellNumero, cellClient, cellTotal, cellPaiement, cellStatut, cellDate);
    corps.appendChild(ligne);
  });
}

async function initialiserTableauDeBord() {
  if (!document.getElementById("indicateurs")) return;

  try {
    // Le serveur est la source : les commandes arrivent triées, les plus récentes d'abord
    const commandes = await appelAdmin("/commandes");
    afficherIndicateurs(calculerIndicateurs(commandes));
    afficherDernieresCommandes(commandes);
  } catch (erreur) {
    const zone = document.getElementById("indicateurs");
    zone.innerHTML = "";
    const message = document.createElement("p");
    message.className = "message-erreur";
    message.textContent = erreur.message;
    zone.appendChild(message);
  }
}

initialiserTableauDeBord();
