// Publie le code de BetterU sur Snack, pour l'ouvrir dans Expo Go Mac éteint.
// Usage : npm run publier   (après `npx expo login` une fois sur ce Mac)
//
// Attention : tout Snack est PUBLIC. Seul le code (dossier src/) part.
// À revoir en 1B : vérifier que Snack ouvre une app Expo Router, et y amener polices et photos.
// Le script refuse de publier si un fichier contient un mot de santé.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { homedir } from 'node:os';
import { Snack } from 'snack-sdk';

const RACINE = new URL('..', import.meta.url).pathname;
const NOM_DU_SNACK = 'BetterU';
const EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.json'];
// Filet de sécurité : ces mots ne doivent jamais apparaître dans le code public.
const MOTS_INTERDITS = ['crohn', 'stomie', 'cicatrice', 'médecin', 'perdre du poids'];

function arreter(message) {
  console.error(`\n✋ ${message}\n`);
  process.exit(1);
}

// 1. La connexion Expo faite avec `npx expo login`.
function lireSessionExpo() {
  const chemin = join(homedir(), '.expo', 'state.json');
  if (!existsSync(chemin)) arreter('Pas de connexion Expo sur ce Mac. Lance `npx expo login` puis réessaie.');
  const secret = JSON.parse(readFileSync(chemin, 'utf8'))?.auth?.sessionSecret;
  if (!secret) arreter('Connexion Expo introuvable. Lance `npx expo login` puis réessaie.');
  return secret;
}

// 2. Les fichiers de code : App.tsx et tout le dossier src/.
function listerFichiers(dossier) {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return listerFichiers(chemin);
    return EXTENSIONS.some((ext) => nom.endsWith(ext)) ? [chemin] : [];
  });
}

function preparerFichiers() {
  const chemins = [join(RACINE, 'App.tsx'), ...listerFichiers(join(RACINE, 'src'))].filter((chemin) => existsSync(chemin));
  const fichiers = {};
  for (const chemin of chemins) {
    const contenu = readFileSync(chemin, 'utf8');
    const motTrouve = MOTS_INTERDITS.find((mot) => contenu.toLowerCase().includes(mot));
    const nom = relative(RACINE, chemin);
    if (motTrouve) arreter(`« ${motTrouve} » apparaît dans ${nom}. Ce code serait public : publication annulée.`);
    if (contenu.includes('assets/prive')) arreter(`${nom} utilise des photos privées (assets/prive), qui ne doivent pas partir sur Snack : publication annulée.`);
    fichiers[nom] = { type: 'CODE', contents: contenu };
  }
  return fichiers;
}

// 3. Les bibliothèques de l'app et la version d'Expo, lues dans package.json.
function preparerDependances() {
  const paquet = JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8'));
  const dependances = {};
  for (const [nom, version] of Object.entries(paquet.dependencies ?? {})) {
    dependances[nom] = { version };
  }
  const majeure = String(paquet.dependencies.expo).match(/\d+/)?.[0];
  if (!majeure) arreter('Version d\'Expo introuvable dans package.json.');
  return { dependances, sdkVersion: `${majeure}.0.0` };
}

const files = preparerFichiers();
const { dependances, sdkVersion } = preparerDependances();
console.log(`Publication de ${Object.keys(files).length} fichier(s) en SDK ${sdkVersion}…`);

const snack = new Snack({
  name: NOM_DU_SNACK,
  sdkVersion,
  files,
  dependencies: dependances,
  user: { sessionSecret: lireSessionExpo() },
});

try {
  const { id, url } = await snack.saveAsync();
  console.log(`\n✅ Publié : https://snack.expo.dev/${id}`);
  console.log(`   Dans Expo Go : onglet Projects, ou ${url}\n`);
} catch (erreur) {
  arreter(`Snack a refusé la publication : ${erreur.message}`);
}
process.exit(0);
