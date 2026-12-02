/* =========================================================
   SAKINA — approvisionnement-admin.js
   Demandes aux fournisseurs lues et modifiées sur le
   serveur : créer, passer commande, recevoir, annuler.
   ========================================================= */

const LIBELLES_APPRO = {
  "a-commander": "À commander",
  "commande": "Commandé",
  "partiel": "Partiellement reçu",
  "recu": "Reçu",
  "retarde": "Retardé",
  "annule": "Annulé"
};

let demandes = [];

function afficherMessage(texte, estErreur) {
  const zone = document.getElementById("message-appro");
  zone.textContent = texte;
  zone.className = estErreur ? "message-erreur" : "avertissement";
  zone.hidden = false;
}

function cellule(valeur) {
  const td = document.createElement("td");
  td.textContent = valeur;
  return td;
}

function badge(statut) {
  const span = document.createElement("span");
  let classe = "attente";
  if (statut === "recu") classe = "payee";
  if (statut === "retarde" || statut === "annule") classe = "expiree";
  span.className = "badge " + classe;
  span.textContent = LIBELLES_APPRO[statut] || statut;
  return span;
}

function bouton(texte, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "bouton";
  b.textContent = texte;
  b.addEventListener("click", onClick);
  return b;
}

// Envoie une action au serveur, puis recharge la liste
async function agir(id, corps) {
  try {
    await appelAdmin("/approvisionnements/" + encodeURIComponent(id) + "/action", {
      method: "POST",
      body: JSON.stringify(corps)
    });
    afficherMessage("Demande " + id + " mise à jour.", false);
    await charger();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

function construireActions(d) {
  const cellule = document.createElement("td");

  if (d.statut === "a-commander") {
    cellule.appendChild(bouton("Passer commande", () => agir(d.id, { action: "commander" })));
  }

  if (["commande", "partiel", "retarde"].includes(d.statut)) {
    const champ = document.createElement("input");
    champ.type = "number";
    champ.min = "1";
    champ.max = String(d.reste);
    champ.placeholder = "Qté";
    champ.style.width = "70px";
    champ.setAttribute("aria-label", "Quantité reçue pour " + d.id);

    cellule.append(champ, " ", bouton("Recevoir", () =>
      agir(d.id, { action: "recevoir", quantite: Number(champ.value) })
    ));
  }

  if (d.statut !== "recu" && d.statut !== "annule" && d.recu === 0) {
    cellule.appendChild(bouton("Annuler", function () {
      if (confirm("Annuler la demande " + d.id + " ?")) agir(d.id, { action: "annuler" });
    }));
  }

  return cellule;
}

function afficherTableau() {
  const corps = document.getElementById("corps-appro");
  corps.innerHTML = "";

  if (demandes.length === 0) {
    const ligne = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 10;
    td.textContent = "Aucune demande d'approvisionnement pour le moment.";
    ligne.appendChild(td);
    corps.appendChild(ligne);
    return;
  }

  demandes.forEach(function (d) {
    const ligne = document.createElement("tr");
    const cellStatut = document.createElement("td");
    cellStatut.appendChild(badge(d.statut));

    ligne.append(
      cellule(d.id),
      cellule(d.produitId + " — taille " + d.taille),
      cellule(d.fournisseur),
      cellule(d.quantite),
      cellule(d.recu),
      cellule(d.reste),
      cellule(d.coutEstime === null ? "—" : formaterPrix(d.coutEstime)),
      cellule(d.delaiJours + " j"),
      cellStatut,
      construireActions(d)
    );
    corps.appendChild(ligne);
  });
}

async function charger() {
  try {
    demandes = await appelAdmin("/approvisionnements");
    afficherTableau();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

// Création d'une nouvelle demande
async function creerDemande(event) {
  event.preventDefault();
  const [produitId, taille] = document.getElementById("a-variante").value.split("|");
  const brutCout = document.getElementById("a-cout").value;

  try {
    await appelAdmin("/approvisionnements", {
      method: "POST",
      body: JSON.stringify({
        produitId: Number(produitId),
        taille: taille,
        fournisseur: document.getElementById("a-fournisseur").value.trim(),
        quantite: Number(document.getElementById("a-quantite").value),
        coutEstime: brutCout === "" ? null : Number(brutCout),
        delaiJours: Number(document.getElementById("a-delai").value)
      })
    });
    document.getElementById("formulaire-appro").reset();
    afficherMessage("Demande créée. Passez-la au fournisseur quand la commande est faite.", false);
    await charger();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

// Liste des tailles existantes, lues depuis le serveur
async function remplirChoix() {
  const produits = await appelAdmin("/produits");
  const select = document.getElementById("a-variante");
  select.innerHTML = "";
  produits.filter(p => !p.archive).forEach(function (p) {
    p.variantes.forEach(function (v) {
      const option = document.createElement("option");
      option.value = p.id + "|" + v.taille;
      option.textContent = p.nom + " — taille " + v.taille;
      select.appendChild(option);
    });
  });
}

async function initialiser() {
  if (!document.getElementById("corps-appro")) return;
  document.getElementById("formulaire-appro").addEventListener("submit", creerDemande);
  try {
    await remplirChoix();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
  charger();
}

initialiser();
