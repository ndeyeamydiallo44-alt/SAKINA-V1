/* =========================================================
   SAKINA — stockage.js
   Fonctions partagées : panier, commandes, réservations,
   produits modifiés, stock. Provisoire : tout est stocké
   dans le navigateur. Le serveur prendra le relais plus tard.
   ========================================================= */

const CLE_PANIER = "sakina-panier";
const CLE_COMMANDES = "sakina-commandes";
const DUREE_RESERVATION_MS = 2 * 60 * 60 * 1000; // 2 heures

// ---------- Outils généraux ----------

function formaterPrix(montant) {
  return montant.toLocaleString("fr-FR") + " FCFA";
}

// Enlève espaces et préfixe +221 : « +221 77 123 45 67 » devient « 771234567 »
function normaliserTelephone(telephone) {
  return telephone.replace(/\s/g, "").replace(/^\+221/, "");
}

// Retrouve une variante dans donnees.js
function trouverVariante(produitId, taille) {
  const produit = produits.find(p => p.id === produitId);
  return produit ? produit.variantes.find(v => v.taille === taille) : null;
}

// ---------- Libellés des statuts (admin et suivi) ----------
const LIBELLES_STATUT_ADMIN = {
  "enregistree": "Enregistrée",
  "acceptee": "Acceptée",
  "en-preparation": "En préparation",
  "prete": "Prête",
  "expediee": "Expédiée",
  "livree": "Livrée ou récupérée",
  "annulee": "Annulée",
  "expiree": "Expirée"
};

// ---------- Panier (ne réserve PAS le stock) ----------

function lirePanier() {
  return JSON.parse(localStorage.getItem(CLE_PANIER) || "[]");
}

function sauvegarderPanier(panier) {
  localStorage.setItem(CLE_PANIER, JSON.stringify(panier));
}

function quantiteDansPanier(produitId, taille) {
  const ligne = lirePanier().find(l => l.produitId === produitId && l.taille === taille);
  return ligne ? ligne.quantite : 0;
}

function ajouterAuPanier(produit, variante, quantite) {
  const panier = lirePanier();
  const ligne = panier.find(l => l.produitId === produit.id && l.taille === variante.taille);

  if (ligne) {
    ligne.quantite += quantite;
  } else {
    panier.push({
      produitId: produit.id,
      nom: produit.nom,
      prix: produit.prix,
      taille: variante.taille,
      statut: variante.statut,
      delai: variante.delai || null,
      quantite: quantite
    });
  }
  sauvegarderPanier(panier);
}

// ---------- Commandes et réservations ----------

function lireCommandes() {
  return JSON.parse(localStorage.getItem(CLE_COMMANDES) || "[]");
}

function sauvegarderCommandes(commandes) {
  localStorage.setItem(CLE_COMMANDES, JSON.stringify(commandes));
}

// Provisoire : le serveur garantira que le numéro est unique
function genererNumeroCommande() {
  return "SK-" + Math.floor(100000 + Math.random() * 900000);
}

// Quantité réservée par des commandes non payées et encore valables.
// Une commande payée est déjà sortie du stock physique : elle ne bloque plus rien.
function quantiteBloquee(produitId, taille) {
  const maintenant = Date.now();
  return lireCommandes()
    .filter(c => c.statutCommande !== "annulee" && c.statutCommande !== "expiree")
    .filter(c => c.statutPaiement !== "payee" && new Date(c.expiration).getTime() > maintenant)
    .reduce(function (total, c) {
      const ligne = c.lignes.find(l => l.produitId === produitId && l.taille === taille);
      return total + (ligne ? ligne.quantite : 0);
    }, 0);
}

// Libère les réservations dont le délai de 2 heures est dépassé sans paiement
function actualiserCommandes() {
  const maintenant = Date.now();
  const commandes = lireCommandes();
  let modifie = false;

  commandes.forEach(function (c) {
    if (c.statutPaiement === "en-attente" &&
        c.statutCommande !== "annulee" &&
        c.statutCommande !== "expiree" &&
        new Date(c.expiration).getTime() <= maintenant) {
      c.statutCommande = "expiree";
      c.historique.push({ date: new Date().toISOString(), action: "Réservation expirée" });
      modifie = true;
    }
  });

  if (modifie) sauvegarderCommandes(commandes);
  return commandes;
}

// ---------- Produits : modifications et ajouts faits depuis l'administration ----------
const CLE_MODIFS_PRODUITS = "sakina-produits-modifs";
const CLE_NOUVEAUX_PRODUITS = "sakina-produits-nouveaux";

function lireModifsProduits() {
  return JSON.parse(localStorage.getItem(CLE_MODIFS_PRODUITS) || "{}");
}

function sauvegarderModifsProduits(modifs) {
  localStorage.setItem(CLE_MODIFS_PRODUITS, JSON.stringify(modifs));
}

function lireNouveauxProduits() {
  return JSON.parse(localStorage.getItem(CLE_NOUVEAUX_PRODUITS) || "[]");
}

function sauvegarderNouveauxProduits(liste) {
  localStorage.setItem(CLE_NOUVEAUX_PRODUITS, JSON.stringify(liste));
}

// Appliqué une seule fois, au chargement, sur les pages qui lisent donnees.js
if (typeof produits !== "undefined") {
  lireNouveauxProduits().forEach(function (p) {
    if (!produits.some(x => x.id === p.id)) produits.push(p);
  });

  const modifs = lireModifsProduits();
  produits.forEach(function (p) {
    if (modifs[p.id]) Object.assign(p, modifs[p.id]);
  });
}

// ---------- Stock : mouvements et seuils ----------
const CLE_MOUVEMENTS = "sakina-mouvements";
const CLE_SEUILS = "sakina-seuils";

function lireMouvements() {
  return JSON.parse(localStorage.getItem(CLE_MOUVEMENTS) || "[]");
}

function sauvegarderMouvements(liste) {
  localStorage.setItem(CLE_MOUVEMENTS, JSON.stringify(liste));
}

function lireSeuils() {
  return JSON.parse(localStorage.getItem(CLE_SEUILS) || "{}");
}

function sauvegarderSeuils(seuils) {
  localStorage.setItem(CLE_SEUILS, JSON.stringify(seuils));
}

// Enregistre les variantes d'un produit après un changement de stock
function sauvegarderVariantesProduit(produit) {
  const modifs = lireModifsProduits();
  modifs[produit.id] = Object.assign({}, modifs[produit.id], { variantes: produit.variantes });
  sauvegarderModifsProduits(modifs);
}
// ---------- Appels au serveur SAKINA ----------
const ADRESSE_SERVEUR = "http://localhost:3000/api";

async function appelServeur(chemin, options) {
  const reponse = await fetch(ADRESSE_SERVEUR + chemin, Object.assign({
    headers: { "Content-Type": "application/json" }
  }, options || {}));

  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    throw new Error(donnees.erreur || "Erreur du serveur (" + reponse.status + ").");
  }
  return donnees;
}

// Crée la commande sur le serveur : c'est lui qui vérifie le stock et réserve 2 heures
function envoyerCommandeAuServeur(donnees) {
  return appelServeur("/commandes", {
    method: "POST",
    body: JSON.stringify(donnees)
  });
}

// Suivi : le serveur vérifie le numéro ET le téléphone
function suivreCommandeSurServeur(numero, telephone) {
  const params = new URLSearchParams({ numero: numero, telephone: telephone });
  return appelServeur("/commandes/suivi?" + params.toString());
}
// ---------- Catalogue lu sur le serveur ----------
// Remplace le contenu de « produits » par les données du serveur.
// Si le serveur est arrêté, on garde les produits de donnees.js.
async function chargerProduitsDepuisServeur() {
  if (typeof produits === "undefined") return;
  try {
    const reponse = await fetch(ADRESSE_SERVEUR + "/produits");
    if (!reponse.ok) throw new Error("Catalogue indisponible");
    const liste = await reponse.json();
    produits.length = 0;
    liste.forEach(p => produits.push(p));
  } catch (erreur) {
    // Serveur indisponible : la boutique reste utilisable avec donnees.js
  }
}

const pretProduits = chargerProduitsDepuisServeur();
