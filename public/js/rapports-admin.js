/* =========================================================
   SAKINA — rapports-admin.js
   Activité calculée à partir des commandes du serveur.
   Les approvisionnements restent dans le navigateur, en
   attendant leur migration.
   ========================================================= */

const CLE_APPRO_RAPPORT = "sakina-approvisionnements";

const LIBELLES_APPRO_RAPPORT = {
  "a-commander": "À commander",
  "commande": "Commandé",
  "en-attente": "En attente de réception",
  "partiel": "Partiellement reçu",
  "retarde": "Retardé"
};

function cellule(valeur) {
  const td = document.createElement("td");
  td.textContent = valeur;
  return td;
}

function vide(corps, colonnes, message) {
  const ligne = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = colonnes;
  td.textContent = message;
  ligne.appendChild(td);
  corps.appendChild(ligne);
}

function debutDuJour(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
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

function afficherIndicateurs(commandes) {
  const zone = document.getElementById("indicateurs-rapports");
  zone.innerHTML = "";

  const payees = commandes.filter(c => c.statutPaiement === "payee");
  const maintenant = new Date();
  const aujourdhui = debutDuJour(maintenant);
  const debutSemaine = new Date(aujourdhui);
  debutSemaine.setDate(debutSemaine.getDate() - 6);
  const debutMois = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1);

  const caDepuis = (d) => payees
    .filter(c => new Date(c.date) >= d)
    .reduce((somme, c) => somme + c.total, 0);
  const nbDepuis = (d) => payees.filter(c => new Date(c.date) >= d).length;

  const attente = commandes.filter(c =>
    c.statutPaiement !== "payee" &&
    c.statutCommande !== "annulee" &&
    c.statutCommande !== "expiree"
  );

  [
    ["CA aujourd'hui", formaterPrix(caDepuis(aujourdhui))],
    ["CA des 7 derniers jours", formaterPrix(caDepuis(debutSemaine))],
    ["CA du mois", formaterPrix(caDepuis(debutMois))],
    ["Commandes payées du mois", nbDepuis(debutMois)],
    ["Paiements en attente", attente.length],
    ["Commandes annulées", commandes.filter(c => c.statutCommande === "annulee").length],
    ["Réservations expirées", commandes.filter(c => c.statutCommande === "expiree").length]
  ].forEach(el => zone.appendChild(creerIndicateur(el[0], el[1])));
}

function afficherJours(commandes) {
  const corps = document.getElementById("corps-jours");
  corps.innerHTML = "";
  const payees = commandes.filter(c => c.statutPaiement === "payee");

  for (let i = 6; i >= 0; i--) {
    const jour = debutDuJour(new Date());
    jour.setDate(jour.getDate() - i);
    const suivant = new Date(jour);
    suivant.setDate(suivant.getDate() + 1);

    const du = payees.filter(c => {
      const d = new Date(c.date);
      return d >= jour && d < suivant;
    });

    const ligne = document.createElement("tr");
    ligne.append(
      cellule(jour.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })),
      cellule(du.length),
      cellule(formaterPrix(du.reduce((somme, c) => somme + c.total, 0)))
    );
    corps.appendChild(ligne);
  }
}

// Quantités vendues par produit et taille, à partir des commandes payées
function quantitesVendues(commandes) {
  const cumul = new Map();
  commandes
    .filter(c => c.statutPaiement === "payee")
    .forEach(function (c) {
      c.lignes.forEach(function (l) {
        const cle = l.nom + "|" + l.taille;
        const entree = cumul.get(cle) || { nom: l.nom, taille: l.taille, quantite: 0, ca: 0 };
        entree.quantite += l.quantite;
        entree.ca += l.prix * l.quantite;
        cumul.set(cle, entree);
      });
    });
  return cumul;
}

function afficherTop(commandes) {
  const corps = document.getElementById("corps-top");
  corps.innerHTML = "";

  const vendus = [...quantitesVendues(commandes).values()]
    .sort((a, b) => b.quantite - a.quantite);

  if (vendus.length === 0) {
    vide(corps, 4, "Aucune vente pour le moment.");
    return;
  }

  vendus.slice(0, 5).forEach(function (v) {
    const ligne = document.createElement("tr");
    ligne.append(cellule(v.nom), cellule(v.taille), cellule(v.quantite), cellule(formaterPrix(v.ca)));
    corps.appendChild(ligne);
  });
}

// Variantes peu vendues : sert à repérer ce qui ne se vend pas
function afficherPeuVendus(commandes) {
  const corps = document.getElementById("corps-peu");
  corps.innerHTML = "";

  const cumul = quantitesVendues(commandes);
  const libelleStatut = { "en-stock": "En stock", "sur-commande": "Sur commande", "epuise": "Épuisé" };

  fetchProduitsPourRapport().then(function (produitsServeur) {
    const toutes = [];
    produitsServeur.filter(p => !p.archive).forEach(function (p) {
      p.variantes.forEach(function (v) {
        const entree = cumul.get(p.nom + "|" + v.taille);
        toutes.push({ nom: p.nom, taille: v.taille, quantite: entree ? entree.quantite : 0, statut: v.statut });
      });
    });
    toutes.sort((a, b) => a.quantite - b.quantite);

    if (toutes.length === 0) {
      vide(corps, 4, "Aucun produit à afficher.");
      return;
    }

    toutes.slice(0, 5).forEach(function (t) {
      const ligne = document.createElement("tr");
      ligne.append(cellule(t.nom), cellule(t.taille), cellule(t.quantite), cellule(libelleStatut[t.statut]));
      corps.appendChild(ligne);
    });
  });
}

async function fetchProduitsPourRapport() {
  return appelAdmin("/produits");
}

function afficherAnnulees(commandes) {
  const corps = document.getElementById("corps-annulees");
  corps.innerHTML = "";

  const liste = commandes
    .filter(c => c.statutCommande === "annulee" || c.statutCommande === "expiree")
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  if (liste.length === 0) {
    vide(corps, 4, "Aucune commande annulée ou expirée.");
    return;
  }

  liste.forEach(function (c) {
    const ligne = document.createElement("tr");
    ligne.append(
      cellule(c.numero),
      cellule(c.client.nom),
      cellule(new Date(c.date).toLocaleString("fr-FR")),
      cellule(c.libelleStatut)
    );
    corps.appendChild(ligne);
  });
}

function afficherApprovisionnements() {
  const corps = document.getElementById("corps-appro-cours");
  corps.innerHTML = "";

  const demandes = (JSON.parse(localStorage.getItem(CLE_APPRO_RAPPORT) || "[]"))
    .filter(a => LIBELLES_APPRO_RAPPORT[a.statut]);

  if (demandes.length === 0) {
    vide(corps, 5, "Aucun approvisionnement en cours.");
    return;
  }

  demandes.forEach(function (a) {
    const ligne = document.createElement("tr");
    ligne.append(
      cellule(a.id),
      cellule(a.produitId + " — taille " + a.taille),
      cellule(a.fournisseur),
      cellule(a.quantite - (a.recu || 0)),
      cellule(LIBELLES_APPRO_RAPPORT[a.statut])
    );
    corps.appendChild(ligne);
  });
}

async function rafraichir() {
  try {
    const commandes = await appelAdmin("/commandes");
    afficherIndicateurs(commandes);
    afficherJours(commandes);
    afficherTop(commandes);
    afficherPeuVendus(commandes);
    afficherAnnulees(commandes);
    afficherApprovisionnements();
  } catch (erreur) {
    const zone = document.getElementById("indicateurs-rapports");
    zone.innerHTML = "";
    const message = document.createElement("p");
    message.className = "message-erreur";
    message.textContent = erreur.message;
    zone.appendChild(message);
  }
}

const INTERVALLE_RAFRAICHISSEMENT_MS = 30000;

function initialiser() {
  if (!document.getElementById("indicateurs-rapports")) return;
  rafraichir();
  // Relit le serveur à intervalles réguliers, sans recharger la page
  setInterval(rafraichir, INTERVALLE_RAFRAICHISSEMENT_MS);
}

initialiser();

