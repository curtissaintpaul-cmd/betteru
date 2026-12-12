// Publie le code de BetterU sur Snack, pour l'ouvrir dans Expo Go Mac éteint.
// Usage : npm run publier   (après `npx expo login` une fois sur ce Mac)
//         node scripts/publier-snack.mjs --a-blanc   (tous les contrôles, sans rien publier)
//
// Attention : tout Snack est PUBLIC. Seul le code (dossier src/) part, jamais assets/prive.
// Le script refuse de publier si un fichier contient un mot de santé.
//
// Ce que Snack exige (lu dans le code de Snack et vérifié le 27/11) :
// - un fichier d'entrée App.js qui contient `import 'expo-router/entry'` ;
// - les écrans dans un dossier app/ à la RACINE : src/app/… devient app/…, et leurs imports
//   vers le reste du code (../ui, ../apparence…) sont réécrits vers ../src/… ;
// - des versions EXACTES de bibliothèques (sinon « Unable to fetch module »), vérifiées
//   une à une avant publication par verifierSnack().

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { Snack } from 'snack-sdk';

import { arreter, dependancesNecessaires, lireSessionExpo, RACINE, televerser, verifierSnack, versionDuSdk } from './snack-commun.mjs';

// Pas « BetterU » : depuis le 01/12, @nachoun/betteru est le projet Expo des notifications du Duo
// (projectId de app.json), et Snack refuse un nom déjà pris (« Experience … already exists »).
const NOM_DU_SNACK = 'BetterU App';
const A_BLANC = process.argv.includes('--a-blanc');
// --banc <fichier> : prépare tout (fichiers envoyés compris) et l'écrit pour le banc d'essai web, sans publier.
const BANC = process.argv.includes('--banc') ? process.argv[process.argv.indexOf('--banc') + 1] : null;
const EXTENSIONS_FICHIERS = ['.otf', '.ttf', '.jpg', '.jpeg', '.png', '.webp', '.mp4'];
const refus = []; // en mode à blanc, on liste tous les refus au lieu de s'arrêter au premier
const EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.json'];
// Filet de sécurité : ces mots ne doivent jamais apparaître dans le code public.
const MOTS_INTERDITS = ['crohn', 'stomie', 'cicatrice', 'médecin', 'perdre du poids'];

function listerFichiers(dossier) {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return listerFichiers(chemin);
    return EXTENSIONS.some((ext) => nom.endsWith(ext)) ? [chemin] : [];
  });
}

// src/app/(onglets)/aujourdhui.tsx → app/(onglets)/aujourdhui.tsx, et
// « ../../ui/Verre » (qui sortait de src/app) → « ../../src/ui/Verre ».
function placerPourSnack(nom, contenu) {
  if (!nom.startsWith('src/app/')) return { nom, contenu };
  const dansApp = nom.slice('src/'.length);
  const profondeur = dansApp.split('/').length - 1; // nombre de dossiers sous la racine
  const sortie = '../'.repeat(profondeur);
  const motif = new RegExp(`(['"])${sortie.replace(/\./g, '\\.')}(?!\\.\\./)`, 'g');
  return { nom: dansApp, contenu: contenu.replace(motif, `$1${sortie}src/`) };
}

function preparerFichiers() {
  const fichiers = { 'App.js': { type: 'CODE', contents: "import 'expo-router/entry';\n" } };
  for (const chemin of listerFichiers(join(RACINE, 'src'))) {
    const contenu = readFileSync(chemin, 'utf8');
    const nom = relative(RACINE, chemin);
    const motTrouve = MOTS_INTERDITS.find((mot) => contenu.toLowerCase().includes(mot));
    if (motTrouve) refus.push(`« ${motTrouve} » apparaît dans ${nom}. Ce code serait public.`);
    if (contenu.includes('assets/prive')) refus.push(`${nom} utilise des photos privées (assets/prive), qui ne doivent pas partir sur Snack.`);
    if (refus.length && !A_BLANC) arreter(`${refus[0]} Publication annulée.`);
    const place = placerPourSnack(nom, contenu);
    fichiers[place.nom] = { type: 'CODE', contents: place.contenu };
  }
  return fichiers;
}

// Les fichiers (polices, images) que le code utilise via require('…/assets/…'), chemins depuis la racine.
function fichiersUtilises() {
  const chemins = new Set();
  for (const chemin of listerFichiers(join(RACINE, 'src'))) {
    const contenu = readFileSync(chemin, 'utf8');
    for (const [, cible] of contenu.matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
      if (!EXTENSIONS_FICHIERS.some((ext) => cible.toLowerCase().endsWith(ext))) continue;
      const depuisRacine = normalize(join(relative(RACINE, dirname(chemin)), cible));
      if (depuisRacine.includes('prive')) refus.push(`${relative(RACINE, chemin)} utilise ${depuisRacine}, privé.`);
      else if (!existsSync(join(RACINE, depuisRacine))) refus.push(`${depuisRacine} est introuvable sur le Mac.`);
      else chemins.add(depuisRacine);
    }
  }
  return [...chemins];
}

const files = preparerFichiers();
const fichiersAEnvoyer = fichiersUtilises();
// Pendant la vérification, chaque fichier est représenté par une entrée vide : il sera envoyé ensuite.
const pourVerifier = { ...files, ...Object.fromEntries(fichiersAEnvoyer.map((c) => [c, { type: 'ASSET', contents: '' }])) };
const dependencies = await dependancesNecessaires(files);
console.log(`   Bibliothèques à télécharger par Expo Go : ${Object.keys(dependencies).join(', ')}`);

console.log(`Vérification de ce qu’Expo Go devra charger (${Object.keys(pourVerifier).length} fichiers, dont ${fichiersAEnvoyer.length} polices et images)…`);
const problemes = [...refus, ...(await verifierSnack(pourVerifier, dependencies))];
if (A_BLANC) {
  console.log(problemes.length ? `\n${problemes.length} problème(s) :\n - ${problemes.join('\n - ')}` : '\n✓ Aucun problème.');
  console.log('\n(Essai à blanc : rien n’a été publié.)');
  process.exit(problemes.length ? 1 : 0);
}
if (problemes.length) arreter(`Publication annulée :\n - ${problemes.join('\n - ')}`);
console.log('   ✓ tout est chargeable');

const snack = new Snack({
  name: NOM_DU_SNACK,
  sdkVersion: versionDuSdk(),
  files,
  dependencies,
  user: { sessionSecret: lireSessionExpo() },
});

// Envoi des polices et images (publiques), puis ajout au Snack sous leur chemin d'origine.
const envoyes = {};
for (const chemin of fichiersAEnvoyer) envoyes[chemin] = await televerser(snack, chemin);
snack.updateFiles(envoyes);
console.log(`   ✓ ${fichiersAEnvoyer.length} polices et images envoyées`);

if (BANC) {
  writeFileSync(BANC, JSON.stringify({ files: { ...files, ...envoyes }, dependencies, sdkVersion: versionDuSdk() }, null, 2));
  console.log(`\n🧪 Banc d'essai prêt : ${BANC} (rien n'a été publié)`);
  process.exit(0);
}

try {
  const { id, url } = await snack.saveAsync();
  console.log(`\n✅ Publié : https://snack.expo.dev/${id}`);
  console.log(`   Dans Expo Go : onglet Projects, ou ${url}\n`);
} catch (erreur) {
  arreter(`Snack a refusé la publication : ${erreur.message}`);
}
process.exit(0);
