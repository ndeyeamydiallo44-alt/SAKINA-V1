/* =========================================================
   SAKINA — produits-admin.js
   Catalogue lu et modifié sur le serveur : créer, modifier,
   archiver, photo, stock, prix par taille, ajout de taille.
   ========================================================= */

const STATUTS_VARIANTE = [
  { valeur: "en-stock", libelle: "En stock" },
  { valeur: "sur-commande", libelle: "Sur commande" },
  { valeur: "epuise", libelle: "Épuisé" }
];

let produitsServeur = [];
let produitActuel = null;
let photoChoisie = undefined;

function afficherMessage(texte, estErreur) {
  const zone = document.getElementById("message-produits");
  zone.textContent = texte;
  zone.className = estErreur ? "message-erreur" : "avertissement";
  zone.hidden = false;
}

function remplirListe(idSelectionne) {
  const select = document.getElementById("choix-produit");
  select.innerHTML = "";
  produitsServeur.forEach(function (p) {
    const option = document.createElement("option");
    option.value = p.id;
    option.textContent = p.nom + (p.archive ? " (archivé)" : "");
    select.appendChild(option);
  });
  if (idSelectionne !== undefined) select.value = idSelectionne;
}

function remplirCategories() {
  const liste = document.getElementById("categories");
  liste.innerHTML = "";
  [...new Set(produitsServeur.map(p => p.categorie))].forEach(function (cat) {
    const option = document.createElement("option");
    option.value = cat;
    liste.appendChild(option);
  });
}

async function chargerListe() {
  produitsServeur = await appelAdmin("/produits");
  remplirListe();
  remplirCategories();
}

function selectStatut(valeurActuelle, classe) {
  const select = document.createElement("select");
  select.className = classe;
  STATUTS_VARIANTE.forEach(function (s) {
    const option = document.createElement("option");
    option.value = s.valeur;
    option.textContent = s.libelle;
    option.selected = s.valeur === valeurActuelle;
    select.appendChild(option);
  });
  return select;
}

function champ(type, classe, placeholder, valeur) {
  const input = document.createElement("input");
  input.type = type;
  input.className = classe;
  input.placeholder = placeholder;
  if (type === "number") input.min = "0";
  input.value = valeur === null || valeur === undefined ? "" : valeur;
  return input;
}

// Une ligne par taille existante : statut, quantité, délai, prix propre
function construireLigneVariante(variante) {
  const ligne = document.createElement("div");
  ligne.className = "ligne-variante";

  const titre = document.createElement("strong");
  titre.textContent = "Taille " + variante.taille;

  ligne.append(
    titre,
    selectStatut(variante.statut, "v-statut"),
    champ("number", "v-quantite", "Quantité en stock", variante.quantite),
    champ("text", "v-delai", "Délai (ex. 7 jours)", variante.delai),
    champ("number", "v-prix", "Prix (vide = prix du produit)", variante.prix)
  );
  return ligne;
}

function afficherVariantes(liste) {
  const zone = document.getElementById("p-variantes");
  zone.innerHTML = "";
  liste.forEach(function (v) {
    zone.appendChild(construireLigneVariante(v));
  });
}

// Formulaire d'ajout d'une taille, créé une seule fois dans la fiche
function construireFormulaireAjout() {
  const boite = document.createElement("div");
  boite.id = "ajout-taille";
  boite.className = "ligne-variante";
  boite.style.marginTop = "1rem";

  const titre = document.createElement("strong");
  titre.textContent = "Ajouter une taille";

  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "bouton";
  bouton.textContent = "Ajouter la taille";
  bouton.addEventListener("click", ajouterTaille);

  boite.append(
    titre,
    champ("text", "a-taille", "Taille (ex. XL)", ""),
    selectStatut("en-stock", "a-statut"),
    champ("number", "a-quantite", "Quantité en stock", ""),
    champ("text", "a-delai", "Délai (si sur commande)", ""),
    champ("number", "a-prix", "Prix (vide = prix du produit)", ""),
    bouton
  );
  return boite;
}

async function ajouterTaille() {
  if (produitActuel === null) return;

  const corps = {
    taille: document.querySelector("#ajout-taille .a-taille").value.trim(),
    statut: document.querySelector("#ajout-taille .a-statut").value,
    quantite: document.querySelector("#ajout-taille .a-quantite").value,
    delai: document.querySelector("#ajout-taille .a-delai").value.trim(),
    prix: document.querySelector("#ajout-taille .a-prix").value
  };

  try {
    await appelAdmin("/produits/" + produitActuel.id + "/tailles", {
      method: "POST",
      body: JSON.stringify(corps)
    });
    await chargerListe();
    chargerProduit(produitActuel.id);
    afficherMessage("Taille " + corps.taille + " ajoutée.", false);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

function afficherApercu(photo) {
  const img = document.getElementById("apercu-photo");
  if (photo) {
    img.src = photo;
    img.hidden = false;
  } else {
    img.removeAttribute("src");
    img.hidden = true;
  }
}

function chargerProduit(id) {
  const p = produitsServeur.find(x => x.id === id);
  if (!p) return;

  produitActuel = p;
  photoChoisie = undefined;

  document.getElementById("titre-formulaire").textContent = "Modifier : " + p.nom;
  document.getElementById("p-nom").value = p.nom;
  document.getElementById("p-reference").value = p.reference;
  document.getElementById("p-categorie").value = p.categorie;
  document.getElementById("p-prix").value = p.prix;
  document.getElementById("p-achat").value = p.prixAchat === null ? "" : p.prixAchat;
  document.getElementById("p-description").value = p.description || "";
  document.getElementById("p-archive").checked = p.archive;
  document.getElementById("p-photo").value = "";
  afficherApercu(p.photo);

  document.getElementById("bloc-tailles").hidden = true;
  document.getElementById("bloc-variantes").hidden = false;
  afficherVariantes(p.variantes);
}

function passerEnCreation() {
  produitActuel = null;
  photoChoisie = undefined;

  document.getElementById("formulaire-produit").reset();
  document.getElementById("titre-formulaire").textContent = "Nouveau produit";
  const max = Math.max(0, ...produitsServeur.map(p => p.id));
  document.getElementById("p-reference").value = "REF-" + String(max + 1).padStart(3, "0");
  afficherApercu(null);

  document.getElementById("bloc-tailles").hidden = false;
  document.getElementById("bloc-variantes").hidden = true;
  document.getElementById("choix-produit").selectedIndex = -1;
  document.getElementById("message-produits").hidden = true;
}

function compresserImage(fichier, largeurMax) {
  return new Promise(function (resolve, reject) {
    const lecteur = new FileReader();

    lecteur.onload = function () {
      const image = new Image();

      image.onload = function () {
        const ratio = Math.min(1, largeurMax / image.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * ratio);
        canvas.height = Math.round(image.height * ratio);

        const contexte = canvas.getContext("2d");
        contexte.fillStyle = "#ffffff";
        contexte.fillRect(0, 0, canvas.width, canvas.height);
        contexte.drawImage(image, 0, 0, canvas.width, canvas.height);

        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };

      image.onerror = () => reject(new Error("Image illisible"));
      image.src = lecteur.result;
    };

    lecteur.onerror = () => reject(new Error("Lecture impossible"));
    lecteur.readAsDataURL(fichier);
  });
}

async function surChoixPhoto(event) {
  const fichier = event.target.files[0];

  if (!fichier) {
    photoChoisie = undefined;
    afficherApercu(produitActuel ? produitActuel.photo : null);
    return;
  }

  try {
    photoChoisie = await compresserImage(fichier, 600);
    afficherApercu(photoChoisie);
  } catch (erreur) {
    event.target.value = "";
    photoChoisie = undefined;
    afficherMessage("Cette image ne peut pas être utilisée. Essayez un autre fichier.", true);
  }
}

// Lit chaque taille affichée, prix compris : le serveur valide chaque ligne
function lireVariantes() {
  const lignes = document.querySelectorAll("#p-variantes .ligne-variante");
  const resultat = [];
  for (let i = 0; i < lignes.length; i++) {
    resultat.push({
      taille: produitActuel.variantes[i].taille,
      statut: lignes[i].querySelector(".v-statut").value,
      quantite: lignes[i].querySelector(".v-quantite").value,
      delai: lignes[i].querySelector(".v-delai").value.trim(),
      prix: lignes[i].querySelector(".v-prix").value
    });
  }
  return resultat;
}

function lireChamps() {
  const brutAchat = document.getElementById("p-achat").value;
  return {
    nom: document.getElementById("p-nom").value.trim(),
    reference: document.getElementById("p-reference").value.trim(),
    categorie: document.getElementById("p-categorie").value.trim(),
    prix: Number(document.getElementById("p-prix").value),
    prixAchat: brutAchat === "" ? null : Number(brutAchat),
    description: document.getElementById("p-description").value.trim(),
    archive: document.getElementById("p-archive").checked
  };
}

async function creer(champs) {
  const tailles = document.getElementById("p-tailles").value
    .split(",")
    .map(t => t.trim())
    .filter(t => t !== "");

  const nouveau = await appelAdmin("/produits", {
    method: "POST",
    body: JSON.stringify(Object.assign({}, champs, {
      tailles: tailles,
      photo: photoChoisie || null
    }))
  });

  await chargerListe();
  remplirListe(nouveau.id);
  chargerProduit(nouveau.id);
  afficherMessage("Produit ajouté. Indiquez maintenant le stock et le prix de chaque taille.", false);
}

async function modifier(champs) {
  const corps = Object.assign({}, champs, { variantes: lireVariantes() });
  if (photoChoisie !== undefined) corps.photo = photoChoisie;

  const id = produitActuel.id;
  await appelAdmin("/produits/" + id, {
    method: "PUT",
    body: JSON.stringify(corps)
  });

  await chargerListe();
  remplirListe(id);
  chargerProduit(id);
  afficherMessage("Produit enregistré.", false);
}

async function enregistrer(event) {
  event.preventDefault();
  document.getElementById("message-produits").hidden = true;

  if (document.getElementById("p-prix").value === "") {
    afficherMessage("Indiquez le prix de vente.", true);
    return;
  }

  try {
    if (produitActuel === null) await creer(lireChamps());
    else await modifier(lireChamps());
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

async function initialiser() {
  if (!document.getElementById("formulaire-produit")) return;

  document.getElementById("bloc-variantes").appendChild(construireFormulaireAjout());

  document.getElementById("choix-produit").addEventListener("change", function (event) {
    document.getElementById("message-produits").hidden = true;
    chargerProduit(Number(event.target.value));
  });
  document.getElementById("bouton-nouveau").addEventListener("click", passerEnCreation);
  document.getElementById("p-photo").addEventListener("change", surChoixPhoto);
  document.getElementById("formulaire-produit").addEventListener("submit", enregistrer);

  try {
    await chargerListe();

    if (produitsServeur.length === 0) {
      passerEnCreation();
    } else {
      const idUrl = Number(new URLSearchParams(window.location.search).get("id"));
      const depart = produitsServeur.some(p => p.id === idUrl) ? idUrl : produitsServeur[0].id;
      remplirListe(depart);
      chargerProduit(depart);
    }
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

initialiser();
