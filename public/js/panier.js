/* =========================================================
   SAKINA — panier.js
   Affiche les articles, modifie les quantités, supprime
   et calcule le total. Les fonctions partagées viennent
   de stockage.js.
   ========================================================= */

const LIBELLES_STATUT = {
  "en-stock": "En stock",
  "sur-commande": "Sur commande",
  "epuise": "Épuisé"
};

function initialiserPanier() {
  const corps = document.getElementById("lignes-panier");
  const zoneVide = document.getElementById("panier-vide");
  const section = document.getElementById("panier");
  const avertissement = document.getElementById("avertissement-approvisionnement");
  const totalAffiche = document.getElementById("total-panier");

  function afficher() {
    const panier = lirePanier();
    corps.innerHTML = "";

    if (panier.length === 0) {
      zoneVide.hidden = false;
      section.hidden = true;
      return;
    }

    zoneVide.hidden = true;
    section.hidden = false;

    let total = 0;
    let besoinApprovisionnement = false;

    panier.forEach(function (ligne, index) {
      total += ligne.prix * ligne.quantite;
      if (ligne.statut === "sur-commande") besoinApprovisionnement = true;

      const tr = document.createElement("tr");

      // Produit
      const cellNom = document.createElement("td");
      cellNom.textContent = ligne.nom;

      // Variante : taille, statut, délai éventuel
      const cellVariante = document.createElement("td");
      cellVariante.textContent = "Taille " + ligne.taille + " ";
      const badge = document.createElement("span");
      badge.className = "statut " + ligne.statut;
      badge.textContent = LIBELLES_STATUT[ligne.statut] || "Indisponible";
      cellVariante.appendChild(badge);
      if (ligne.statut === "sur-commande" && ligne.delai) {
        const delai = document.createElement("small");
        delai.textContent = " Délai : " + ligne.delai;
        cellVariante.appendChild(delai);
      }

      // Prix unitaire
      const cellPrix = document.createElement("td");
      cellPrix.textContent = formaterPrix(ligne.prix);

      // Quantité modifiable
      const cellQte = document.createElement("td");
      const champQte = document.createElement("input");
      champQte.type = "number";
      champQte.min = "1";
      champQte.value = ligne.quantite;
      champQte.setAttribute("aria-label", "Quantité de " + ligne.nom);
      champQte.addEventListener("change", function () {
        modifierQuantite(index, champQte.value);
      });
      cellQte.appendChild(champQte);

      // Sous-total
      const cellSousTotal = document.createElement("td");
      cellSousTotal.textContent = formaterPrix(ligne.prix * ligne.quantite);

      // Suppression
      const cellSupp = document.createElement("td");
      const boutonSupp = document.createElement("button");
      boutonSupp.type = "button";
      boutonSupp.className = "bouton";
      boutonSupp.textContent = "Supprimer";
      boutonSupp.addEventListener("click", function () {
        const p = lirePanier();
        p.splice(index, 1);
        sauvegarderPanier(p);
        afficher();
      });
      cellSupp.appendChild(boutonSupp);

      tr.append(cellNom, cellVariante, cellPrix, cellQte, cellSousTotal, cellSupp);
      corps.appendChild(tr);
    });

    totalAffiche.textContent = total.toLocaleString("fr-FR");
    avertissement.hidden = !besoinApprovisionnement;
  }

  // Vérifie le stock avant d'accepter une nouvelle quantité
  function modifierQuantite(index, valeur) {
    const p = lirePanier();
    const ligne = p[index];

    let nouvelle = Number(valeur);
    if (!Number.isInteger(nouvelle) || nouvelle < 1) nouvelle = 1;

    const variante = ligne.statut === "en-stock"
      ? trouverVariante(ligne.produitId, ligne.taille)
      : null;

    if (variante) {
      const max = variante.quantite - quantiteBloquee(ligne.produitId, ligne.taille);
      if (max < 1) {
        alert("Cette taille n'est plus disponible.");
        afficher();
        return;
      }
      if (nouvelle > max) {
        alert("Il ne reste que " + max + " exemplaire(s) en taille " + ligne.taille + ".");
        nouvelle = max;
      }
    }

    ligne.quantite = nouvelle;
    sauvegarderPanier(p);
    afficher();
  }

  afficher();
}

initialiserPanier();