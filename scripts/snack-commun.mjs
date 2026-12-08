// Outils partagés par les scripts qui publient sur Snack.
//
// Leçon du 27/11 : Snack enregistre la version d'une bibliothèque telle qu'on la lui donne.
// Avec « ~58.0.5 » (= « environ 58.0.5 »), Expo Go cherche un fichier qui porte littéralement ce nom,
// introuvable → « Unable to fetch module ». On envoie donc toujours la version EXACTE installée,
// puis on vérifie nous-mêmes, avant de laisser Curtis ouvrir le Snack, que chaque fichier existe.

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { homedir } from 'node:os';

export const RACINE = new URL('..', import.meta.url).pathname;

// Là où Expo Go télécharge les bibliothèques préparées par Snack (runtime/src/Constants.ts du dépôt expo/snack).
const CDN_SNACK = 'https://d37p21p3n8r8ug.cloudfront.net';
const PREPARATEUR = 'https://snackager.eascdn.net/bundle';
// Les bibliothèques déjà intégrées à Expo Go pour Snack (jamais téléchargées), lues à la source.
const SOURCES_ALIAS = [
  'https://raw.githubusercontent.com/expo/snack/main/runtime/src/aliases/common.tsx',
  'https://raw.githubusercontent.com/expo/snack/main/runtime/src/aliases/index.tsx',
];

export function arreter(message) {
  console.error(`\n✋ ${message}\n`);
  process.exit(1);
}

export function lireSessionExpo() {
  const chemin = join(homedir(), '.expo', 'state.json');
  if (!existsSync(chemin)) arreter('Pas de connexion Expo sur ce Mac. Lance `npx expo login` puis réessaie.');
  const secret = JSON.parse(readFileSync(chemin, 'utf8'))?.auth?.sessionSecret;
  if (!secret) arreter('Connexion Expo introuvable. Lance `npx expo login` puis réessaie.');
  return secret;
}

// Version exacte installée dans node_modules (celle qu'on a testée sur le Mac).
export function versionInstallee(nom) {
  const chemin = join(RACINE, 'node_modules', nom, 'package.json');
  if (!existsSync(chemin)) arreter(`${nom} n'est pas installé : lance \`npx expo install ${nom}\`.`);
  return JSON.parse(readFileSync(chemin, 'utf8')).version;
}

// Versions que le préparateur de Snack n'arrive pas à construire, remplacées pour Snack seulement.
// react-native-svg 15.16.0 : « Unknown prop type for "minX" » chez Snack (vu le 27/11) ; 15.15.4 passe.
const VERSIONS_POUR_SNACK = { 'react-native-svg': '15.15.4' };

export function dependancesExactes(noms) {
  return Object.fromEntries(
    noms.map((nom) => {
      const version = VERSIONS_POUR_SNACK[nom] ?? versionInstallee(nom);
      if (VERSIONS_POUR_SNACK[nom]) console.log(`   (${nom} : ${version} pour Snack, au lieu de ${versionInstallee(nom)})`);
      return [nom, { version }];
    }),
  );
}

// Envoie un fichier libre de droits (une police) sur Snack et renvoie l'entrée à mettre dans `files`.
// Ne JAMAIS l'utiliser pour assets/prive : tout ce qui part sur Snack est public.
export async function televerser(snack, cheminRelatif) {
  if (cheminRelatif.includes('prive')) arreter(`${cheminRelatif} est privé : il ne part pas sur Snack.`);
  const contenu = readFileSync(join(RACINE, cheminRelatif));
  const nom = cheminRelatif.split('/').pop();
  // Snack renvoie parfois SNACK_STORAGE_ERROR « isTransient » (06/12) : on réessaie avant d'abandonner.
  let url;
  for (let essai = 1; !url; essai++) {
    try {
      url = await snack.uploadAssetAsync(new File([contenu], nom));
    } catch (erreur) {
      if (essai >= 3) arreter(`Snack n'a pas accepté ${cheminRelatif} après 3 essais : ${erreur.message}`);
      await new Promise((r) => setTimeout(r, 2000 * essai));
    }
  }
  return { type: 'ASSET', contents: url };
}

export function versionDuSdk() {
  const paquet = JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8'));
  const majeure = String(paquet.dependencies.expo).match(/\d+/)?.[0];
  if (!majeure) arreter("Version d'Expo introuvable dans package.json.");
  return `${majeure}.0.0`;
}

const pause = (ms) => new Promise((fin) => setTimeout(fin, ms));

export async function aliasDeSnack() {
  const noms = new Set();
  for (const url of SOURCES_ALIAS) {
    const reponse = await fetch(url);
    if (!reponse.ok) arreter(`Impossible de lire la liste des bibliothèques intégrées à Snack (${url}).`);
    for (const [, nom] of (await reponse.text()).matchAll(/^\s*'?([@\w./-]+)'?\s*:\s*(?:require\(|\(\)\s*=>)/gm)) noms.add(nom);
  }
  return noms;
}

// Paquets importés par le code envoyé (« react-native-reanimated », « expo-router/native-tabs »…).
export function importsDuCode(fichiers) {
  const imports = new Set();
  for (const { contents } of Object.values(fichiers)) {
    for (const [, cible] of contents.matchAll(/(?:from\s+|import\s+|require\()\s*['"]([^'"]+)['"]/g)) {
      if (!cible.startsWith('.')) imports.add(cible);
    }
  }
  return imports;
}

export const racineDuPaquet = (cible) => (cible.startsWith('@') ? cible.split('/').slice(0, 2).join('/') : cible.split('/')[0]);

// Les bibliothèques à déclarer : celles que le code importe et que Snack n'a pas déjà intégrées.
// Déclarer une bibliothèque intégrée (react-native-screens…) ferait télécharger une autre copie,
// parfois impossible à construire chez Snack (vu le 27/11). Versions exactes.
export async function dependancesNecessaires(fichiers) {
  const alias = await aliasDeSnack();
  const noms = [...new Set([...importsDuCode(fichiers)].map(racineDuPaquet))].filter((nom) => !alias.has(nom)).sort();
  return dependancesExactes(noms);
}

// Vérifie, comme le ferait Expo Go, que tout ce que le Snack importe pourra être chargé.
// Renvoie la liste des problèmes (vide = tout est bon).
export async function verifierSnack(fichiers, dependances, plateforme = 'ios') {
  const problemes = [];
  const alias = await aliasDeSnack();

  // 1. Chaque import vient soit d'une bibliothèque intégrée à Snack, soit d'une dépendance déclarée.
  for (const cible of importsDuCode(fichiers)) {
    const paquet = racineDuPaquet(cible);
    if (alias.has(cible)) continue;
    if (alias.has(paquet) && cible !== paquet) {
      problemes.push(`« ${cible} » : Snack intègre « ${paquet} » mais pas ce sous-chemin.`);
      continue;
    }
    if (alias.has(paquet)) continue;
    if (!dependances[paquet]) problemes.push(`« ${cible} » est importé mais « ${paquet} » n'est pas déclaré.`);
  }

  // 2. Chaque import relatif (« ../ui/Verre ») retrouve un fichier du Snack, une fois rangé à la façon de Snack.
  const EXTENSIONS = ['', '.tsx', '.ts', '.js', '.jsx', '.json', '/index.tsx', '/index.ts', '/index.js'];
  for (const [nom, { contents }] of Object.entries(fichiers)) {
    for (const [, cible] of contents.matchAll(/(?:from\s+|import\s+|require\()\s*['"](\.[^'"]*)['"]/g)) {
      const base = normalize(join(dirname(nom), cible));
      if (base.startsWith('..')) problemes.push(`${nom} : « ${cible} » sort du Snack.`);
      else if (!EXTENSIONS.some((ext) => fichiers[base + ext])) problemes.push(`${nom} : « ${cible} » introuvable dans le Snack.`);
    }
  }

  // 3. Chaque dépendance à télécharger existe sur le CDN de Snack, sous son nom exact.
  for (const [nom, { version }] of Object.entries(dependances)) {
    if (alias.has(nom)) continue; // intégrée : jamais téléchargée
    if (!/^\d+\.\d+\.\d+/.test(version)) {
      problemes.push(`${nom}@${version} : version non exacte, Expo Go ne la trouvera pas.`);
      continue;
    }
    const poignee = `${nom}@${version}`.replace(/\//g, '~');
    let pret = false;
    for (let essai = 1; essai <= 12 && !pret; essai++) {
      const fichier = await fetch(`${CDN_SNACK}/${poignee}-${plateforme}/bundle.js`, { method: 'HEAD' });
      if (fichier.ok) pret = true;
      else {
        // Pas encore préparé : on le demande, puis on attend un peu.
        await fetch(`${PREPARATEUR}/${nom}@${version}?platforms=${plateforme}`).catch(() => {});
        if (essai === 1) console.log(`   … ${nom}@${version} en préparation chez Snack, j'attends`);
        await pause(10_000);
      }
    }
    if (!pret) problemes.push(`${nom}@${version} : fichier introuvable sur le CDN de Snack après 2 minutes.`);
  }
  return problemes;
}
