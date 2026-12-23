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

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, normalize, relative } from 'node:path';
import { transformSync } from '@babel/core';
import { Snack } from 'snack-sdk';
import ts from 'typescript';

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

// Snack ne lit pas .env.local : on écrit en dur les valeurs EXPO_PUBLIC_ (publiques par nature,
// la clé publique Supabase est faite pour être dans l'app ; ce sont les règles de la base qui protègent).
function lireEnvPublic() {
  const fichier = join(RACINE, '.env.local');
  if (!existsSync(fichier)) return {};
  const valeurs = {};
  for (const ligne of readFileSync(fichier, 'utf8').split('\n')) {
    const m = ligne.match(/^(EXPO_PUBLIC_[A-Z_]+)=(.+)$/);
    if (!m) continue;
    if (/SECRET|SERVICE/.test(m[1]) || m[2].startsWith('sb_secret')) arreter(`${m[1]} ressemble à une clé secrète : publication annulée.`);
    valeurs[m[1]] = m[2].trim();
  }
  return valeurs;
}
const ENV_PUBLIC = lireEnvPublic();

// Le Babel embarqué dans Expo Go pour Snack lit mal certains types TypeScript que le Mac accepte
// (vu le 20/12 : `type Temps = 15 | 30` → « Unexpected token », et l'app plantait au démarrage).
// On envoie donc du JavaScript sans types : le nom du fichier ne change pas, les imports non plus.
function sansTypes(nom, contenu) {
  if (!/\.tsx?$/.test(nom)) return contenu;
  const { outputText, diagnostics } = ts.transpileModule(contenu, {
    fileName: nom,
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve },
  });
  if (diagnostics?.length) refus.push(`${nom} : ${ts.flattenDiagnosticMessageText(diagnostics[0].messageText, ' ')}`);
  return animationsPretes(nom, outputText);
}

// Les animations calculées sur l'iPhone (« worklets ») ont besoin d'une préparation du code. Snack la fait avec un outil
// trop vieux pour Reanimated 4.7 (vu le 22/12 : « iterator method is not callable »). On la fait donc ici, avec
// l'outil installé ; celui de Snack passe ensuite sans rien trouver à changer.
function animationsPretes(nom, contenu) {
  if (!/react-native-reanimated|react-native-worklets|'worklet'/.test(contenu)) return contenu;
  const { code } = transformSync(contenu, {
    filename: join(RACINE, nom),
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ['jsx'] },
    plugins: [['react-native-worklets/plugin', { disableSourceMaps: true, relativeSourceLocation: true }]],
  });
  // L'outil note d'où vient chaque animation : jamais le chemin des dossiers de ce Mac dans un code public.
  if (code.includes(homedir())) refus.push(`${nom} : le chemin d'un dossier de ce Mac partirait dans le code public.`);
  return code;
}

// Snack ne fournit que l'entrée principale d'une bibliothèque, jamais un sous-chemin
// (vu le 20/12 sur iPhone : « Unable to resolve module expo-sqlite/localStorage/install »).
// Chaque sous-chemin utilisé a ici un remplaçant, envoyé comme un fichier du Snack.
const REMPLACANTS = {
  'expo-sqlite/localStorage/install': {
    fichier: 'snack/localStorage.js',
    // Même base et même table que l'original (expo-sqlite/build/Storage.js) : la session de connexion y est rangée.
    contenu: `import { Platform } from 'react-native';
import { openDatabaseSync } from 'expo-sqlite';

if (Platform.OS !== 'web') {
  const base = openDatabaseSync('ExpoSQLiteStorage');
  base.execSync('CREATE TABLE IF NOT EXISTS storage (key TEXT PRIMARY KEY NOT NULL, value TEXT);');
  globalThis.localStorage = {
    getItem: (cle) => base.getFirstSync('SELECT value FROM storage WHERE key = ?;', cle)?.value ?? null,
    setItem: (cle, valeur) => { base.runSync('INSERT INTO storage (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;', cle, String(valeur)); },
    removeItem: (cle) => { base.runSync('DELETE FROM storage WHERE key = ?;', cle); },
  };
}
`,
  },
};

// 'expo-sqlite/localStorage/install' → '../../snack/localStorage' (chemin relatif au fichier qui l'importe).
function remplacerSousChemins(nom, contenu) {
  return contenu.replace(/((?:from|import)\s*|require\(\s*)(['"])((?:@[\w.-]+\/)?[\w.-]+\/[^'"]+)\2/g, (tout, avant, guillemet, cible) => {
    if (cible.startsWith('.')) return tout; // un fichier de l'app, pas une bibliothèque
    const remplacant = REMPLACANTS[cible];
    if (!remplacant) {
      refus.push(`${nom} importe « ${cible} » : Snack ne fournit pas ce sous-chemin, il faut lui ajouter un remplaçant.`);
      return tout;
    }
    const vers = relative(dirname(nom), remplacant.fichier).replace(/\.js$/, '');
    return avant + guillemet + (vers.startsWith('.') ? vers : `./${vers}`) + guillemet;
  });
}

// Avant d'ouvrir l'app, Snack interroge une par une toutes les images prises par require() : 2 minutes pour 1 267 images
// (mesuré le 23/12), et à chaque ouverture il les relit. On écrit donc l'adresse et la taille de chaque image dans une
// table : Expo Go ne va chercher une image que pour l'afficher.
const TABLE_IMAGES = 'snack/images.js';
const rangs = new Map(); // chemin de l'image → sa ligne dans la table

function imagesDirectes(nom, contenu) {
  let trouve = false;
  const code = contenu.replace(/require\(\s*(['"])(\.[^'"]+\.(?:webp|jpe?g|png))\1\s*\)/gi, (_tout, _guillemet, cible) => {
    trouve = true;
    const chemin = normalize(join(dirname(nom), cible));
    if (!rangs.has(chemin)) rangs.set(chemin, rangs.size);
    return `imageSnack(${rangs.get(chemin)})`;
  });
  if (!trouve) return contenu;
  const vers = relative(dirname(nom), TABLE_IMAGES).replace(/\.js$/, '');
  return `import { image as imageSnack } from '${vers.startsWith('.') ? vers : `./${vers}`}';\n${code}`;
}

// Une seule longue chaîne : le Babel d'Expo Go la lit d'un coup, une table de 2 500 objets le ralentirait à chaque ouverture.
function tableDesImages(envoyes) {
  const chemins = [...rangs.keys()];
  const adresse = envoyes[chemins[0]].contents;
  const debut = adresse.slice(0, adresse.lastIndexOf('/') + 1);
  // `sips` est fourni avec macOS : la publication part toujours de ce Mac.
  const lues = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', ...chemins], { cwd: RACINE, encoding: 'utf8', maxBuffer: 1e8 });
  const tailles = [...lues.matchAll(/pixelWidth: (\d+)\s+pixelHeight: (\d+)/g)];
  if (tailles.length !== chemins.length) arreter(`Taille lue pour ${tailles.length} images sur ${chemins.length}.`);
  const lignes = chemins.map((chemin, i) => {
    const url = envoyes[chemin].contents;
    if (!url.startsWith(debut)) arreter(`${chemin} n'est pas rangé avec les autres images : ${url}`);
    return `${url.slice(debut.length)} ${tailles[i][1]} ${tailles[i][2]}`;
  });
  return `const IMAGES = ${JSON.stringify(lignes.join('\n'))}.split('\\n');
export function image(rang) {
  const [nom, width, height] = IMAGES[rang].split(' ');
  return { uri: ${JSON.stringify(debut)} + nom, width: Number(width), height: Number(height) };
}
`;
}

function preparerFichiers() {
  const fichiers = { 'App.js': { type: 'CODE', contents: "import 'expo-router/entry';\n" }, [TABLE_IMAGES]: { type: 'CODE', contents: '' } };
  for (const { fichier, contenu } of Object.values(REMPLACANTS)) fichiers[fichier] = { type: 'CODE', contents: contenu };
  for (const chemin of listerFichiers(join(RACINE, 'src'))) {
    const contenu = readFileSync(chemin, 'utf8').replace(/process\.env\.(EXPO_PUBLIC_[A-Z_]+)/g, (tout, nom) => {
      if (!(nom in ENV_PUBLIC)) refus.push(`${nom} manque dans .env.local : l'app planterait sur Snack.`);
      return nom in ENV_PUBLIC ? JSON.stringify(ENV_PUBLIC[nom]) : tout;
    });
    const nom = relative(RACINE, chemin);
    const motTrouve = MOTS_INTERDITS.find((mot) => contenu.toLowerCase().includes(mot));
    if (motTrouve) refus.push(`« ${motTrouve} » apparaît dans ${nom}. Ce code serait public.`);
    if (contenu.includes('assets/prive')) refus.push(`${nom} utilise des photos privées (assets/prive), qui ne doivent pas partir sur Snack.`);
    if (refus.length && !A_BLANC) arreter(`${refus[0]} Publication annulée.`);
    const place = placerPourSnack(nom, contenu);
    fichiers[place.nom] = { type: 'CODE', contents: imagesDirectes(place.nom, remplacerSousChemins(place.nom, sansTypes(place.nom, place.contenu))) };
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
const file = [...fichiersAEnvoyer];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let chemin = file.pop(); chemin; chemin = file.pop()) envoyes[chemin] = await televerser(snack, chemin);
}));
files[TABLE_IMAGES].contents = tableDesImages(envoyes);
snack.updateFiles({ ...envoyes, [TABLE_IMAGES]: files[TABLE_IMAGES] });
console.log(`   ✓ ${fichiersAEnvoyer.length} polices et images envoyées`);

if (BANC) {
  writeFileSync(BANC, JSON.stringify({ files: { ...files, ...envoyes }, dependencies, sdkVersion: versionDuSdk() }, null, 2));
  console.log(`\n🧪 Banc d'essai prêt : ${BANC} (rien n'a été publié)`);
  process.exit(0);
}

try {
  const { id, url } = await snack.saveAsync();
  console.log(`\n✅ Publié : https://snack.expo.dev/${id}`);
  console.log(`   Dans Expo Go : onglet Projects, ou ${url}`);
  // Vu le 21/12 : Expo Go encore ouvert sur une autre version charge la nouvelle par-dessus → erreur rouge.
  console.log('   Avant d’ouvrir la nouvelle version : fermer complètement Expo Go (balayer vers le haut).\n');
} catch (erreur) {
  arreter(`Snack a refusé la publication : ${erreur.message}`);
}
process.exit(0);
