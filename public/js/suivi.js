/* =========================================================
   SAKINA — suivi.js
   Retrouve une commande avec son numéro ET le téléphone
   utilisé lors de la commande, puis affiche la frise.
   ========================================================= */

const LIBELLES_COMMANDE = {
  "enregistree": "Commande enregistrée",
  "acceptee": "Commande acceptée",
  "en-preparation": "En préparation",
  "prete": "Prête",
  "expediee": "Expédiée",
  "livree": "Livrée ou récupérée",
  "annulee": "Annulée",
  "expiree": "Réservation expirée"
};

const PARCOURS = ["enregistree", "acceptee", "en-preparation", "prete", "expediee", "livree"];

function libelleCommande(c) {
  if (c.statutCommande === "prete" && c.mode === "retrait") return "Disponible au retrait";
  return LIBELLES_COMMANDE[c.statutCommande] || "Statut inconnu";
}

function libellePaiement(c) {
  return c.statutPaiement === "payee" ? "Payé" : "En attente de paiement";
}

// Ajoute un élément de texte à la zone de résultat
function ajouterTexte(zone, texte, balise) {
  const element = document.createElement(balise || "p");
  element.textContent = texte;
  zone.appendChild(element);
}

// Frise de suivi : pastille par étape, ligne de progression entre elles
function afficherEtapes(c, zone) {
  ajouterTexte(zone, "Où en est ma commande", "h4");

  const etapes = c.mode === "livraison"
    ? PARCOURS
    : PARCOURS.filter(e => e !== "expediee");

  const indexActuel = etapes.indexOf(c.statutCommande);

  // Commande annulée ou expirée : pas de frise, un message suffit
  if (indexActuel < 0) {
    ajouterTexte(zone, "Cette commande n'est plus active.");
    return;
  }

  const trajet = document.createElement("ol");
  trajet.className = "trajet";
  trajet.style.setProperty("--progression", indexActuel / (etapes.length - 1));

  etapes.forEach(function (etape, i) {
    let libelle = LIBELLES_COMMANDE[etape];
    if (etape === "livree" && c.mode === "retrait") libelle = "Récupérée";

    let etat = "a-venir";
    if (i < indexActuel) etat = "fait";
    if (i === indexActuel) etat = "en-cours";

    const li = document.createElement("li");
    li.className = "etape " + etat;

    const pastille = document.createElement("span");
    pastille.className = "pastille";
    pastille.textContent = i < indexActuel ? "✔" : String(i + 1);

    const etiquette = document.createElement("span");
    etiquette.className = "etiquette";
    etiquette.textContent = libelle;

    li.append(pastille, etiquette);
    trajet.appendChild(li);
  });

  zone.appendChild(trajet);
}

// Messages envoyés par le serveur à chaque étape de la commande
function afficherMessages(c, zone) {
  if (!c.messages || c.messages.length === 0) return;
  ajouterTexte(zone, "Messages", "h4");
  const liste = document.createElement("ul");
  c.messages.forEach(function (m) {
    const item = document.createElement("li");
    item.textContent = new Date(m.date).toLocaleString("fr-FR") + " — " + m.texte;
    liste.appendChild(item);
  });
  zone.appendChild(liste);
}
function afficherCommande(c, zone) {
  zone.innerHTML = "";
  zone.hidden = false;

  ajouterTexte(zone, "Commande " + c.numero, "h3");
  ajouterTexte(zone, "Date : " + new Date(c.date).toLocaleString("fr-FR"));
  ajouterTexte(zone, "Statut : " + libelleCommande(c));
  ajouterTexte(zone, "Paiement : " + libellePaiement(c));
  ajouterTexte(zone, "Montant total : " + formaterPrix(c.total));
  ajouterTexte(zone, "Montant reçu : " + formaterPrix(c.montantRecu));
  ajouterTexte(zone, "Reste à payer : " + formaterPrix(c.total - c.montantRecu));
  ajouterTexte(zone, "Mode : " + (c.mode === "livraison" ? "Livraison" : "Retrait sur place"));

  if (c.statutPaiement === "en-attente" && c.statutCommande === "enregistree") {
    ajouterTexte(zone,
      "Réservation valable jusqu'au " + new Date(c.expiration).toLocaleString("fr-FR") +
      ". Passé ce délai, les articles sont libérés.");
  }

  afficherEtapes(c, zone);

  ajouterTexte(zone, "Articles", "h4");
  const liste = document.createElement("ul");
  c.lignes.forEach(function (l) {
    const item = document.createElement("li");
    let texte = l.nom + " — taille " + l.taille + " × " + l.quantite;
    if (l.statut === "sur-commande" && l.delai) texte += " (délai " + l.delai + ")";
    item.textContent = texte;
    liste.appendChild(item);
  });
  zone.appendChild(liste);

  ajouterTexte(zone, "Historique", "h4");
  const historique = document.createElement("ul");
  c.historique.forEach(function (h) {
    const item = document.createElement("li");
    item.textContent = new Date(h.date).toLocaleString("fr-FR") + " — " + h.action;
    historique.appendChild(item);
  });
  zone.appendChild(historique);
}

function initialiserSuivi() {
  const formulaire = document.getElementById("formulaire-suivi");
  const champNumero = document.getElementById("numero-commande");
  const champTel = document.getElementById("telephone-suivi");
  const zoneErreur = document.getElementById("message-erreur-suivi");
  const zoneResultat = document.getElementById("resultat-suivi");

  const numeroUrl = new URLSearchParams(window.location.search).get("numero");
  if (numeroUrl) champNumero.value = numeroUrl;

  formulaire.addEventListener("submit", async function (event) {
    event.preventDefault();
    zoneErreur.hidden = true;

    const numero = champNumero.value.trim().toUpperCase();
    const telephone = normaliserTelephone(champTel.value);

    try {
      const commande = await suivreCommandeSurServeur(numero, telephone);
      afficherCommande(commande, zoneResultat);
    } catch (erreur) {
      zoneResultat.hidden = true;
      zoneErreur.textContent = erreur.message;
      zoneErreur.hidden = false;
    }
  });
}

initialiserSuivi();

