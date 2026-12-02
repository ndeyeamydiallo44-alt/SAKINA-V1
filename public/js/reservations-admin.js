/* =========================================================
   SAKINA — reservations-admin.js
   Réservations lues sur le serveur : quantités bloquées,
   temps restant, expirations. Lecture seule.
   ========================================================= */

function tempsRestant(c) {
  const ms = new Date(c.expiration).getTime() - Date.now();
  if (ms <= 0) return "Expirée";
  const minutes = Math.floor(ms / 60000);
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  return heures > 0 ? heures + " h " + reste + " min" : reste + " min";
}

function quantiteTotale(c) {
  return c.lignes.reduce((somme, l) => somme + l.quantite, 0);
}

function resumeArticles(c) {
  return c.lignes.map(l => l.nom + " (" + l.taille + ") × " + l.quantite).join(", ");
}

function cellule(valeur) {
  const td = document.createElement("td");
  td.textContent = valeur;
  return td;
}

function lienNumero(c) {
  const td = document.createElement("td");
  const lien = document.createElement("a");
  lien.href = "commande.html?numero=" + encodeURIComponent(c.numero);
  lien.textContent = c.numero;
  td.appendChild(lien);
  return td;
}

function vide(corps, colonnes, message) {
  const ligne = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = colonnes;
  td.textContent = message;
  ligne.appendChild(td);
  corps.appendChild(ligne);
}

function afficherActives(commandes) {
  const corps = document.getElementById("corps-reservations");
  corps.innerHTML = "";

  // Une réservation est active si la commande n'est ni payée, ni annulée, ni expirée
  const actives = commandes.filter(c =>
    c.statutPaiement !== "payee" &&
    c.statutCommande !== "annulee" &&
    c.statutCommande !== "expiree"
  );

  if (actives.length === 0) {
    vide(corps, 8, "Aucune réservation en cours.");
    return;
  }

  actives
    .sort((a, b) => new Date(a.expiration) - new Date(b.expiration))
    .forEach(function (c) {
      const ligne = document.createElement("tr");
      ligne.append(
        lienNumero(c),
        cellule(c.client.nom),
        cellule(resumeArticles(c)),
        cellule(quantiteTotale(c)),
        cellule(new Date(c.date).toLocaleString("fr-FR")),
        cellule(new Date(c.expiration).toLocaleString("fr-FR")),
        cellule(tempsRestant(c)),
        cellule(c.statutPaiement === "payee" ? "Payé" : "En attente")
      );
      corps.appendChild(ligne);
    });
}

function afficherExpirees(commandes) {
  const corps = document.getElementById("corps-expirees");
  corps.innerHTML = "";

  const expirees = commandes
    .filter(c => c.statutCommande === "expiree")
    .sort((a, b) => new Date(b.expiration) - new Date(a.expiration));

  if (expirees.length === 0) {
    vide(corps, 5, "Aucune réservation expirée.");
    return;
  }

  expirees.forEach(function (c) {
    const ligne = document.createElement("tr");
    ligne.append(
      lienNumero(c),
      cellule(c.client.nom),
      cellule(resumeArticles(c)),
      cellule(quantiteTotale(c)),
      cellule(new Date(c.expiration).toLocaleString("fr-FR"))
    );
    corps.appendChild(ligne);
  });
}

async function rafraichir() {
  try {
    const commandes = await appelAdmin("/commandes");
    afficherActives(commandes);
    afficherExpirees(commandes);
  } catch (erreur) {
    const corps = document.getElementById("corps-reservations");
    corps.innerHTML = "";
    vide(corps, 8, erreur.message);
  }
}

function initialiser() {
  if (!document.getElementById("corps-reservations")) return;

  rafraichir();
  // Le temps restant se met à jour toutes les minutes
  setInterval(rafraichir, 60000);
}

initialiser();
