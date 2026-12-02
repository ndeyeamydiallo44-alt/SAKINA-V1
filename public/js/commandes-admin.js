/* =========================================================
   SAKINA — commandes-admin.js
   Liste des commandes, lue depuis le serveur.
   ========================================================= */

function cellule(valeur) {
  const td = document.createElement("td");
  td.textContent = valeur;
  return td;
}

function afficherLignes(commandes) {
  const corps = document.getElementById("corps-commandes");
  corps.innerHTML = "";

  if (commandes.length === 0) {
    const ligne = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = "Aucune commande pour le moment.";
    ligne.appendChild(td);
    corps.appendChild(ligne);
    return;
  }

  commandes.forEach(function (c) {
    const ligne = document.createElement("tr");

    const tdNumero = document.createElement("td");
    const lien = document.createElement("a");
    lien.href = "commande.html?numero=" + encodeURIComponent(c.numero);
    lien.textContent = c.numero;
    tdNumero.appendChild(lien);

    ligne.append(
      tdNumero,
      cellule(c.client.nom),
      cellule(formaterPrix(c.total)),
      cellule(c.statutPaiement === "payee" ? "Payé" : "En attente"),
      cellule(c.libelleStatut),
      cellule(new Date(c.date).toLocaleString("fr-FR"))
    );
    corps.appendChild(ligne);
  });
}

async function chargerCommandes() {
  try {
    afficherLignes(await appelAdmin("/commandes"));
  } catch (erreur) {
    const zone = document.getElementById("message-admin");
    zone.textContent = erreur.message;
    zone.className = "message-erreur";
    zone.hidden = false;
  }
}

if (document.getElementById("corps-commandes")) {
  chargerCommandes();
}
