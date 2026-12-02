/* =========================================================
   SAKINA — clients-admin.js
   Liste des clients construite à partir des commandes du
   serveur. Un client est identifié par son téléphone.
   ========================================================= */

let filtreRecurrent = false;
let telephoneOuvert = null;
let commandesServeur = [];

// Regroupe les commandes par téléphone, puis calcule les indicateurs de chaque client
function construireClients() {
  const parTelephone = new Map();

  commandesServeur.forEach(function (c) {
    const tel = c.client.telephone;
    if (!parTelephone.has(tel)) {
      parTelephone.set(tel, { telephone: tel, nom: c.client.nom, commandes: [] });
    }
    const fiche = parTelephone.get(tel);
    fiche.nom = c.client.nom;
    fiche.commandes.push(c);
  });

  return [...parTelephone.values()].map(function (fiche) {
    const commandesClient = fiche.commandes
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    // Une commande annulée ou expirée ne compte pas comme achat
    const valides = commandesClient.filter(c =>
      c.statutCommande !== "annulee" && c.statutCommande !== "expiree"
    );
    const payees = commandesClient.filter(c => c.statutPaiement === "payee");
    const enCours = valides.filter(c => c.statutCommande !== "livree");

    return {
      telephone: fiche.telephone,
      nom: fiche.nom,
      commandes: commandesClient,
      nbCommandes: valides.length,
      totalDepense: payees.reduce((somme, c) => somme + c.total, 0),
      enCours: enCours.length,
      derniereDate: commandesClient[0].date,
      recurrent: valides.length >= 2
    };
  }).sort((a, b) => new Date(b.derniereDate) - new Date(a.derniereDate));
}

function afficherResume(clients) {
  const recurrents = clients.filter(c => c.recurrent).length;
  document.getElementById("resume-clients").textContent =
    clients.length + " client(s), dont " + recurrents + " récurrent(s).";
}

function afficherTableau() {
  const corps = document.getElementById("corps-clients");
  corps.innerHTML = "";

  const tousLesClients = construireClients();
  afficherResume(tousLesClients);

  const clients = filtreRecurrent
    ? tousLesClients.filter(c => c.recurrent)
    : tousLesClients;

  if (clients.length === 0) {
    const ligne = document.createElement("tr");
    const cellule = document.createElement("td");
    cellule.colSpan = 6;
    cellule.textContent = "Aucun client à afficher.";
    ligne.appendChild(cellule);
    corps.appendChild(ligne);
    return;
  }

  clients.forEach(function (cl) {
    const ligne = document.createElement("tr");
    ligne.style.cursor = "pointer";
    ligne.addEventListener("click", function () {
      telephoneOuvert = cl.telephone;
      afficherFiche();
    });

    const cellNom = document.createElement("td");
    cellNom.textContent = cl.nom;
    if (cl.recurrent) {
      const badge = document.createElement("span");
      badge.className = "badge payee";
      badge.textContent = "Récurrent";
      cellNom.append(" ", badge);
    }

    const cellTel = document.createElement("td");
    cellTel.textContent = cl.telephone;

    const cellNb = document.createElement("td");
    cellNb.textContent = cl.nbCommandes;

    const cellTotal = document.createElement("td");
    cellTotal.textContent = formaterPrix(cl.totalDepense);

    const cellEnCours = document.createElement("td");
    cellEnCours.textContent = cl.enCours;

    const cellDate = document.createElement("td");
    cellDate.textContent = new Date(cl.derniereDate).toLocaleString("fr-FR");

    ligne.append(cellNom, cellTel, cellNb, cellTotal, cellEnCours, cellDate);
    corps.appendChild(ligne);
  });
}

// Fiche détaillée : toutes les commandes du client, avec un lien vers chacune
function afficherFiche() {
  const zone = document.getElementById("fiche-client");
  const cl = construireClients().find(c => c.telephone === telephoneOuvert);

  if (!cl) {
    zone.hidden = true;
    return;
  }

  zone.hidden = false;
  document.getElementById("titre-fiche").textContent = "Client : " + cl.nom;
  document.getElementById("infos-fiche").textContent =
    "Téléphone : " + cl.telephone +
    " · Commandes valides : " + cl.nbCommandes +
    " · Total encaissé : " + formaterPrix(cl.totalDepense);

  const liste = document.getElementById("commandes-client");
  liste.innerHTML = "";

  cl.commandes.forEach(function (c) {
    const li = document.createElement("li");

    const lien = document.createElement("a");
    lien.href = "commande.html?numero=" + encodeURIComponent(c.numero);
    lien.textContent = c.numero;

    const paiement = c.statutPaiement === "payee" ? "Payée" : "En attente";
    const resume = " — " + c.libelleStatut +
      " · " + paiement +
      " · " + formaterPrix(c.total) +
      " · " + new Date(c.date).toLocaleDateString("fr-FR");

    li.append(lien, resume);
    liste.appendChild(li);
  });

  zone.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function initialiser() {
  if (!document.getElementById("corps-clients")) return;

  document.getElementById("filtre-recurrent").addEventListener("change", function (event) {
    filtreRecurrent = event.target.checked;
    afficherTableau();
  });

  try {
    commandesServeur = await appelAdmin("/commandes");
    afficherTableau();
  } catch (erreur) {
    const zone = document.getElementById("resume-clients");
    zone.textContent = erreur.message;
    zone.className = "message-erreur";
  }
}

initialiser();
