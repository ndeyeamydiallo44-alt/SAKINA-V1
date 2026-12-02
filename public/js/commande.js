/* =========================================================
   SAKINA — commande.js
   Récapitulatif et validation. La commande est envoyée au
   serveur, qui vérifie le stock et réserve 2 heures.
   ========================================================= */

const MOYENS_PAIEMENT = [
  { valeur: "wave", libelle: "Wave" },
  { valeur: "orange-money", libelle: "Orange Money" },
  { valeur: "virement", libelle: "Virement bancaire" },
  { valeur: "especes", libelle: "Espèces à la récupération" }
];

function initialiserCommande() {
  const formulaire = document.getElementById("formulaire-commande");
  if (!formulaire) return;

  const zoneRecap = document.getElementById("recapitulatif");
  const totalEl = document.getElementById("total-commande");
  const selectPaiement = document.getElementById("paiement");
  const blocAdresse = document.getElementById("bloc-adresse");
  const champAdresse = document.getElementById("adresse");
  const zoneErreur = document.getElementById("message-erreur-commande");
  const boutonValider = document.getElementById("bouton-valider");

  const panier = lirePanier();

  function afficherErreur(texte) {
    zoneErreur.textContent = texte;
    zoneErreur.hidden = false;
  }

  if (panier.length === 0) {
    afficherErreur("Votre panier est vide. Ajoutez des articles avant de commander.");
    boutonValider.disabled = true;
    return;
  }

  MOYENS_PAIEMENT.forEach(function (moyen) {
    const option = document.createElement("option");
    option.value = moyen.valeur;
    option.textContent = moyen.libelle;
    selectPaiement.appendChild(option);
  });

  let total = 0;
  panier.forEach(function (ligne) {
    const sousTotal = ligne.prix * ligne.quantite;
    total += sousTotal;
    const ligneRecap = document.createElement("div");
    ligneRecap.textContent =
      ligne.nom + " — taille " + ligne.taille + " × " + ligne.quantite +
      " = " + formaterPrix(sousTotal);
    zoneRecap.appendChild(ligneRecap);
  });
  totalEl.textContent = total.toLocaleString("fr-FR");

  function majAdresse() {
    const mode = document.querySelector('input[name="mode"]:checked').value;
    blocAdresse.hidden = mode !== "livraison";
  }
  document.querySelectorAll('input[name="mode"]').forEach(function (radio) {
    radio.addEventListener("change", majAdresse);
  });
  majAdresse();

  formulaire.addEventListener("submit", async function (event) {
    event.preventDefault();
    zoneErreur.hidden = true;

    if (!selectPaiement.value) {
      afficherErreur("Choisissez un moyen de paiement.");
      return;
    }

    const demande = {
      client: {
        nom: document.getElementById("nom").value.trim(),
        telephone: document.getElementById("telephone").value
      },
      mode: document.querySelector('input[name="mode"]:checked').value,
      adresse: champAdresse.value.trim(),
      paiement: selectPaiement.value,
      instructions: document.getElementById("instructions").value.trim(),
      articles: panier.map(l => ({
        produitId: l.produitId,
        taille: l.taille,
        quantite: l.quantite
      }))
    };

    boutonValider.disabled = true;
    boutonValider.textContent = "Envoi en cours...";

    try {
      const resultat = await envoyerCommandeAuServeur(demande);
      sauvegarderPanier([]);
      window.location.href = "suivi.html?numero=" + encodeURIComponent(resultat.numero);
    } catch (erreur) {
      afficherErreur(erreur.message);
      boutonValider.disabled = false;
      boutonValider.textContent = "Valider la commande";
    }
  });
}

initialiserCommande();