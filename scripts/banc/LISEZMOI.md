# Banc d'essai Snack (à faire AVANT de demander à Curtis de tester sur iPhone)

Le banc fait tourner le **vrai moteur de Snack** (sa version web) dans un navigateur, avec
exactement les fichiers que `npm run publier` enverrait. Il a attrapé, le 27/11, des pannes
qu'aucune vérification de code ne voyait : polices qui bloquaient l'app sur un écran blanc,
animation qui plantait, bouton « Valider » jamais grisé, adresse de démarrage inconnue.

## Procédure

1. `npm run verifier` : types, lint, puis essai à blanc de la publication
   (bibliothèques intégrées ou téléchargeables, versions exactes, fichiers présents chez Snack,
   imports qui se retrouvent, rien de privé). Doit finir par « ✓ Aucun problème ».
2. `npm run banc` : prépare `scripts/banc/snack.json` (envoie polices et images, ne publie rien).
3. Servir le dossier : configuration `banc-snack` de `/Users/curtissaint-paul/Claudec/.claude/launch.json`
   (python3 -m http.server 8765), puis ouvrir http://localhost:8765 dans le navigateur de l'agent.
4. Attendre ~20 s, élargir la page (iframe 393×852), puis parcourir **tout** l'app :
   accueil → avatar → Aujourd'hui → carte séance → « Ouvrir ma séance » → cocher → « Terminer »
   → feuille (Valider grisé tant qu'incomplet ; chemin « faite / pas bien passée / problème » et
   chemin « pas faite / raison ») → retour : carte « Cette semaine » à jour → avatar → accueil.
5. Lire `window.__journal` : aucune entrée `error`.
   Avertissements normaux sur le web uniquement : `IDBObjectStore … read-only`,
   `useNativeDriver is not supported`, `Polices non chargées : A network error occurred`
   (le serveur de fichiers de Snack interdit aux autres sites de lire la police ; pas sur iPhone).
6. Seulement ensuite : `npm run publier` (qui relance `verifier`), puis contrôler que la version
   publiée = celle du banc (lire `https://api.expo.dev/v2/snack/@nachoun/betteru-app` avec l'en-tête
   `Snack-Api-Version: 3.0.0`, et comparer `code` avec `files` de `snack.json`).

## Ce que le banc ne peut pas montrer (propre à l'iPhone)

Verre liquide, zoom de la carte, feuille native, polices sur iPhone, mise en page exacte de
l'accueil (le masque de la photo n'existe pas sur le web). Ces points-là restent à voir sur
l'iPhone de Curtis, mais ils ne peuvent plus faire planter l'app.
