/* =========================================================
   SAKINA — produit.js
   Fiche d'un produit : le prix change avec la taille choisie.
   L'article est ajouté au panier avec le prix de sa taille.
   ========================================================= */

function prixVariante(produit, variante) {
  return variante.prix !== null && variante.prix !== undefined ? variante.prix : produit.prix;
}

function libelleOption(produit, variante) {
  const prix = formaterPrix(prixVariante(produit, variante));
  switch (variante.statut) {
    case "en-stock":
      return variante.taille + " — " + prix + " — En stock (" + variante.quantite + ")";
    case "sur-commande":
      return variante.taille + " — " + prix + " — Sur commande (délai " + variante.delai + ")";
    case "epuise":
      return variante.taille + " — Épuisé";
    default:
      return variante.taille;
  }
}

function initialiserFiche() {
  const identifiant = Number(new URLSearchParams(window.location.search).get("id"));
  const produit = produits.find(p => p.id === identifiant);

  const fiche = document.getElementById("produit");
  const zoneErreur = document.getElementById("message-erreur");
  const zoneDelai = document.getElementById("delai-produit");
  const zonePrix = document.getElementById("prix-produit");
  const selectTaille = document.getElementById("choix-taille");
  const champQuantite = document.getElementById("quantite");
  const boutonAjouter = document.getElementById("bouton-ajouter");

  function afficherErreur(texte) {
    zoneErreur.textContent = texte;
    zoneErreur.hidden = !texte;
  }

  if (!produit) {
    fiche.hidden = true;
    afficherErreur("Ce produit n'existe pas ou n'est plus disponible.");
    return;
  }

  document.title = produit.nom + " — SAKINA";
  document.getElementById("categorie-produit").textContent = produit.categorie;
  document.getElementById("nom-produit").textContent = produit.nom;
  document.getElementById("reference-produit").textContent = produit.reference;
  document.getElementById("description-produit").textContent = produit.description || "";
  zonePrix.textContent = formaterPrix(produit.prix);

  const zonePhoto = document.getElementById("photo-produit");
  zonePhoto.setAttribute("aria-label", produit.nom);
  if (produit.photo) {
    zonePhoto.classList.add("avec-photo");
    zonePhoto.style.backgroundImage = "url('" + produit.photo + "')";
  }

  let varianteChoisie = null;

  produit.variantes.forEach(function (variante, index) {
    const option = document.createElement("option");
    option.value = index;
    option.textContent = libelleOption(produit, variante);
    option.disabled = variante.statut === "epuise";
    selectTaille.appendChild(option);
  });

  selectTaille.addEventListener("change", function () {
    afficherErreur("");

    if (selectTaille.value === "") {
      varianteChoisie = null;
      zonePrix.textContent = formaterPrix(produit.prix);
      zoneDelai.hidden = true;
      boutonAjouter.disabled = true;
      return;
    }

    varianteChoisie = produit.variantes[Number(selectTaille.value)];
    zonePrix.textContent = formaterPrix(prixVariante(produit, varianteChoisie));

    if (varianteChoisie.statut === "sur-commande") {
      zoneDelai.textContent = "Délai d'approvisionnement estimé : " + varianteChoisie.delai;
      zoneDelai.hidden = false;
    } else {
      zoneDelai.hidden = true;
    }

    boutonAjouter.disabled = false;
  });

  boutonAjouter.addEventListener("click", function () {
    if (!varianteChoisie) {
      afficherErreur("Choisissez d'abord une taille.");
      return;
    }

    const quantite = Number(champQuantite.value);
    if (!Number.isInteger(quantite) || quantite < 1) {
      afficherErreur("La quantité doit être un nombre entier supérieur à 0.");
      return;
    }

    if (varianteChoisie.statut === "en-stock") {
      const dejaDansPanier = quantiteDansPanier(produit.id, varianteChoisie.taille);
      if (dejaDansPanier + quantite > varianteChoisie.quantite) {
        afficherErreur(
          "Il ne reste que " + varianteChoisie.quantite +
          " exemplaire(s) en taille " + varianteChoisie.taille + "."
        );
        return;
      }
    }

    // Le panier reçoit le prix de la taille, pas celui du produit
    const produitAvecPrix = Object.assign({}, produit, {
      prix: prixVariante(produit, varianteChoisie)
    });
    ajouterAuPanier(produitAvecPrix, varianteChoisie, quantite);
    window.location.href = "panier.html";
  });
}

pretProduits.then(initialiserFiche);
