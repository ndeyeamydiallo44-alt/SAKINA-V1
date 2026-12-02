/* =========================================================
   SAKINA — parametres-admin.js
   Choix de la forme des graphiques. Les préférences sont
   enregistrées dans le navigateur, puis lues par la page
   Rapports grâce à graphiques.js.
   ========================================================= */

const CHOIX_GRAPHIQUES = {
  typeVentes: [
    { valeur: "barres", libelle: "Histogramme (barres)" },
    { valeur: "ligne", libelle: "Courbe" }
  ],
  typeStatuts: [
    { valeur: "camembert", libelle: "Camembert" },
    { valeur: "donut", libelle: "Anneau" },
    { valeur: "demi-cercle", libelle: "Demi-cercle" }
  ],
  typeTop: [
    { valeur: "barres", libelle: "Histogramme (barres)" },
    { valeur: "camembert", libelle: "Camembert" },
    { valeur: "donut", libelle: "Anneau" }
  ]
};

function remplirChoix(select, choix, valeurActuelle) {
  select.innerHTML = "";
  choix.forEach(function (c) {
    const option = document.createElement("option");
    option.value = c.valeur;
    option.textContent = c.libelle;
    option.selected = c.valeur === valeurActuelle;
    select.appendChild(option);
  });
}

function afficherMessage(texte) {
  const zone = document.getElementById("message-parametres");
  zone.textContent = texte;
  zone.hidden = false;
}

// L'aperçu montre la répartition par statut, avec le choix en cours (non encore enregistré)
async function afficherApercu() {
  const type = document.getElementById("p-statuts").value;
  const valeurs = document.getElementById("p-valeurs").checked;
  try {
    const commandes = await appelAdmin("/commandes");
    const items = {};
    commandes.forEach(function (c) {
      items[c.libelleStatut] = (items[c.libelleStatut] || 0) + 1;
    });
    const donnees = Object.keys(items).map(l => ({ libelle: l, valeur: items[l] }));
    afficherGraphique(document.getElementById("apercu-graphique"), type, donnees, { valeurs: valeurs });
  } catch (erreur) {
    afficherMessage(erreur.message);
  }
}

function remplirFormulaire() {
  const p = lireParametresGraphiques();
  remplirChoix(document.getElementById("p-ventes"), CHOIX_GRAPHIQUES.typeVentes, p.typeVentes);
  remplirChoix(document.getElementById("p-statuts"), CHOIX_GRAPHIQUES.typeStatuts, p.typeStatuts);
  remplirChoix(document.getElementById("p-top"), CHOIX_GRAPHIQUES.typeTop, p.typeTop);
  document.getElementById("p-valeurs").checked = p.afficherValeurs;
}

function enregistrer(event) {
  event.preventDefault();
  sauvegarderParametresGraphiques({
    typeVentes: document.getElementById("p-ventes").value,
    typeStatuts: document.getElementById("p-statuts").value,
    typeTop: document.getElementById("p-top").value,
    afficherValeurs: document.getElementById("p-valeurs").checked
  });
  afficherMessage("Paramètres enregistrés. Ils s'appliquent à la page Rapports.");
  afficherApercu();
}

function reinitialiser() {
  localStorage.removeItem(CLE_PARAMETRES_GRAPHIQUES);
  remplirFormulaire();
  afficherMessage("Réglages par défaut rétablis.");
  afficherApercu();
}

function initialiser() {
  if (!document.getElementById("formulaire-parametres")) return;
  remplirFormulaire();
  document.getElementById("p-statuts").addEventListener("change", afficherApercu);
  document.getElementById("p-valeurs").addEventListener("change", afficherApercu);
  document.getElementById("formulaire-parametres").addEventListener("submit", enregistrer);
  document.getElementById("bouton-reinitialiser").addEventListener("click", reinitialiser);
  afficherApercu();
}

initialiser();
