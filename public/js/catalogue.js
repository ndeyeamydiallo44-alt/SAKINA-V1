/* =========================================================
   SAKINA — catalogue.js
   Affiche les produits lus sur le serveur : photo, prix de
   chaque taille, statut, recherche, filtres et tri.
   ========================================================= */

function produitDisponible(produit) {
  return produit.variantes.some(v => v.statut === "en-stock");
}

function produitSurCommande(produit) {
  return !produitDisponible(produit) &&
         produit.variantes.some(v => v.statut === "sur-commande");
}

function statutGlobal(produit) {
  if (produitDisponible(produit)) return "en-stock";
  if (produitSurCommande(produit)) return "sur-commande";
  return "epuise";
}

// Prix d'une taille : son prix propre, sinon celui du produit
function prixVariante(produit, variante) {
  return variante.prix !== null && variante.prix !== undefined ? variante.prix : produit.prix;
}

function libelleStatut(variante) {
  switch (variante.statut) {
    case "en-stock":
      return `En stock (${variante.quantite} disponible${variante.quantite > 1 ? "s" : ""})`;
    case "sur-commande":
      return `Sur commande, délai ${variante.delai}`;
    case "epuise":
      return "Épuisé";
    default:
      return "Indisponible";
  }
}

function creerCarte(produit) {
  const carte = document.createElement("article");
  carte.className = "carte";

  if (produit.photo) {
    const photo = document.createElement("img");
    photo.src = produit.photo;
    photo.alt = produit.nom;
    photo.className = "carte-photo";
    carte.appendChild(photo);
  }

  const titre = document.createElement("h2");
  titre.textContent = produit.nom;

  const categorie = document.createElement("p");
  categorie.className = "categorie";
  categorie.textContent = produit.categorie;

  const prixs = produit.variantes.map(v => prixVariante(produit, v));
  const min = Math.min(...prixs);
  const max = Math.max(...prixs);

  const prix = document.createElement("p");
  prix.className = "prix";
  prix.textContent = min === max
    ? formaterPrix(min)
    : "À partir de " + formaterPrix(min);

  carte.append(titre, categorie, prix);

  // Une ligne par taille, avec son prix et son statut
  produit.variantes.forEach(function (variante) {
    const ligne = document.createElement("div");
    ligne.textContent = "Taille " + variante.taille + " — " +
      formaterPrix(prixVariante(produit, variante)) + " ";

    const badge = document.createElement("span");
    badge.className = "statut " + variante.statut;
    badge.textContent = libelleStatut(variante);

    ligne.appendChild(badge);
    carte.appendChild(ligne);
  });

  const lien = document.createElement("a");
  lien.href = "produit.html?id=" + produit.id;
  lien.className = "bouton";
  lien.textContent = "Voir le produit";
  carte.appendChild(lien);

  return carte;
}

function afficherProduits(liste, conteneur) {
  conteneur.innerHTML = "";
  liste.forEach(p => conteneur.appendChild(creerCarte(p)));
}

function initialiserAccueil() {
  const zoneNouveautes = document.getElementById("nouveautes");
  const zoneCategories = document.getElementById("categories");

  if (zoneNouveautes) {
    const nouveautes = [...produits]
      .sort((a, b) => b.nouveaute - a.nouveaute)
      .slice(0, 3);
    afficherProduits(nouveautes, zoneNouveautes);
  }

  if (zoneCategories) {
    const categories = [...new Set(produits.map(p => p.categorie))];
    zoneCategories.innerHTML = "";
    categories.forEach(function (cat) {
      const lien = document.createElement("a");
      lien.href = "catalogue.html?categorie=" + encodeURIComponent(cat);
      lien.textContent = cat;
      zoneCategories.appendChild(lien);
    });
  }
}

function initialiserCatalogue() {
  const zone = document.getElementById("catalogue");
  if (!zone) return;

  const champRecherche = document.getElementById("recherche");
  const filtreCategorie = document.getElementById("filtre-categorie");
  const filtreDispo = document.getElementById("filtre-disponibilite");
  const tri = document.getElementById("tri");
  const messageVide = document.getElementById("message-vide");

  const categories = [...new Set(produits.map(p => p.categorie))];
  categories.forEach(function (cat) {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat;
    filtreCategorie.appendChild(option);
  });

  const categorieUrl = new URLSearchParams(window.location.search).get("categorie");
  if (categorieUrl) filtreCategorie.value = categorieUrl;

  function mettreAJour() {
    const texte = champRecherche.value.trim().toLowerCase();
    const cat = filtreCategorie.value;
    const dispo = filtreDispo.value;

    let resultats = produits.filter(function (p) {
      const correspondTexte =
        p.nom.toLowerCase().includes(texte) ||
        p.reference.toLowerCase().includes(texte);
      const correspondCat = !cat || p.categorie === cat;
      const correspondDispo = !dispo || statutGlobal(p) === dispo;
      return correspondTexte && correspondCat && correspondDispo;
    });

    if (tri.value === "prix-croissant") {
      resultats.sort((a, b) => a.prix - b.prix);
    } else if (tri.value === "prix-decroissant") {
      resultats.sort((a, b) => b.prix - a.prix);
    } else {
      resultats.sort((a, b) => b.nouveaute - a.nouveaute);
    }

    afficherProduits(resultats, zone);
    messageVide.hidden = resultats.length > 0;
  }

  champRecherche.addEventListener("input", mettreAJour);
  filtreCategorie.addEventListener("change", mettreAJour);
  filtreDispo.addEventListener("change", mettreAJour);
  tri.addEventListener("change", mettreAJour);

  mettreAJour();
}

// Les pages attendent le catalogue du serveur avant d'afficher quoi que ce soit
pretProduits.then(function () {
  initialiserAccueil();
  initialiserCatalogue();
});
