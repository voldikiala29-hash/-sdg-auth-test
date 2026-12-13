# Kit de test : handler Firebase sur GitHub Pages (dépôt isolé, aucun impact production)

Objectif : savoir si GitHub Pages peut servir le handler Firebase de façon compatible avec `signInWithPopup()`.

## Ce que vous faites (3 actions seulement)
1. Sur github.com : **New repository** → nom `sdg-auth-test` → **Public** → cocher « Add a README » → Create.
   (Public obligatoire : GitHub Pages gratuit ne fonctionne pas sur un dépôt privé.)
2. Dépôt `sdg-auth-test` → **Settings → Pages** → Source : *Deploy from a branch*, branche `main`, dossier `/ (root)` → Save.
3. Me dire « dépôt créé » : je pousse le kit et je lance les mesures.

## Ce que je fais ensuite
- Pousser le kit (`index.html`, `.nojekyll`, `__/`, `mime-check.sh`) sur ce dépôt uniquement.
- Lancer `mime-check.sh` et lire les en-têtes réels.

## Récupération des fichiers Firebase (à faire sur votre machine, fichiers publics, aucun secret)
Le bac à sable ne peut pas atteindre `firebaseapp.com`. Si vous lancez ces commandes :
```
cd sdg-auth-test
curl -sSf -o __/auth/handler/index.html   https://salledegarde-89dae.firebaseapp.com/__/auth/handler
curl -sSf -o __/auth/iframe/index.html    https://salledegarde-89dae.firebaseapp.com/__/auth/iframe
curl -sSf -o __/firebase/init.json        https://salledegarde-89dae.firebaseapp.com/__/firebase/init.json
```
Puis remplacer `__API_KEY__` et `__APP_ID__` dans `__/firebase/init.json` et `index.html` par les valeurs publiques de la configuration Web (copiées depuis `index.html` de production).

## Deux variantes à mesurer
- **Variante A (fichier sans extension)** : `__/auth/handler` sans dossier. GitHub Pages ne permet pas de définir le type MIME fichier par fichier, et une extension inconnue est servie en `application/octet-stream`. Le navigateur télécharge alors le handler au lieu de l'afficher. **Attendu : échec.**
- **Variante B (dossier avec index.html)** : c'est le contournement connu pour obtenir `text/html`. Mais `/__/auth/handler` devient une redirection 301 vers `/__/auth/handler/`. Firebase déconseille les redirections dans le relais : **le test doit confirmer si la popup tolère cette redirection.**

Le kit actuel utilise la variante B (dossiers `__/auth/handler/` et `__/auth/iframe/`).

## Mesures
1. `./mime-check.sh https://<compte>.github.io/sdg-auth-test` : type MIME et redirections réels.
2. Test Google OAuth : **nécessite vos actions dans les consoles** (je ne les fais pas sans votre accord) :
   - Firebase > Authentication > Domaines autorisés : ajouter `<compte>.github.io`.
   - Google Cloud > client OAuth Web : ajouter `https://<compte>.github.io/__/auth/handler`.
3. Ouvrir `https://<compte>.github.io/sdg-auth-test/` dans Chrome et Safari, cliquer sur le bouton. Critères :
   - la popup se ferme ; la page affiche « CONNEXION OK » ;
   - aucune adresse `firebaseapp.com` n'apparaît dans la popup (sauf si Firebase la réaffiche : le noter) ;
   - la session persiste après rechargement.

## Conclusion provisoire
**Aucune conclusion favorable n'est possible tant que le test Google OAuth réel n'a pas réussi.** Le type MIME seul ne suffit pas.
