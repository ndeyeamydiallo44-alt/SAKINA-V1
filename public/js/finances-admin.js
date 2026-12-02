/* =========================================================
   SAKINA — finances-admin.js
   Résultat commercial et dépenses lus et écrits sur le
   serveur. Le serveur calcule les montants et décide de
   la distinction « exploitation » / « marchandises ».
   ========================================================= */

const CATEGORIES_DEPENSES = [
  { valeur: "achat-marchandises", libelle: "Achats de marchandises" },
  { valeur: "transport", libelle: "Transport" },
  { valeur: "livraison", libelle: "Livraison" },
  { valeur: "emballage", libelle: "Emballages" },
  { valeur: "communication", libelle: "Communication et publicité" },
  { valeur: "frais-paiement", libelle: "Frais de paiement" },
  { valeur: "autres", libelle: "Autres dépenses" }
];

function afficherMessage(texte, estErreur) {
  const zone = document.getElementById("message-finances");
  zone.textContent = texte;
  zone.className = estErreur ? "message-erreur" : "avertissement";
  zone.hidden = false;
}

function creerIndicateur(libelle, valeur) {
  const carte = document.createElement("div");
  carte.className = "indicateur";

  const v = document.createElement("p");
  v.className = "valeur";
  v.textContent = valeur;

  const l = document.createElement("p");
  l.className = "libelle";
  l.textContent = libelle;

  carte.append(v, l);
  return carte;
}

function afficherIndicateurs(r) {
  const zone = document.getElementById("indicateurs-finances");
  zone.innerHTML = "";

  [
    ["Chiffre d'affaires (ventes payées)", formaterPrix(r.caVentes)],
    ["Encaissé", formaterPrix(r.encaisse)],
    ["Reste à percevoir", formaterPrix(r.aRecevoir)],
    ["Coût des articles vendus", formaterPrix(r.coutVentes)],
    ["Bénéfice brut", formaterPrix(r.beneficeBrut)],
    ["Dépenses d'exploitation", formaterPrix(r.depensesExploitation)],
    ["Bénéfice net estimé", formaterPrix(r.beneficeNet)],
    ["Achats de marchandises (trésorerie)", formaterPrix(r.achats)]
  ].forEach(function (element) {
    zone.appendChild(creerIndicateur(element[0], element[1]));
  });

  const avertissement = document.getElementById("avertissement-finances");
  if (r.lignesSansPrixAchat > 0) {
    avertissement.textContent =
      r.lignesSansPrixAchat + " article(s) vendu(s) n'ont pas de prix d'achat renseigné : " +
      "le bénéfice est surestimé tant que le prix d'achat n'est pas saisi dans la page Produits.";
    avertissement.hidden = false;
  } else {
    avertissement.hidden = true;
  }
}

function afficherDepenses(depenses) {
  const corps = document.getElementById("corps-depenses");
  corps.innerHTML = "";

  if (depenses.length === 0) {
    const ligne = document.createElement("tr");
    const cellule = document.createElement("td");
    cellule.colSpan = 5;
    cellule.textContent = "Aucune dépense enregistrée.";
    ligne.appendChild(cellule);
    corps.appendChild(ligne);
    return;
  }

  depenses.forEach(function (d) {
    const ligne = document.createElement("tr");

    [
      new Date(d.date + "T00:00:00").toLocaleDateString("fr-FR"),
      d.libelle,
      d.description || "—",
      formaterPrix(d.montant)
    ].forEach(function (texte) {
      const cellule = document.createElement("td");
      cellule.textContent = texte;
      ligne.appendChild(cellule);
    });

    const cellAction = document.createElement("td");
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "bouton";
    bouton.textContent = "Supprimer";
    bouton.addEventListener("click", async function () {
      if (!confirm("Supprimer cette dépense ?")) return;
      try {
        await appelAdmin("/finances/depenses/" + d.id, { method: "DELETE" });
        await rafraichir();
      } catch (erreur) {
        afficherMessage(erreur.message, true);
      }
    });
    cellAction.appendChild(bouton);
    ligne.appendChild(cellAction);

    corps.appendChild(ligne);
  });
}

async function rafraichir() {
  try {
    const [resultat, depenses] = await Promise.all([
      appelAdmin("/finances/resultat"),
      appelAdmin("/finances/depenses")
    ]);
    afficherIndicateurs(resultat);
    afficherDepenses(depenses);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

async function enregistrerDepense(event) {
  event.preventDefault();
  document.getElementById("message-finances").hidden = true;

  try {
    await appelAdmin("/finances/depenses", {
      method: "POST",
      body: JSON.stringify({
        date: document.getElementById("d-date").value,
        categorie: document.getElementById("d-categorie").value,
        montant: Number(document.getElementById("d-montant").value),
        description: document.getElementById("d-libelle").value.trim()
      })
    });
    document.getElementById("formulaire-depense").reset();
    document.getElementById("d-date").value = new Date().toISOString().slice(0, 10);
    afficherMessage("Dépense enregistrée. Le résultat a été recalculé.", false);
    await rafraichir();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

function initialiser() {
  if (!document.getElementById("corps-depenses")) return;

  const select = document.getElementById("d-categorie");
  CATEGORIES_DEPENSES.forEach(function (c) {
    const option = document.createElement("option");
    option.value = c.valeur;
    option.textContent = c.libelle;
    select.appendChild(option);
  });

  document.getElementById("d-date").value = new Date().toISOString().slice(0, 10);
  document.getElementById("formulaire-depense").addEventListener("submit", enregistrerDepense);
  rafraichir();
}

initialiser();
