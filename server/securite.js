/* =========================================================
   SAKINA — securite.js
   Hachage du mot de passe administrateur, sessions et
   vérification des droits. Utilise uniquement crypto (Node).
   ========================================================= */

const crypto = require("crypto");
const base = require("./db");

const DUREE_SESSION_MS = 8 * 60 * 60 * 1000; // 8 heures

base.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    token       TEXT PRIMARY KEY,
    expiration  INTEGER NOT NULL
  );
`);

// Transforme un mot de passe en empreinte irréversible, avec un sel aléatoire
function hacher(motDePasse) {
  const sel = crypto.randomBytes(16).toString("hex");
  const empreinte = crypto.scryptSync(motDePasse, sel, 64).toString("hex");
  return sel + ":" + empreinte;
}

// Compare le mot de passe saisi à l'empreinte stockée, sans révéler l'écart
function verifier(motDePasse, stocke) {
  if (!stocke || !stocke.includes(":")) return false;
  const [sel, empreinte] = stocke.split(":");
  const calcule = crypto.scryptSync(motDePasse, sel, 64);
  const attendu = Buffer.from(empreinte, "hex");
  return attendu.length === calcule.length && crypto.timingSafeEqual(calcule, attendu);
}

function creerSession() {
  const token = crypto.randomBytes(32).toString("hex");
  base.prepare("INSERT INTO sessions (token, expiration) VALUES (?, ?)")
    .run(token, Date.now() + DUREE_SESSION_MS);
  return token;
}

function sessionValide(token) {
  if (!token) return false;
  base.prepare("DELETE FROM sessions WHERE expiration < ?").run(Date.now());
  return !!base.prepare("SELECT 1 FROM sessions WHERE token = ?").get(token);
}

function supprimerSession(token) {
  base.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

// Middleware : bloque toute requête qui n'a pas un jeton admin valide
function exigerAdmin(requete, reponse, suite) {
  const entete = requete.headers.authorization || "";
  const token = entete.startsWith("Bearer ") ? entete.slice(7) : null;

  if (!sessionValide(token)) {
    return reponse.status(401).json({ erreur: "Connexion administrateur requise." });
  }
  requete.tokenAdmin = token;
  suite();
}

module.exports = { hacher, verifier, creerSession, sessionValide, supprimerSession, exigerAdmin };
