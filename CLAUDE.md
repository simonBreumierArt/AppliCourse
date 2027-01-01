# Recettes et courses

PWA pour iPad en HTML, CSS et JavaScript, sans dépendance ni compilation. Voir README.md. Réponses et interface en français.

- Augmenter `VERSION` dans `sw.js` à chaque modification de l'appli.
- Le dépôt est public : ne jamais y mettre de recettes. `recettes-*.json` est ignoré par Git.
- Ne pas casser la lecture des données déjà enregistrées sur l'iPad (`clean()` dans `app.js`).
- Les thèmes (`THEMES`, `themesAuto()`) et le type de plat (`fiche()`) sont déduits du nom et des ingrédients : vérifier le classement après l'ajout de recettes d'un genre nouveau.

## Photos de recettes vers JSON

Quand l'utilisateur donne une ou plusieurs photos de recettes, créer **un seul** fichier `recettes-import-AAAA-MM-JJ.json`
à la racine, contenant toutes les recettes, au format décrit dans README.md (« Importer des recettes »).

- Reprendre les noms et unités d'ingrédients de `recettes-depart.json` quand il existe et que l'ingrédient y figure.
- `preparation` : une entrée par étape, courte et faisable d'un seul tenant. Elle devient une puce, affichée seule en grand dans la lecture guidée.
- Dans chaque étape, citer les ingrédients utilisés par leur nom exact, sans quantité chiffrée : l'appli affiche les quantités selon le nombre de personnes. Pour une partie seulement, écrire « la moitié du Beurre », pas « 50 g ».
- Écrire les temps en chiffres (« 10 à 12 minutes », « 1 h 30 ») : la lecture guidée en fait un bouton de minuteur, réglé sur le temps le plus court.
- Ne rien inventer : `null` pour ce qui est illisible ou absent, et le signaler dans la réponse.
- Vérifier que le JSON est valide et que le nombre de personnes correspond aux quantités relevées.
