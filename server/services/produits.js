/* =========================================================
   SAKINA — services/produits.js
   Catalogue géré par l'administratrice : créer, modifier,
   archiver, photo, stock, prix par taille, ajout de taille.
   ========================================================= */

const base = require("../db");

const STATUTS = ["en-stock", "sur-commande", "epuise"];
const PHOTO_MAX = 1500000;

function erreurMetier(message, statut) {
  return Object.assign(new Error(message), { statut: statut || 409, metier: true });
}

function estEntier(valeur) {
  return typeof valeur === "number" && Number.isInteger(valeur);
}

function validerPhoto(valeur) {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  if (typeof valeur !== "string" || !valeur.startsWith("data:image/")) {
    throw erreurMetier("La photo doit être une image.", 400);
  }
  if (valeur.length > PHOTO_MAX) {
    throw erreurMetier("La photo est trop lourde. Choisissez une image plus petite.", 400);
  }
  return valeur;
}

function lireChamps(d) {
  const nom = String(d.nom || "").trim();
  const reference = String(d.reference || "").trim();
  const categorie = String(d.categorie || "").trim();
  const description = String(d.description || "").trim();

  if (nom.length < 2) throw erreurMetier("Indiquez le nom du produit.", 400);
  if (reference === "") throw erreurMetier("Indiquez la référence.", 400);
  if (categorie === "") throw erreurMetier("Indiquez la catégorie.", 400);
  if (!estEntier(d.prix) || d.prix < 0) {
    throw erreurMetier("Le prix de vente doit être un nombre entier positif.", 400);
  }

  let prixAchat = null;
  if (d.prixAchat !== null && d.prixAchat !== undefined) {
    if (!estEntier(d.prixAchat) || d.prixAchat < 0) {
      throw erreurMetier("Le prix d'achat doit être un nombre entier positif.", 400);
    }
    prixAchat = d.prixAchat;
  }

  return {
    nom: nom,
    reference: reference,
    categorie: categorie,
    prix: d.prix,
    prixAchat: prixAchat,
    description: description || null,
    archive: d.archive === true ? 1 : 0
  };
}

// Prix propre à une taille : vide = on garde le prix du produit
function validerPrixVariante(valeur, taille) {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  const prix = Number(valeur);
  if (!estEntier(prix) || prix < 0) {
    throw erreurMetier("Taille " + taille + " : le prix doit être un nombre entier positif (ou vide).", 400);
  }
  return prix;
}

// Une taille : en-stock exige une quantité, sur-commande exige un délai, épuisé ne garde rien
function validerVariante(v) {
  const taille = String(v.taille || "").trim();
  if (taille === "") throw erreurMetier("Chaque taille doit avoir un nom.", 400);
  if (!STATUTS.includes(v.statut)) throw erreurMetier("Statut de taille invalide.", 400);
  const prix = validerPrixVariante(v.prix, taille);

  if (v.statut === "en-stock") {
    const quantite = v.quantite === "" || v.quantite === null || v.quantite === undefined
      ? NaN
      : Number(v.quantite);
    if (!estEntier(quantite) || quantite < 0) {
      throw erreurMetier("Taille " + taille + " : indiquez une quantité entière (0 ou plus).", 400);
    }
    return { taille: taille, statut: v.statut, quantite: quantite, delai: null, prix: prix };
  }

  if (v.statut === "sur-commande") {
    const delai = String(v.delai || "").trim();
    if (delai === "") {
      throw erreurMetier("Taille " + taille + " : indiquez le délai d'approvisionnement.", 400);
    }
    return { taille: taille, statut: v.statut, quantite: null, delai: delai, prix: prix };
  }

  return { taille: taille, statut: "epuise", quantite: null, delai: null, prix: prix };
}

function quantiteReservee(produitId, taille) {
  return base.prepare(`
    SELECT COALESCE(SUM(l.quantite), 0) AS total
    FROM lignes_commande l
    JOIN commandes c ON c.numero = l.numero
    WHERE l.produit_id = ? AND l.taille = ? AND l.statut = 'en-stock'
      AND c.statut_paiement != 'payee'
      AND c.statut_commande NOT IN ('annulee', 'expiree')
      AND c.expiration > ?
  `).get(produitId, taille, new Date().toISOString()).total;
}

function lire(id) {
  const p = base.prepare("SELECT * FROM produits WHERE id = ?").get(id);
  if (!p) return null;

  const variantes = base.prepare(
    "SELECT taille, statut, quantite, delai, prix FROM variantes WHERE produit_id = ? ORDER BY taille"
  ).all(id);

  return {
    id: p.id,
    nom: p.nom,
    reference: p.reference,
    categorie: p.categorie,
    prix: p.prix,
    prixAchat: p.prix_achat,
    description: p.description || "",
    photo: p.photo || null,
    nouveaute: p.nouveaute,
    archive: !!p.archive,
    variantes: variantes.map(v => ({
      taille: v.taille,
      statut: v.statut,
      quantite: v.quantite,
      delai: v.delai,
      prix: v.prix
    }))
  };
}

function listerTous() {
  return base.prepare("SELECT id FROM produits ORDER BY nouveaute DESC, id")
    .all()
    .map(l => lire(l.id));
}

function creer(d) {
  const champs = lireChamps(d);
  const tailles = Array.isArray(d.tailles)
    ? [...new Set(d.tailles.map(t => String(t).trim()).filter(t => t !== ""))]
    : [];

  if (tailles.length === 0) {
    throw erreurMetier("Indiquez au moins une taille, par exemple S, M, L.", 400);
  }
  if (base.prepare("SELECT 1 FROM produits WHERE reference = ?").get(champs.reference)) {
    throw erreurMetier("Cette référence existe déjà. Choisissez-en une autre.");
  }

  const photo = validerPhoto(d.photo);

  const id = base.transaction(function () {
    const nouvelId = base.prepare("SELECT COALESCE(MAX(id), 0) + 1 AS id FROM produits").get().id;
    const nouveaute = base.prepare("SELECT COALESCE(MAX(nouveaute), 0) + 1 AS n FROM produits").get().n;

    base.prepare(`
      INSERT INTO produits (id, nom, reference, categorie, prix, prix_achat, description, photo, nouveaute, archive)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      nouvelId, champs.nom, champs.reference, champs.categorie, champs.prix,
      champs.prixAchat, champs.description, photo, nouveaute, champs.archive
    );

    tailles.forEach(function (taille) {
      base.prepare(
        "INSERT INTO variantes (produit_id, taille, statut, quantite, delai, prix) VALUES (?, ?, 'epuise', NULL, NULL, NULL)"
      ).run(nouvelId, taille);
    });

    return nouvelId;
  })();

  return lire(id);
}

function modifier(id, d) {
  if (!base.prepare("SELECT 1 FROM produits WHERE id = ?").get(id)) {
    throw erreurMetier("Ce produit n'existe pas.", 404);
  }

  const champs = lireChamps(d);
  if (base.prepare("SELECT 1 FROM produits WHERE reference = ? AND id != ?").get(champs.reference, id)) {
    throw erreurMetier("Cette référence est déjà utilisée par un autre produit.");
  }

  const photo = d.photo === undefined ? undefined : validerPhoto(d.photo);
  const variantes = Array.isArray(d.variantes) ? d.variantes.map(validerVariante) : null;

  base.transaction(function () {
    base.prepare(`
      UPDATE produits
      SET nom = ?, reference = ?, categorie = ?, prix = ?, prix_achat = ?, description = ?, archive = ?
      WHERE id = ?
    `).run(
      champs.nom, champs.reference, champs.categorie, champs.prix,
      champs.prixAchat, champs.description, champs.archive, id
    );

    if (photo !== undefined) {
      base.prepare("UPDATE produits SET photo = ? WHERE id = ?").run(photo, id);
    }

    if (variantes) {
      variantes.forEach(function (v) {
        if (v.statut === "en-stock") {
          const reservee = quantiteReservee(id, v.taille);
          if (v.quantite < reservee) {
            throw erreurMetier(
              "Taille " + v.taille + " : impossible de descendre sous les " +
              reservee + " exemplaire(s) déjà réservés."
            );
          }
        }

        const resultat = base.prepare(`
          UPDATE variantes SET statut = ?, quantite = ?, delai = ?, prix = ?
          WHERE produit_id = ? AND taille = ?
        `).run(v.statut, v.quantite, v.delai, v.prix, id, v.taille);

        if (resultat.changes === 0) {
          throw erreurMetier("La taille " + v.taille + " n'existe pas pour ce produit.", 400);
        }
      });
    }
  })();

  return lire(id);
}

// Ajoute une taille à un produit existant
function ajouterTaille(id, d) {
  if (!base.prepare("SELECT 1 FROM produits WHERE id = ?").get(id)) {
    throw erreurMetier("Ce produit n'existe pas.", 404);
  }

  const v = validerVariante(d);
  if (base.prepare("SELECT 1 FROM variantes WHERE produit_id = ? AND taille = ?").get(id, v.taille)) {
    throw erreurMetier("La taille " + v.taille + " existe déjà pour ce produit.");
  }

  base.prepare(`
    INSERT INTO variantes (produit_id, taille, statut, quantite, delai, prix)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, v.taille, v.statut, v.quantite, v.delai, v.prix);

  return lire(id);
}

module.exports = { listerTous, lire, creer, modifier, ajouterTaille };
