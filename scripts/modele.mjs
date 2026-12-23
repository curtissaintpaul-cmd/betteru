// Programmes de base (onboarding, lot 0), côté Mac : contrôle un modèle et l'écrit en clair.
//
//   node scripts/modele.mjs <cle>           contrôle seulement (n'écrit rien)
//   node scripts/modele.mjs <cle> --lire    écrit aussi <cle>.md, la version à relire par Curtis
//
// Le modèle est lu dans assets/prive/programmes-de-base/<cle>.json (format : src/regles/modele.ts).
// Ce script ne contient AUCUNE donnée ; ce qu'il produit reste dans assets/prive (ignoré par Git).
import { readFileSync, writeFileSync } from 'node:fs';

import { rythmeEnClair, sortieValide } from '../src/regles/course.ts';
import { controlerModele, estCourse, exercicesDonnes, NIVEAUX } from '../src/regles/modele.ts';

const [cle, option] = process.argv.slice(2);
if (!cle) throw new Error('Usage : node scripts/modele.mjs <cle> [--lire]');
const DOSSIER = 'assets/prive/programmes-de-base';
const modele = JSON.parse(readFileSync(`${DOSSIER}/${cle}.json`, 'utf8'));
const bibliotheque = JSON.parse(readFileSync('assets/prive/bibliotheque/exercices.json', 'utf8'));
const parNumero = new Map(bibliotheque.map((e) => [e.numero, e]));

const { refus, remarques } = controlerModele(modele, bibliotheque);
for (const [c, s] of Object.entries(modele.seances)) {
  if (!estCourse(s)) continue;
  for (const [v, parNiveau] of Object.entries({ ...s.sorties, ...Object.fromEntries(Object.entries(s.piste ?? {}).map(([k, x]) => [`piste ${k}`, x])) })) for (const [n, sorties] of Object.entries(parNiveau)) {
    sorties.forEach((x, i) => { if (!sortieValide(x)) refus.push(`${c} (${v}, ${n}, bloc ${i + 1}) : sortie mal formée.`); });
  }
}
const enClair = (x) => [
  x.distance_km ? `${x.distance_km} km` : null,
  x.rythme ? rythmeEnClair(x.rythme) : null,
  ...x.blocs.map((b) => [b.titre, b.duree, b.repos ? `récup ${b.repos}` : null, b.rythme ? rythmeEnClair(b.rythme) : null].filter(Boolean).join(', ')),
  x.mot ? `« ${x.mot} »` : null,
].filter(Boolean).join(' ; ');
for (const r of refus) console.log(`REFUS  ${r}`);
for (const r of remarques) console.log(`note   ${r}`);
console.log(refus.length ? `\n${refus.length} refus : à corriger.` : `\n${modele.titre} : contrôle passé (${remarques.length} remarque(s)).`);

if (option === '--lire') {
  const NOM = { debut: 'Débute', regulier: 'Régulier', confirme: 'Confirmé' };
  const L = [`# ${modele.titre}`, '', modele.pour_qui, '', '## Consignes', ...modele.consignes.map((c) => `- ${c.texte} *(${c.source})*`), ''];
  if (modele.variantes) L.push('## Variantes', ...Object.entries(modele.variantes).map(([v, t]) => `- **${v}** : ${t}`), '');
  const jours = (titre, js) => L.push(titre, ...Object.entries(js).map(([j, l]) => `- ${j} jours : ${l.map((c) => `${c} (${modele.seances[c].titre})`).join(', ')}`));
  jours(modele.jours_debut ? '## Selon le nombre de jours (Régulier, Confirmé)' : '## Selon le nombre de jours', modele.jours);
  if (modele.jours_debut) jours('## Selon le nombre de jours (Débute)', modele.jours_debut);
  L.push(`- Récupération, quand la forme n'y est pas : ${modele.recuperation.map((c, i) => `bloc ${i + 1} ${c}`).join(', ')}`, '');
  for (const n of NIVEAUX.filter((x) => modele.semaines[x])) {
    L.push(`## Semaine par semaine (${NOM[n]}) *(${modele.semaines.source})*`, '', '| Semaine | Séries (tours) | Effort |', '|---|---|---|');
    modele.semaines[n].forEach((s, i) => L.push(`| ${i + 1}${s.legere ? ' (légère)' : ''} | ${s.series} | ${s.effort} |`));
    L.push('');
    for (const [c, s] of Object.entries(modele.seances)) {
      if (estCourse(s)) {
        L.push(`## ${c}. ${s.titre} (course, ${s.difficulte}${s.qualite ? ', qualité' : ''})`, '', s.objectif, '', `*Source : ${s.source}*`, '', '| Variante | Bloc 1 | Bloc 2 | Bloc 3 |', '|---|---|---|---|');
        for (const [v, parNiveau] of Object.entries(s.sorties)) L.push(`| ${v} | ${parNiveau[n] ? parNiveau[n].map(enClair).join(' | ') : 'jamais à ce niveau | | '} |`);
        L.push('');
        if (s.piste) {
          L.push('*Sur piste, si tu en as une à côté :*', '', '| Variante | Bloc 1 | Bloc 2 | Bloc 3 |', '|---|---|---|---|');
          for (const [v, parNiveau] of Object.entries(s.piste)) L.push(`| ${v} | ${parNiveau[n] ? parNiveau[n].map(enClair).join(' | ') : 'jamais à ce niveau | | '} |`);
          L.push('');
        }
        continue;
      }
      const duree = s.blocs.reduce((t, b) => t + b.duree_min, 0);
      L.push(`## ${c}. ${s.titre} (${duree} min max, ${s.difficulte})`, '', s.objectif, '');
      for (const b of s.blocs) {
        L.push(`**${b.titre}** · ${b.format.replace("{series} tours", "tours selon la semaine")} · ${b.duree_min} min`, '', '| Exercice | Vigilance | Bloc 1 | Bloc 2 | Bloc 3 | Source |', '|---|---|---|---|---|---|');
        for (const e of b.exercices) {
          const cellules = [0, 1, 2].map((bloc) => {
            const v = e.variantes?.[n]?.[bloc];
            return v ? `**${v.nom}** n° ${v.numero}, ${v.volume} *(${v.source_volume})*` : e.volume[n][bloc];
          });
          L.push(`| ${e.nom} (n° ${e.numero}) | ${parNumero.get(e.numero)?.vigilance ?? 'hors bibliothèque'} | ${cellules.join(' | ')} | ${e.source} ; volume : ${e.source_volume} |`);
          if (e.note) L.push(`| ↳ ${e.note} | | | | | |`);
          const vus = new Map(); // une variante de niveau peut servir à plusieurs blocs : une ligne, ses blocs nommés
          [0, 1, 2].forEach((bloc) => { const v = e.variantes?.[n]?.[bloc]; if (v) vus.set(v.nom, { v, blocs: [...(vus.get(v.nom)?.blocs ?? []), bloc + 1] }); });
          const lignes = [[e, ''], ...[...vus.values()].map(({ v, blocs }) => [v, `${blocs.length > 1 ? 'aux blocs' : 'au bloc'} ${blocs.join(' et ')}, à la place de ${v.nom} : `])];
          for (const [x, ou] of lignes) {
            for (const [sens, ch] of [['plus facile', x.facile], ['plus dure', x.dure]]) {
              if (!ch) continue;
              const vig = parNumero.get(ch.numero)?.vigilance ?? 'hors bibliothèque';
              L.push(`| ↳ ${ou}${sens} : ${ch.nom} (n° ${ch.numero}), ${ch.volume ?? 'même volume'} | ${vig} | | | | ${ch.source} ; volume : ${ch.source_volume}${ch.note ? ` ; ${ch.note}` : ''} |`);
            }
          }
          if (e.prudent) L.push(`| ↳ profil prudent : ${'retire' in e.prudent ? `retiré (${e.prudent.retire})` : `${e.prudent.nom} n° ${e.prudent.numero}, ${e.prudent.volume}`} | | | | | |`);
        }
        L.push('');
      }
      const prudent = [0, 1, 2].map((bloc) => exercicesDonnes(s, n, bloc, true, parNumero).flatMap((b) => b.exercices).filter((e) => parNumero.get(e.numero)?.vigilance === 'moderee').length);
      const cachees = new Set();
      for (let bloc = 0; bloc < 3; bloc++) {
        const tous = exercicesDonnes(s, n, bloc, false, parNumero).flatMap((b) => b.exercices);
        const prud = exercicesDonnes(s, n, bloc, true, parNumero).flatMap((b) => b.exercices);
        tous.forEach((e, i) => { for (const k of ['facile', 'dure']) if (e[k] && !prud[i]?.[k]) cachees.add(e[k].nom); });
      }
      L.push(`*Profil prudent : ${prudent.join(' / ')} exercice(s) « modérée » aux blocs 1 / 2 / 3, aucun « forte » ni « inconnue ».${cachees.size ? ` Variantes non proposées au profil prudent (plus risquées que l'exercice de base) : ${[...cachees].join(', ')}.` : ''}*`, '');
    }
  }
  writeFileSync(`${DOSSIER}/${cle}.md`, L.join('\n'));
  console.log(`Écrit : ${DOSSIER}/${cle}.md`);
}
process.exitCode = refus.length ? 1 : 0;
