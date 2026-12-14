// Programmes de base (lot 0) → l'armoire du casier. Contrôle les 6 modèles, calcule chaque séance
// d'exercices telle qu'elle sera donnée (niveau × bloc × prudent ou non), et écrit le SQL de chargement
// dans assets/prive/programmes-de-base/chargement-<cle>.sql (ignoré par Git), un fichier par programme. Ce script ne contient AUCUNE
// donnée et n'écrit RIEN dans le casier : Curtis colle chaque fichier dans l'éditeur SQL de Supabase.
//
//   node scripts/charger-programmes.mjs
import { readFileSync, writeFileSync } from 'node:fs';

import { sortieValide } from '../src/regles/course.ts';
import { controlerModele, estCourse, exercicesDonnes, NIVEAUX } from '../src/regles/modele.ts';

const DOSSIER = 'assets/prive/programmes-de-base';
const CLES = ['reprise', 'forme', 'force', 'route', 'trail', 'hybride'];
const bibliotheque = JSON.parse(readFileSync('assets/prive/bibliotheque/exercices.json', 'utf8'));
const parNumero = new Map(bibliotheque.map((e) => [e.numero, e]));

// Dollar-quoting : aucun échappement à faire, tant que le texte ne contient pas la balise.
const lit = (v) => {
  const t = JSON.stringify(v);
  if (t.includes('$bu$')) throw new Error('balise $bu$ dans le contenu');
  return `$bu$${t}$bu$`;
};
// Une colonne text reçoit le texte tel quel : passé par lit(), « C » arrivait au casier en « "C" ».
const texte = (v) => {
  if (v.includes('$bu$')) throw new Error('balise $bu$ dans le contenu');
  return `$bu$${v}$bu$`;
};

let lignes = 0;
for (const cle of CLES) {
  const L = [`-- Chargement du programme de base « ${cle} » (généré par scripts/charger-programmes.mjs). PRIVÉ.`, 'begin;', `delete from prive.programmes_de_base where cle = '${cle}';`];
  const m = JSON.parse(readFileSync(`${DOSSIER}/${cle}.json`, 'utf8'));
  const { refus } = controlerModele(m, bibliotheque);
  for (const s of Object.values(m.seances)) if (estCourse(s)) for (const p of [s.sorties, s.piste ?? {}]) for (const x of Object.values(p)) for (const l of Object.values(x)) if (!l.every(sortieValide)) refus.push(`${s.titre} : sortie mal formée.`);
  if (refus.length) throw new Error(`${cle} : ${refus.length} refus (node scripts/modele.mjs ${cle}).`);
  L.push(`insert into prive.programmes_de_base (cle, titre, version, modele) values ('${cle}', ${texte(m.titre)}, ${m.version}, ${lit(m)}::jsonb);`);
  const valeurs = [];
  for (const [c, s] of Object.entries(m.seances)) {
    if (estCourse(s)) continue;
    for (const n of NIVEAUX.filter((x) => m.semaines[x])) for (let bloc = 0; bloc < 3; bloc++) for (const prudent of [false, true]) {
      valeurs.push(`('${cle}', ${texte(c)}, '${n}', ${bloc + 1}, ${prudent}, ${lit(exercicesDonnes(s, n, bloc, prudent, parNumero))}::jsonb)`);
    }
  }
  L.push(`insert into prive.seances_de_base (cle, seance, niveau, bloc, prudent, blocs) values\n${valeurs.join(',\n')};`);
  lignes += valeurs.length;
  L.push('commit;', '');
  writeFileSync(`${DOSSIER}/chargement-${cle}.sql`, L.join('\n'));
}
console.log(`Écrit : ${DOSSIER}/chargement-<cle>.sql (${CLES.length} programmes, ${lignes} séances données).`);
