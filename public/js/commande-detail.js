/* =========================================================
   SAKINA — commande-detail.js
   Fiche d'une commande, lue et modifiée sur le serveur.
   Le serveur décide ce qui est possible : l'interface
   n'affiche que les boutons autorisés.
   ========================================================= */

const LIBELLES_ACTION = {
  "acceptee": "Accepter la commande",
  "en-preparation": "Mettre en préparation",
  "prete": "Marquer prête",
  "expediee": "Marquer expédiée",
  "livree": "Marquer livrée ou récupérée"
};

const numero = new URLSearchParams(window.location.search).get("numero") || "";
let commande = null;

function ecrire(id, texte) {
  document.getElementById(id).textContent = texte;
}

function afficherMessage(texte, estErreur) {
  const zone = document.getElementById("message");
  zone.textContent = texte;
  zone.className = estErreur ? "message-erreur" : "avertissement";
  zone.hidden = false;
}

function rendre() {
  const c = commande;
  ecrire("titre", "Commande " + c.numero);
  document.getElementById("contenu").hidden = false;

  ecrire("client", "Client : " + c.client.nom + " — " + c.client.telephone);
  ecrire("mode", "Mode : " + (c.mode === "livraison" ? "Livraison" : "Retrait sur place"));
  ecrire("adresse", c.adresse ? "Adresse : " + c.adresse : "");
  ecrire("instructions", c.instructions ? "Instructions : " + c.instructions : "");

  const lignes = document.getElementById("lignes");
  lignes.innerHTML = "";
  c.lignes.forEach(function (l) {
    const li = document.createElement("li");
    li.textContent = l.nom + " — taille " + l.taille + " × " + l.quantite +
      " = " + formaterPrix(l.prix * l.quantite) +
      (l.statut === "sur-commande" ? " (à approvisionner)" : "");
    lignes.appendChild(li);
  });

  ecrire("total", formaterPrix(c.total));
  ecrire("recu", formaterPrix(c.montantRecu));
  ecrire("paiement", c.statutPaiement === "payee" ? "Payé" : "En attente");
  ecrire("statut", c.libelleStatut);

  const boutonEtape = document.getElementById("btn-suivante");
  boutonEtape.hidden = !c.prochaineEtape;
  boutonEtape.textContent = c.prochaineEtape ? LIBELLES_ACTION[c.prochaineEtape] : "";

  document.getElementById("btn-paiement").disabled = !c.peutPayer;
  document.getElementById("btn-annuler").disabled = !c.peutAnnuler;

  const historique = document.getElementById("historique");
  historique.innerHTML = "";
  c.historique.forEach(function (h) {
    const li = document.createElement("li");
    li.textContent = new Date(h.date).toLocaleString("fr-FR") + " — " + h.action;
    historique.appendChild(li);
  });
}

// Envoie une action au serveur, puis affiche la commande mise à jour
async function agir(action) {
  try {
    commande = await appelAdmin(
      "/commandes/" + encodeURIComponent(commande.numero) + "/action",
      { method: "POST", body: JSON.stringify({ action: action }) }
    );
    afficherMessage("Commande mise à jour.", false);
    rendre();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

async function charger() {
  try {
    commande = await appelAdmin("/commandes/" + encodeURIComponent(numero));
    rendre();
  } catch (erreur) {
    ecrire("titre", "Commande introuvable");
    document.getElementById("contenu").hidden = true;
    afficherMessage(erreur.message, true);
  }
}

function initialiser() {
  if (!document.getElementById("btn-suivante")) return;

  document.getElementById("btn-suivante").addEventListener("click", function () {
    if (commande && confirm(LIBELLES_ACTION[commande.prochaineEtape] + " ?")) agir("avancer");
  });
  document.getElementById("btn-paiement").addEventListener("click", function () {
    if (commande && confirm("Confirmer le paiement de cette commande ?")) agir("paiement");
  });
  document.getElementById("btn-annuler").addEventListener("click", function () {
    if (commande && confirm("Annuler cette commande ?")) agir("annuler");
  });

  if (!numero) {
    ecrire("titre", "Commande introuvable");
    return;
  }
  charger();
}

initialiser();
