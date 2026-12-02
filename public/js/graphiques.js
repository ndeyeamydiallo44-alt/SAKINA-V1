/* =========================================================
   SAKINA — graphiques.js
   Dessine les graphiques en SVG, sans bibliothèque externe :
   histogramme, courbe, camembert, anneau, demi-cercle.
   Les préférences de l'administratrice sont lues ici.
   ========================================================= */

const CLE_PARAMETRES_GRAPHIQUES = "sakina-parametres-graphiques";

const PARAMETRES_GRAPHIQUES_PAR_DEFAUT = {
  typeVentes: "barres",
  typeStatuts: "camembert",
  typeTop: "barres",
  afficherValeurs: true
};

const PALETTE_GRAPHIQUES = ["#1f5c45", "#c9a227", "#4f8f74", "#e0c35c", "#2d3e36", "#a8b8ae", "#8a6d12"];

const SVG_NS = "http://www.w3.org/2000/svg";

// ---------- Préférences ----------

function lireParametresGraphiques() {
  const enregistres = JSON.parse(localStorage.getItem(CLE_PARAMETRES_GRAPHIQUES) || "{}");
  return Object.assign({}, PARAMETRES_GRAPHIQUES_PAR_DEFAUT, enregistres);
}

function sauvegarderParametresGraphiques(parametres) {
  localStorage.setItem(CLE_PARAMETRES_GRAPHIQUES, JSON.stringify(parametres));
}

// ---------- Outils SVG ----------

function creerSvg(largeur, hauteur) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + largeur + " " + hauteur);
  svg.setAttribute("role", "img");
  svg.setAttribute("class", "graphique-svg");
  return svg;
}

function creerElementSvg(nom, attributs) {
  const el = document.createElementNS(SVG_NS, nom);
  Object.keys(attributs).forEach(function (cle) {
    el.setAttribute(cle, attributs[cle]);
  });
  return el;
}

function creerTexteSvg(x, y, contenu, classe, ancre) {
  const t = creerElementSvg("text", {
    x: x,
    y: y,
    class: classe || "etiquette-graphique",
    "text-anchor": ancre || "middle"
  });
  t.textContent = contenu;
  return t;
}

// Info-bulle affichée au survol d'un élément
function ajouterInfoBulle(el, texte) {
  const titre = creerElementSvg("title", {});
  titre.textContent = texte;
  el.appendChild(titre);
}

function couleurGraphique(i) {
  return PALETTE_GRAPHIQUES[i % PALETTE_GRAPHIQUES.length];
}

function formaterValeurGraphique(valeur, unite) {
  return valeur.toLocaleString("fr-FR") + (unite ? " " + unite : "");
}

function raccourcir(texte, max) {
  return texte.length > max ? texte.slice(0, max - 1) + "…" : texte;
}

// ---------- Histogramme ----------

function dessinerBarres(items, opts) {
  const L = 600;
  const H = 300;
  const marge = { haut: 30, bas: 60, gauche: 50, droite: 10 };
  const zoneL = L - marge.gauche - marge.droite;
  const zoneH = H - marge.haut - marge.bas;
  const max = Math.max.apply(null, items.map(i => i.valeur).concat([1]));
  const pas = zoneL / items.length;
  const largeur = pas * 0.6;
  const svg = creerSvg(L, H);

  svg.appendChild(creerElementSvg("line", {
    x1: marge.gauche, y1: H - marge.bas, x2: L - marge.droite, y2: H - marge.bas, class: "axe"
  }));

  items.forEach(function (item, i) {
    const hauteur = (item.valeur / max) * zoneH;
    const x = marge.gauche + i * pas + (pas - largeur) / 2;
    const y = H - marge.bas - hauteur;

    const barre = creerElementSvg("rect", {
      x: x, y: y, width: largeur, height: Math.max(hauteur, 0), rx: 4, fill: couleurGraphique(i)
    });
    ajouterInfoBulle(barre, item.libelle + " : " + formaterValeurGraphique(item.valeur, opts.unite));
    svg.appendChild(barre);

    if (opts.valeurs) {
      svg.appendChild(creerTexteSvg(x + largeur / 2, y - 8, formaterValeurGraphique(item.valeur, opts.unite)));
    }
    svg.appendChild(creerTexteSvg(x + largeur / 2, H - marge.bas + 20, raccourcir(item.libelle, 14)));
  });

  return svg;
}

// ---------- Courbe ----------

function dessinerLigne(items, opts) {
  const L = 600;
  const H = 300;
  const marge = { haut: 30, bas: 60, gauche: 50, droite: 20 };
  const zoneL = L - marge.gauche - marge.droite;
  const zoneH = H - marge.haut - marge.bas;
  const max = Math.max.apply(null, items.map(i => i.valeur).concat([1]));
  const pas = items.length > 1 ? zoneL / (items.length - 1) : 0;
  const svg = creerSvg(L, H);

  svg.appendChild(creerElementSvg("line", {
    x1: marge.gauche, y1: H - marge.bas, x2: L - marge.droite, y2: H - marge.bas, class: "axe"
  }));

  const points = items.map(function (item, i) {
    return {
      x: marge.gauche + i * pas,
      y: H - marge.bas - (item.valeur / max) * zoneH,
      item: item
    };
  });

  svg.appendChild(creerElementSvg("polyline", {
    points: points.map(p => p.x + "," + p.y).join(" "),
    fill: "none",
    stroke: PALETTE_GRAPHIQUES[0],
    "stroke-width": 3,
    "stroke-linejoin": "round"
  }));

  points.forEach(function (p, i) {
    const point = creerElementSvg("circle", { cx: p.x, cy: p.y, r: 6, fill: couleurGraphique(i) });
    ajouterInfoBulle(point, p.item.libelle + " : " + formaterValeurGraphique(p.item.valeur, opts.unite));
    svg.appendChild(point);

    if (opts.valeurs) {
      svg.appendChild(creerTexteSvg(p.x, p.y - 12, formaterValeurGraphique(p.item.valeur, opts.unite)));
    }
    svg.appendChild(creerTexteSvg(p.x, H - marge.bas + 20, raccourcir(p.item.libelle, 14)));
  });

  return svg;
}

// ---------- Camembert, anneau, demi-cercle ----------

// Chemin d'un secteur : anneau si rInt > 0, part de camembert sinon
function cheminSecteur(cx, cy, rExt, rInt, a1, a2) {
  const grand = a2 - a1 > Math.PI ? 1 : 0;
  const point = function (r, a) { return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const ext1 = point(rExt, a1);
  const ext2 = point(rExt, a2);

  if (rInt <= 0) {
    return "M " + cx + " " + cy +
      " L " + ext1[0] + " " + ext1[1] +
      " A " + rExt + " " + rExt + " 0 " + grand + " 1 " + ext2[0] + " " + ext2[1] + " Z";
  }

  const int1 = point(rInt, a1);
  const int2 = point(rInt, a2);
  return "M " + ext1[0] + " " + ext1[1] +
    " A " + rExt + " " + rExt + " 0 " + grand + " 1 " + ext2[0] + " " + ext2[1] +
    " L " + int2[0] + " " + int2[1] +
    " A " + rInt + " " + rInt + " 0 " + grand + " 0 " + int1[0] + " " + int1[1] + " Z";
}

function dessinerCirculaire(items, ratioInterne, opts, demi) {
  const L = 300;
  const H = demi ? 170 : 300;
  const cx = 150;
  const cy = 150;
  const rExt = 130;
  const rInt = rExt * ratioInterne;
  const total = items.reduce((s, i) => s + i.valeur, 0);
  const debut = demi ? -Math.PI : -Math.PI / 2;
  const etendue = demi ? Math.PI : 2 * Math.PI;
  const svg = creerSvg(L, H);

  let angle = debut;
  items.forEach(function (item, i) {
    const part = (item.valeur / total) * etendue;
    let fin = angle + part;
    // Un secteur qui fait tout le tour doit rester un arc ouvert pour être visible
    if (part >= etendue - 1e-6) fin = angle + etendue - 0.001;

    const secteur = creerElementSvg("path", {
      d: cheminSecteur(cx, cy, rExt, rInt, angle, fin),
      fill: couleurGraphique(i),
      class: "secteur"
    });
    ajouterInfoBulle(secteur, item.libelle + " : " + formaterValeurGraphique(item.valeur, opts.unite) +
      " (" + Math.round((item.valeur / total) * 100) + " %)");
    svg.appendChild(secteur);
    angle += part;
  });

  // Total affiché au centre de l'anneau ou du demi-cercle
  if (ratioInterne > 0) {
    svg.appendChild(creerTexteSvg(cx, demi ? cy - 25 : cy - 4,
      formaterValeurGraphique(total, opts.unite), "valeur-centre"));
    svg.appendChild(creerTexteSvg(cx, demi ? cy - 3 : cy + 18, "Total"));
  }

  return svg;
}

// Légende sous les camemberts : pastille de couleur, libellé, valeur et pourcentage
function legende(items, total, opts) {
  const liste = document.createElement("ul");
  liste.className = "legende-graphique";

  items.forEach(function (item, i) {
    const li = document.createElement("li");

    const pastille = document.createElement("span");
    pastille.className = "pastille-legende";
    pastille.style.background = couleurGraphique(i);

    const texte = document.createElement("span");
    const pourcentage = Math.round((item.valeur / total) * 100);
    texte.textContent = item.libelle + " : " +
      formaterValeurGraphique(item.valeur, opts.unite) + " (" + pourcentage + " %)";

    li.append(pastille, texte);
    liste.appendChild(li);
  });

  return liste;
}

// ---------- Point d'entrée : affiche le bon graphique dans un conteneur ----------

// type : barres | ligne | camembert | donut | demi-cercle
// items : [{ libelle, valeur }]
// options : { valeurs: true/false, unite: "FCFA" ou "" }
function afficherGraphique(conteneur, type, items, options) {
  if (!conteneur) return;
  const opts = Object.assign({ valeurs: true, unite: "" }, options || {});
  conteneur.innerHTML = "";

  const total = items.reduce((s, i) => s + i.valeur, 0);
  if (items.length === 0 || total === 0) {
    const message = document.createElement("p");
    message.className = "remarque";
    message.textContent = "Aucune donnée à afficher pour le moment.";
    conteneur.appendChild(message);
    return;
  }

  let svg;
  if (type === "ligne") svg = dessinerLigne(items, opts);
  else if (type === "camembert") svg = dessinerCirculaire(items, 0, opts, false);
  else if (type === "donut") svg = dessinerCirculaire(items, 0.6, opts, false);
  else if (type === "demi-cercle") svg = dessinerCirculaire(items, 0.6, opts, true);
  else svg = dessinerBarres(items, opts);

  conteneur.appendChild(svg);

  if (type === "camembert" || type === "donut" || type === "demi-cercle") {
    conteneur.appendChild(legende(items, total, opts));
  }
}
