# Audit technique SAKINA — préparation du premier déploiement Vercel

Date : 8 décembre 2026  
Branche audit : `audit/vercel-readiness-2026-12-08`  
Branche de référence observée : `main`  
Périmètre : dépôt GitHub distant uniquement. Les modifications locales non poussées ne sont pas visibles ici.

## Décision

**Ne pas déployer cette branche `main` en production en l'état.** L'application distante contient encore un mélange SQLite/PostgreSQL et n'a pas de configuration de démarrage Vercel vérifiée. Cet audit ne modifie pas `main`, ne touche à aucune base et ne contient aucun secret.

## Constats vérifiés dans le dépôt distant

1. `package.json`
   - Aucun script `start` ; le script `test` est un placeholder qui échoue volontairement.
   - Dépendances présentes : Express 5, pg, better-sqlite3, cors et dotenv.
2. `server/index.js`
   - Port fixé à `3000` au lieu d'utiliser `process.env.PORT`.
   - Le serveur appelle directement `app.listen()` et n'exporte pas l'application.
   - Aucun `vercel.json` n'existe à la racine du dépôt distant.
3. `server/db-postgres.js`
   - Un pool PostgreSQL utilisant `DATABASE_URL` existe.
   - Ce fichier ne suffit pas à rendre les services compatibles PostgreSQL.
4. Persistance SQLite encore utilisée par les parcours métier distants :
   - `server/routes/produits.js`
   - `server/routes/commandes.js`
   - `server/routes/auth.js`
   - `server/routes/admin.js`
   - `server/securite.js`
   - `server/services/produits.js`
   - `server/services/reservations.js`
   - `server/services/paiements.js`
   - `server/services/messages.js`
   - `server/services/approvisionnements.js`
   - `server/services/depenses.js`
   - `server/services/stock.js`
5. `server/initialiser.js` initialise SQLite et contient un mot de passe administrateur provisoire codé en dur (`sakina2026`). Ne pas exécuter ce script en production ; le processus de création/rotation du compte admin doit être sécurisé avant ouverture.
6. `server/services/depenses.js` calcule les chiffres financiers à partir de la base SQLite. Tant que les commandes/produits sont dans PostgreSQL et les dépenses dans SQLite, les rapports financiers ne constituent pas une source fiable unique.
7. Le dépôt distant ne contient pas de répertoire de tests ni de configuration de déploiement détectée dans l'arbre inspecté.
8. Le compte Vercel vérifié précédemment ne contenait pas encore de projet SAKINA ni de projet Git relié pour ce dépôt.

## Risques bloquants avant le premier déploiement

- **P0 — Source de données incohérente :** unifier les routes et services métier sur PostgreSQL, ou documenter une architecture alternative persistante et compatible avec l'hébergement. Ne pas lancer une migration automatique sans comparer les schémas et les données réelles.
- **P0 — Persistance :** ne pas compter sur un fichier SQLite local éphémère dans un environnement serverless.
- **P0 — Démarrage :** choisir une architecture Vercel compatible avec Express et adapter le point d'entrée après validation locale ; définir le script de démarrage/build correspondant.
- **P0 — Secrets et compte admin :** provisionner les variables uniquement dans l'environnement Vercel après récupération/validation de l'accès Supabase ; éliminer tout mot de passe provisoire codé en dur et vérifier le flux d'initialisation.
- **P1 — Transactions :** porter les opérations commande/réservation/paiement/stock/approvisionnement sur des transactions PostgreSQL avec les mêmes garanties d'atomicité et de concurrence.
- **P1 — Vérification :** ajouter des tests d'intégration ciblés pour catalogue public, connexion admin, session, création de commande, expiration des 2 h, confirmation manuelle du paiement, mouvements de stock et rapports financiers.

## Ordre de travail recommandé

1. Obtenir la version locale actuelle des fichiers modifiés et la comparer à la branche distante avant tout portage. La branche `main` distante est connue comme ancienne par rapport au travail local non poussé.
2. Établir le schéma PostgreSQL réel déjà migré et dresser la correspondance SQLite → PostgreSQL, sans modifier les données.
3. Migrer les derniers services SQLite vers le module PostgreSQL en conservant les règles métier et les transactions.
4. Ajouter les tests de non-régression et vérifier les routes.
5. Adapter le point d'entrée et le packaging pour le mode d'hébergement retenu.
6. Créer le projet Vercel et configurer les variables après récupération de l'accès Supabase.
7. Effectuer un déploiement Preview, tester les parcours, puis demander une validation explicite avant toute mise en production.

## Limites de cet audit

- Aucun test Node.js n'a été exécuté : le connecteur GitHub permet ici la lecture/écriture des fichiers du dépôt, pas l'exécution du projet.
- Aucune connexion Supabase n'a été effectuée pendant cet audit.
- Aucun projet Vercel n'a été créé et aucun déploiement n'a été lancé.
- Cet audit décrit le dépôt distant `main`, pas les fichiers locaux non commités de l'ordinateur.

