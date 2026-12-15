# sdg-firebase-auth : relais Firebase Auth pour salledegarde.online

Worker Cloudflare qui sert les chemins `/__/*` (handler et iframe Firebase Auth) depuis le domaine public et les relaie vers `salledegarde-89dae.firebaseapp.com`. Le navigateur ne voit qu'un seul domaine, ce qui permet à `signInWithPopup()` de fonctionner avec `authDomain: "salledegarde.online"`.

Ce dossier ne modifie aucune route, aucune configuration Firebase ni le site en production. Il est seulement prêt à être importé.

## Contenu

- `src/index.js` : le relais.
- `wrangler.jsonc` : nom du Worker (`sdg-firebase-auth`), point d'entrée, `workers_dev` activé pour tester sans toucher au domaine.
- `test/relay.test.js` : 11 tests (relais, redirections, corps de requête, en-tête host, 404 hors `/__/`).
- `package.json` : aucune dépendance, un seul script de test.

## Tester en local (facultatif)

```
cd worker
npm test
```

Les tests utilisent uniquement Node.js intégré.

## Importer depuis GitHub dans Cloudflare

1. Ouvre le tableau de bord Cloudflare, dans le compte qui doit héberger le Worker.
2. Workers & Pages → **Create** → **Import a repository**.
3. Si GitHub est demandé, autorise Cloudflare sur le compte `voldikiala29-hash`, puis sélectionne le dépôt `-sdg-auth-test`.
4. Renseigne :
   - **Project name** : `sdg-firebase-auth`
   - **Root directory** : `worker` (important : le Worker est dans ce sous-dossier)
   - **Build command** : vide
   - **Deploy command** : `npx wrangler deploy` (valeur par défaut)
5. Clique sur **Deploy**.

## Vérifier après déploiement

Ouvre dans le navigateur :

```
https://sdg-firebase-auth.<ton-sous-domaine>.workers.dev/__/firebase/init.json
```

Tu dois voir du JSON contenant `projectId`. Une erreur ou une 404 signifie que le relais ne fonctionne pas encore : ne passe pas aux étapes suivantes.

## Ce qui n'est pas encore fait (volontairement)

- Pas de route `salledegarde.online/__/*` : à ajouter seulement après validation du test ci-dessus.
- `authDomain` de `index.html` (dépôt `droit-ohada`) : inchangé.
- Firebase Authentication (domaines autorisés) et Google OAuth (URI `https://salledegarde.online/__/auth/handler`) : inchangés.

Ces étapes demandent une autorisation explicite.
