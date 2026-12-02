/* =========================================================
   SAKINA — definir-mot-de-passe.js
   Enregistre le mot de passe administrateur, haché.
   Usage : node server\definir-mot-de-passe.js "votre mot de passe"
   ========================================================= */

const base = require("./db");
const securite = require("./securite");

const nouveau = process.argv[2];

if (!nouveau || nouveau.length < 8) {
  console.log("Usage : node server\\definir-mot-de-passe.js \"mot de passe (8 caractères minimum)\"");
  process.exit(1);
}

base.prepare(`
  INSERT INTO administrateur (id, mot_de_passe) VALUES (1, ?)
  ON CONFLICT(id) DO UPDATE SET mot_de_passe = excluded.mot_de_passe
`).run(securite.hacher(nouveau));

console.log("Mot de passe administrateur enregistré (haché).");
