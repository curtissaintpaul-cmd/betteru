// Cloudflare renvoie vers une autre adresse les fichiers dont le chemin contient « @ » ou « + », et Chrome tourne alors en
// rond : la police du texte ne se chargeait pas (vu en ligne le 23/12, pas sur l'iPhone ni en local).
// On copie donc ces fichiers sous un nom simple et l'app demande la copie. L'original reste, pour les téléphones qui
// ont encore l'ancienne version en mémoire. Lancé par npm run web:preparer, après l'export.
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

const DIST = join(new URL('..', import.meta.url).pathname, 'dist');
const noms = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name).slice(DIST.length + 1).split(sep).join('/'));
const risques = noms.filter((nom) => /[@+]/.test(nom)).map((nom) => [nom, nom.replaceAll('@', 'a-').replaceAll('+', 'p-')]);

const copies = new Set();
for (const nom of noms.filter((n) => /\.(js|html|json|css)$/.test(n))) {
  const avant = readFileSync(join(DIST, nom), 'utf8');
  let apres = avant;
  for (const [ancien, nouveau] of risques) {
    if (!apres.includes(`/${ancien}`)) continue;
    apres = apres.replaceAll(`/${ancien}`, `/${nouveau}`);
    copies.add(ancien);
  }
  if (apres !== avant) writeFileSync(join(DIST, nom), apres);
}
for (const [ancien, nouveau] of risques) if (copies.has(ancien)) cpSync(join(DIST, ancien), join(DIST, nouveau));
console.log(`✓ ${copies.size} fichiers au nom délicat renommés pour Cloudflare.`);
