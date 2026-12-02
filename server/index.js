/* =========================================================
   SAKINA — serveur
   Point d'entrée : connecte les routes à l'application.
   ========================================================= */

const express = require("express");
const cors = require("cors");
const routesAdminAppro = require("./routes/admin-approvisionnements");

const routesProduits = require("./routes/produits");
const routesAuth = require("./routes/auth");
const routesCommandes = require("./routes/commandes");
const routesAdmin = require("./routes/admin");
const routesStock = require("./routes/stock");
const routesAdminProduits = require("./routes/admin-produits");
const routesAdminFinances = require("./routes/admin-finances");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: "3mb" }));
app.use("/api/admin/approvisionnements", routesAdminAppro);

app.get("/api/sante", function (requete, reponse) {
  reponse.json({ statut: "ok", nom: "SAKINA", date: new Date().toISOString() });
});

app.use("/api/produits", routesProduits);
app.use("/api/auth", routesAuth);
app.use("/api/commandes", routesCommandes);
app.use("/api/admin", routesAdmin);
app.use("/api/admin/stock", routesStock);
app.use("/api/admin/produits", routesAdminProduits);
app.use("/api/admin/finances", routesAdminFinances);

app.use(function (requete, reponse) {
  reponse.status(404).json({ erreur: "Adresse introuvable : " + requete.originalUrl });
});

app.listen(PORT, function () {
  console.log("Serveur SAKINA démarré sur http://localhost:" + PORT);
});
