/* =========================================================
   SAKINA — admin.js
   Connexion au serveur, jeton de session, protection des
   pages et appels authentifiés vers /api/admin.
   ========================================================= */

const CLE_SESSION_ADMIN = "sakina-admin-session";

function jetonAdmin() {
  return sessionStorage.getItem(CLE_SESSION_ADMIN);
}

function estConnecte() {
  return !!jetonAdmin();
}

function seDeconnecter() {
  sessionStorage.removeItem(CLE_SESSION_ADMIN);
  window.location.href = "connexion.html";
}

function protegerPage() {
  if (!estConnecte()) window.location.href = "connexion.html";
}

// Vérifie le mot de passe auprès du serveur, puis garde le jeton de session
async function seConnecter(motDePasse) {
  const reponse = await fetch(ADRESSE_SERVEUR + "/auth/connexion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motDePasse: motDePasse })
  });
  const donnees = await reponse.json().catch(function () { return {}; });
  if (!reponse.ok) throw new Error(donnees.erreur || "Connexion impossible.");
  sessionStorage.setItem(CLE_SESSION_ADMIN, donnees.token);
}

// Appel authentifié vers /api/admin
async function appelAdmin(chemin, options) {
  const reponse = await fetch(ADRESSE_SERVEUR + "/admin" + chemin, Object.assign({
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + jetonAdmin()
    }
  }, options || {}));

  const donnees = await reponse.json().catch(function () { return {}; });

  if (reponse.status === 401) {
    seDeconnecter();
    throw new Error("Session expirée. Reconnectez-vous.");
  }
  if (!reponse.ok) {
    throw new Error(donnees.erreur || "Erreur du serveur (" + reponse.status + ").");
  }
  return donnees;
}

function initialiserConnexion() {
  if (estConnecte()) {
    window.location.href = "index.html";
    return;
  }

  const formulaire = document.getElementById("formulaire-connexion");
  const champ = document.getElementById("mot-de-passe");
  const zoneErreur = document.getElementById("erreur-connexion");

  formulaire.addEventListener("submit", async function (event) {
    event.preventDefault();
    zoneErreur.hidden = true;
    try {
      await seConnecter(champ.value);
      window.location.href = "index.html";
    } catch (erreur) {
      zoneErreur.textContent = erreur.message;
      zoneErreur.hidden = false;
      champ.value = "";
      champ.focus();
    }
  });
}

function initialiserDeconnexion() {
  const bouton = document.getElementById("bouton-deconnexion");
  if (bouton) bouton.addEventListener("click", seDeconnecter);
}

if (document.getElementById("formulaire-connexion")) {
  initialiserConnexion();
} else {
  protegerPage();
  initialiserDeconnexion();
}
