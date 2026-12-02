/* =========================================================
   SAKINA — graphiques-rapports.js
   Alimente les graphiques de la page Rapports à partir des
   commandes du serveur, selon les préférences enregistrées.
   ========================================================= */

// Ventes payées par jour, sur les 7 derniers jours
function donneesVentesJours(commandes) {
  const items = [];
  for (let i = 6; i >= 0; i--) {
    const jour = new Date();
    jour.setHours(0, 0, 0, 0);
    jour.setDate(jour.getDate() - i);
    const suivant = new Date(jour);
    suivant.setDate(suivant.getDate() + 1);

    const total = commandes
      .filter(function (c) {
        const d = new Date(c.date);
        return c.statutPaiement === "payee" && d >= jour && d < suivant;
      })
      .reduce((s, c) => s + c.total, 0);

    items.push({
      libelle: jour.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }),
      valeur: total
    });
  }
  return items;
}

// Répartition des commandes par statut
function donneesStatuts(commandes) {
  const compte = {};
  commandes.forEach(function (c) {
    const libelle = c.libelleStatut || c.statutCommande;
    compte[libelle] = (compte[libelle] || 0) + 1;
  });
  return Object.keys(compte).map(function (libelle) {
    return { libelle: libelle, valeur: compte[libelle] };
  });
}

// Top 5 des articles payés, par quantité vendue
function donneesTop(commandes) {
  const cumul = {};
  commandes
    .filter(c => c.statutPaiement === "payee")
    .forEach(function (c) {
      c.lignes.forEach(function (l) {
        const libelle = l.nom + " " + l.taille;
        cumul[libelle] = (cumul[libelle] || 0) + l.quantite;
      });
    });

  return Object.keys(cumul)
    .map(libelle => ({ libelle: libelle, valeur: cumul[libelle] }))
    .sort((a, b) => b.valeur - a.valeur)
    .slice(0, 5);
}

async function rendreGraphiquesRapports() {
  const p = lireParametresGraphiques();

  try {
    const commandes = await appelAdmin("/commandes");

    afficherGraphique(document.getElementById("graph-ventes"), p.typeVentes,
      donneesVentesJours(commandes), { valeurs: p.afficherValeurs, unite: "FCFA" });

    afficherGraphique(document.getElementById("graph-statuts"), p.typeStatuts,
      donneesStatuts(commandes), { valeurs: p.afficherValeurs });

    afficherGraphique(document.getElementById("graph-top"), p.typeTop,
      donneesTop(commandes), { valeurs: p.afficherValeurs });
  } catch (erreur) {
    ["graph-ventes", "graph-statuts", "graph-top"].forEach(function (id) {
      const zone = document.getElementById(id);
      if (zone) zone.textContent = erreur.message;
    });
  }
}

if (document.getElementById("graph-ventes")) {
  rendreGraphiquesRapports();
}

// Évolution du chiffre d'affaires, jour par jour, sur le mois en cours
async function rendreEvolutionMois() {
  const zone = document.getElementById("graph-evolution");
  if (!zone) return;

  try {
    const commandes = await appelAdmin("/commandes");
    const maintenant = new Date();
    const jours = maintenant.getDate();
    const items = [];

    for (let j = 1; j <= jours; j++) {
      const debut = new Date(maintenant.getFullYear(), maintenant.getMonth(), j);
      const fin = new Date(maintenant.getFullYear(), maintenant.getMonth(), j + 1);
      const total = commandes
        .filter(c => c.statutPaiement === "payee" && new Date(c.date) >= debut && new Date(c.date) < fin)
        .reduce((s, c) => s + c.total, 0);
      items.push({ libelle: String(j), valeur: total });
    }

    const p = lireParametresGraphiques();
    afficherGraphique(zone, p.typeVentes, items, { valeurs: p.afficherValeurs, unite: "FCFA" });
  } catch (erreur) {
    zone.textContent = erreur.message;
  }
}

rendreEvolutionMois();

