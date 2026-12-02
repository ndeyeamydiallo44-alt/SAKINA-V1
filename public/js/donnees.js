const produits = [
  {
    id: 1,
    nom: "Robe wax",
    reference: "RW-001",
    prix: 15000,
    categorie: "Vêtements",
    description: "Robe en tissu wax, coupe droite, confortable au quotidien.",
    nouveaute: 3,
    variantes: [
      { taille: "S", statut: "epuise" },
      { taille: "M", statut: "en-stock", quantite: 3 },
      { taille: "L", statut: "sur-commande", delai: "7 jours" }
    ]
  },
  {
    id: 2,
    nom: "Sac en cuir",
    reference: "SC-002",
    prix: 22000,
    categorie: "Accessoires",
    description: "Sac en cuir souple avec bandoulière réglable.",
    nouveaute: 2,
    variantes: [
      { taille: "Unique", statut: "en-stock", quantite: 5 }
    ]
  },
  {
    id: 3,
    nom: "Ensemble lin",
    reference: "EL-003",
    prix: 18500,
    categorie: "Vêtements",
    description: "Ensemble en lin léger, idéal pour la saison chaude.",
    nouveaute: 1,
    variantes: [
      { taille: "M", statut: "sur-commande", delai: "5 jours" },
      { taille: "L", statut: "epuise" }
    ]
  }
];