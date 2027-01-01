# Recettes et courses

Appli web installable (PWA) pour iPad : recettes, ingrédients, liste de courses et prix estimé du panier.
Aucune dépendance ni compilation. Les données restent sur l'appareil, sans synchronisation : recettes dans `localStorage`, photos dans IndexedDB.
La sauvegarde contient les deux.

- `index.html`, `style.css`, `app.js` : l'appli
- `sw.js` : fonctionnement hors ligne
- `manifest.webmanifest`, `icons/` : installation et icône

## Tester sur le PC

`python -m http.server 8391 --bind 127.0.0.1`, puis ouvrir http://127.0.0.1:8391

## Mettre à jour

Modifier les fichiers, **augmenter `VERSION` dans `sw.js`**, puis les remettre en ligne.
L'iPad télécharge la nouvelle version à l'ouverture suivante et l'affiche une fois l'appli fermée puis rouverte.

## Installer sur l'iPad

L'appli doit être en ligne en HTTPS. L'ouvrir dans Safari, puis Partager > Sur l'écran d'accueil.
Changer d'adresse web fait repartir de données vides : faire une sauvegarde avant.

## Importer des recettes

Recettes > Importer accepte un fichier contenant une ou plusieurs recettes :

```json
{"recettes": [
  {"nom": "Quiche lorraine", "personnes": 4, "duree": 60,
   "preparation": ["Faire revenir les lardons à la poêle.", "Saler, puis enfourner 30 minutes."],
   "ingredients": [
     {"nom": "Lardons", "quantite": 200, "unite": "g", "rayon": "Viandes et poissons"},
     {"nom": "Sel", "quantite": null, "unite": "pincée", "rayon": "Épices et condiments"}]}
]}
```

- Les quantités sont pour `personnes`, pas par personne.
- `image` (facultatif) : photo du plat, sous la forme `"data:image/jpeg;base64,…"`, de préférence 1200 pixels au plus. Une entrée avec seulement `nom` et `image` ajoute la photo à la recette du même nom.
- `preparation` : une entrée par étape, courte et faisable d'un seul tenant. Elle devient une puce, affichée seule en grand dans la lecture guidée.
- Dans chaque étape, citer les ingrédients utilisés par leur nom exact, sans quantité chiffrée : l'appli affiche les quantités selon le nombre de personnes. Pour une partie seulement, écrire « la moitié du Beurre », pas « 50 g ».
- Écrire les temps en chiffres (« 10 à 12 minutes », « 1 h 30 ») : la lecture guidée en fait un bouton de minuteur, réglé sur le temps le plus court.
- `duree` (minutes, cuisson comprise) et `quantite` valent `null` si elles sont inconnues.
- `unite` : g, ml, pièce, c. à soupe, c. à café, gousse, tranche, botte, brin, pincée, sachet, boîte, pot. L'appli convertit aussi kg, l, cl et dl.
- `rayon` : Fruits et légumes, Viandes et poissons, Crémerie et œufs, Épicerie salée, Épicerie sucrée, Épices et condiments, Boulangerie, Surgelés, Boissons, Autre.
