/* =========================================================
   SAKINA — stock-admin.js
   Stock lu et modifié sur le serveur : physique, réservé,
   disponible, mouvements et seuils d'alerte.
   ========================================================= */

const LIBELLES_MOUVEMENT = { entree: "Entrée", sortie: "Sortie", perte: "Perte ou casse" };
const LIBELLES_VARIANTE = { "en-stock": "En stock", "sur-commande": "Sur commande", "epuise": "Épuisé" };

function afficherMessage(texte, estErreur) {
  const zone = document.getElementById("message-stock");
  zone.textContent = texte;
  zone.className = estErreur ? "message-erreur" : "avertissement";
  zone.hidden = false;
}

function cellule(valeur) {
  const td = document.createElement("td");
  td.textContent = valeur;
  return td;
}

function remplirChoix(select, lignes) {
  select.innerHTML = "";
  lignes.forEach(function (l) {
    const option = document.createElement("option");
    option.value = l.produitId + "|" + l.taille;
    option.textContent = l.nom + " — taille " + l.taille;
    select.appendChild(option);
  });
}

function afficherTableau(lignes) {
  const corps = document.getElementById("corps-stock");
  corps.innerHTML = "";

  if (lignes.length === 0) {
    const ligne = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 8;
    td.textContent = "Aucun produit actif.";
    ligne.appendChild(td);
    corps.appendChild(ligne);
    return;
  }

  lignes.forEach(function (l) {
    const ligne = document.createElement("tr");

    const cellAlerte = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "badge " + (l.alerte ? "attente" : "payee");
    badge.textContent = l.alerte ? "À réapprovisionner" : "OK";
    cellAlerte.appendChild(badge);

    ligne.append(
      cellule(l.nom),
      cellule(l.taille),
      cellule(LIBELLES_VARIANTE[l.statut] || l.statut),
      cellule(l.physique),
      cellule(l.reserve),
      cellule(l.disponible),
      cellule(l.seuil === null ? "—" : l.seuil),
      cellAlerte
    );
    corps.appendChild(ligne);
  });
}

function afficherHistorique(mouvements) {
  const liste = document.getElementById("historique-stock");
  liste.innerHTML = "";

  if (mouvements.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Aucun mouvement enregistré.";
    liste.appendChild(li);
    return;
  }

  mouvements.forEach(function (m) {
    const li = document.createElement("li");
    li.textContent = new Date(m.date).toLocaleString("fr-FR") + " · " +
      LIBELLES_MOUVEMENT[m.type] + " de " + m.quantite + " × " + m.nom +
      " (taille " + m.taille + ")" + (m.motif ? " — " + m.motif : "");
    liste.appendChild(li);
  });
}

async function charger() {
  try {
    const [lignes, mouvements] = await Promise.all([
      appelAdmin("/stock"),
      appelAdmin("/stock/mouvements")
    ]);
    afficherTableau(lignes);
    afficherHistorique(mouvements);
    remplirChoix(document.getElementById("m-variante"), lignes);
    remplirChoix(document.getElementById("s-variante"), lignes);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

async function enregistrerMouvement(event) {
  event.preventDefault();
  document.getElementById("message-stock").hidden = true;

  const [produitId, taille] = document.getElementById("m-variante").value.split("|");
  const type = document.getElementById("m-type").value;
  const quantite = Number(document.getElementById("m-quantite").value);
  const motif = document.getElementById("m-motif").value.trim();

  if (!Number.isInteger(quantite) || quantite < 1) {
    afficherMessage("La quantité doit être un nombre entier supérieur à 0.", true);
    return;
  }

  try {
    await appelAdmin("/stock/mouvements", {
      method: "POST",
      body: JSON.stringify({ produitId: Number(produitId), taille: taille, type: type, quantite: quantite, motif: motif })
    });
    document.getElementById("formulaire-mouvement").reset();
    afficherMessage("Mouvement enregistré.", false);
    await charger();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

async function enregistrerSeuil(event) {
  event.preventDefault();
  document.getElementById("message-stock").hidden = true;

  const [produitId, taille] = document.getElementById("s-variante").value.split("|");
  const brut = document.getElementById("s-valeur").value;
  const seuil = Number(brut);

  if (brut === "" || !Number.isInteger(seuil) || seuil < 0) {
    afficherMessage("Le seuil doit être un nombre entier positif ou nul.", true);
    return;
  }

  try {
    await appelAdmin("/stock/seuil", {
      method: "PUT",
      body: JSON.stringify({ produitId: Number(produitId), taille: taille, seuil: seuil })
    });
    document.getElementById("formulaire-seuil").reset();
    afficherMessage("Seuil enregistré.", false);
    await charger();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

function initialiser() {
  if (!document.getElementById("corps-stock")) return;

  document.getElementById("formulaire-mouvement").addEventListener("submit", enregistrerMouvement);
  document.getElementById("formulaire-seuil").addEventListener("submit", enregistrerSeuil);
  charger();
}

initialiser();
