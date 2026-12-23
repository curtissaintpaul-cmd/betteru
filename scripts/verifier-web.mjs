// Contrôle le dossier dist/ (version web) AVANT de le mettre en ligne : npm run web:preparer
//
// Tout ce qui est dans dist/ est lisible par quiconque a le lien. On refuse donc un mot de santé ou une
// clé secrète, et on vérifie que rien ne manque pour ouvrir et installer l'app.
import { Buffer } from 'node:buffer';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = new URL('..', import.meta.url).pathname;
const DIST = join(RACINE, 'dist');
const problemes = [];

// Même liste que pour Snack, lue dans son script pour n'en avoir qu'une à tenir à jour.
const liste = readFileSync(join(RACINE, 'scripts/publier-snack.mjs'), 'utf8').match(/MOTS_INTERDITS = \[([^\]]*)\]/)?.[1];
const mots = [...(liste ?? '').matchAll(/'([^']+)'/g)].map(([, mot]) => mot);
if (mots.length === 0) problemes.push('liste des mots interdits introuvable dans scripts/publier-snack.mjs.');

const lister = (dossier) =>
  readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? lister(chemin) : [chemin];
  });

if (!existsSync(DIST)) {
  console.error('\n✋ Dossier dist/ absent : lance `npm run web:preparer`.\n');
  process.exit(1);
}
const fichiers = lister(DIST).map((chemin) => ({ chemin, nom: chemin.slice(DIST.length + 1) }));

// 1. Tout ce qu'il faut pour ouvrir l'app et l'installer.
const page = readFileSync(join(DIST, 'index.html'), 'utf8');
const manifeste = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
for (const adresse of [...manifeste.icons.map((i) => i.src), ...[...page.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(([, a]) => a)]) {
  if (!existsSync(join(DIST, adresse))) problemes.push(`${adresse} est demandé mais absent.`);
}
if (!page.includes('lang="fr"')) problemes.push('la page ne se déclare pas en français.');
for (const [quoi, motif] of [
  ['la petite base de données (.wasm)', /\.wasm$/],
  ['la police des titres', /Aileron-Heavy\..*otf$/],
  ['la police du texte', /Manrope_500Medium\..*ttf$/],
  ['les réglages de Cloudflare', /^_headers$/],
]) {
  if (!fichiers.some(({ nom }) => motif.test(nom))) problemes.push(`il manque ${quoi}.`);
}

// 2. Limites de Cloudflare : 25 Mo par fichier, 20 000 fichiers.
if (fichiers.length > 20_000) problemes.push(`${fichiers.length} fichiers : trop pour Cloudflare.`);
for (const { chemin, nom } of fichiers) if (statSync(chemin).size > 25 * 1024 * 1024) problemes.push(`${nom} dépasse 25 Mo.`);

// 3. Rien de privé, et aucun nom que Cloudflare redirige (voir scripts/noms-web.mjs).
let casier = false;
let cle = false;
for (const { chemin, nom } of fichiers.filter(({ nom: n }) => /\.(js|html|json|css|map)$/.test(n))) {
  const contenu = readFileSync(chemin, 'utf8');
  const mot = mots.find((m) => contenu.toLowerCase().includes(m));
  if (mot) problemes.push(`${nom} contient « ${mot} ».`);
  if (/"\/(assets|_expo)\/[^"]*[@+][^"]*"/.test(contenu)) problemes.push(`${nom} demande un fichier dont le nom contient « @ » ou « + ».`);
  if (/sb_secret_[\w-]{8}/.test(contenu)) problemes.push(`${nom} contient une clé SECRÈTE Supabase.`);
  for (const [, milieu] of contenu.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) {
    const role = Buffer.from(milieu, 'base64url').toString();
    if (role.includes('"anon"')) cle = true; // l'ancien format de la clé publique
    if (role.includes('service_role')) problemes.push(`${nom} contient une clé SECRÈTE Supabase.`);
  }
  if (/https:\/\/[a-z0-9]+\.supabase\.co/.test(contenu)) casier = true;
  if (/sb_publishable_[\w-]{16}/.test(contenu)) cle = true;
}
// Sans ces deux valeurs, le site s'ouvrirait sur une erreur : mieux vaut ne pas le mettre en ligne.
if (!process.argv.includes('--sans-casier')) {
  const ou = 'dans .env.local (ordinateur) ou dans les variables de construction (Cloudflare)';
  if (!casier) problemes.push(`EXPO_PUBLIC_SUPABASE_URL manque ou n'est pas une adresse Supabase, ${ou}.`);
  if (!cle) problemes.push(`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY manque ou n'est pas la clé publique, ${ou}.`);
}
if (fichiers.some(({ nom }) => nom.includes('prive'))) problemes.push('un fichier du dossier privé est dans dist/.');

if (problemes.length > 0) {
  console.error(`\n✋ Version web à ne PAS mettre en ligne :\n${problemes.map((p) => `   - ${p}`).join('\n')}\n`);
  process.exit(1);
}
const taille = fichiers.reduce((total, { chemin }) => total + statSync(chemin).size, 0);
console.log(`\n✓ Version web prête : ${fichiers.length} fichiers, ${(taille / 1024 / 1024).toFixed(0)} Mo, aucun mot de santé ni clé secrète trouvés.\n`);
