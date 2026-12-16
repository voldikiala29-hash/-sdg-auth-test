# sdg-auth-test : relais Firebase Auth pour salledegarde.online

Worker Cloudflare qui sert les chemins `/__/*` depuis le domaine du Worker et les relaie vers `salledegarde-89dae.firebaseapp.com`. Le navigateur ne voit qu'un seul domaine, ce qui permet à `signInWithPopup()` de fonctionner avec `authDomain: "salledegarde.online"`.

Ce dossier ne modifie aucune route, aucune configuration Firebase, ni le site en production.

## Comportement

- `GET /__/firebase/init.json` : servi directement par le Worker, avec les valeurs publiques de `index.html` et `"authDomain": "salledegarde.online"`. Aucun appel à Firebase : la route `init.json` est réservée au Hosting Firebase et n'est pas garantie sur `firebaseapp.com`.
- `/__/auth/handler`, `/__/auth/iframe` et les autres chemins `/__/*` : relayés vers Firebase. La méthode, la query string, le corps, les cookies et les en-têtes sont transmis. Les `Set-Cookie` multiples sont conservés.
- Les redirections vers `salledegarde-89dae.firebaseapp.com` sont réécrites vers le domaine courant.
- Les chemins hors `/__/` renvoient 404 sans appeler Firebase.

## Contenu

- `src/index.js` : le relais (un seul export : le gestionnaire `default`).
- `wrangler.jsonc` : nom `sdg-auth-test`, point d'entrée `src/index.js`, `workers_dev` activé pour tester sans toucher au domaine.
- `test/relay.test.js` : 16 tests unitaires (Node.js intégré).
- `test/integration.test.js` : 4 tests qui exécutent le Worker dans le runtime `workerd` réel (Miniflare), contre un faux serveur Firebase local.
- `package.json`, `package-lock.json`, `.gitignore`.

## Tester

```
cd worker
npm install
npm test                  # tests unitaires
npm run test:integration  # runtime workerd réel, sans réseau externe
```

## Importer depuis GitHub dans Cloudflare

1. Ouvre le tableau de bord Cloudflare, dans le compte qui doit héberger le Worker.
2. Workers & Pages → **Create** → **Import a repository**.
3. Si GitHub est demandé, autorise Cloudflare sur le compte `voldikiala29-hash`, puis sélectionne le dépôt `-sdg-auth-test`.
4. Renseigne :
   - **Project name** : `sdg-auth-test`
   - **Root directory** : `worker` (**obligatoire**)
   - **Build command** : vide
   - **Deploy command** : `npx wrangler deploy` (valeur par défaut)
5. Clique sur **Deploy**.

### Pourquoi « Root directory » doit être `worker`

Si le Worker est déployé depuis la racine du dépôt, Cloudflare sert aussi les fichiers statiques du dépôt (`__/firebase/init.json`, `__/auth/handler/index.html`, etc., issus d'un ancien kit GitHub Pages). Ces fichiers répondent avant le relais : `init.json` renvoie alors `voldikiala29-hash.github.io` au lieu de `salledegarde.online`. Avec `Root directory = worker`, seul le relais est déployé.

Si un Worker `sdg-auth-test` a déjà été créé depuis la racine, change son **Root directory** (Settings → Build) en `worker`, puis redéploie.

## Vérifier après déploiement

```
https://<nom-du-worker>.<ton-sous-domaine>.workers.dev/__/firebase/init.json
```

La réponse doit contenir `"authDomain": "salledegarde.online"`. Si elle contient encore `github.io`, le Worker déployé n'est pas celui de ce dossier : vérifie le Root directory.

## Ce qui n'est pas encore fait (volontairement)

- Pas de route `salledegarde.online/__/*` : à ajouter seulement après validation.
- `authDomain` de `index.html` (dépôt `droit-ohada`) : inchangé.
- Firebase Authentication (domaines autorisés) et Google OAuth (URI `https://salledegarde.online/__/auth/handler`) : inchangés.

Ces étapes demandent une autorisation explicite.
