// Tests de l'écran Semaine : déplacer un open gym, statuts, compteur. Programme FICTIF
// (calqué sur la forme d'une vraie semaine : WOD mer + ven, open gym lun + jeu, courses).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  appliquerDeplacements,
  compteOpenGym,
  deplacable,
  joursPossibles,
  semainesDuProgramme,
  statutSeance,
} from '../../src/regles/programme.ts';

const BIBLIO = [
  { numero: 1, famille: 'jambes', vigilance: 'faible' },
  { numero: 2, famille: 'sauts', vigilance: 'faible' },
  { numero: 5, famille: 'mobilite', vigilance: 'faible' },
  { numero: 7, famille: 'bras', vigilance: 'faible' },
];
const ex = (numero) => ({ id: `e${numero}`, numero, nom: `exo ${numero}`, volume: '3 × 10', repos: null, note: null, source: 'T01' });
const bloc = (numeros) => ({ titre: 'Bloc', format: '3 tours', finisher: false, theme: null, duree_min: 15, exercices: numeros.map(ex) });
const og = (id, jour, extra = {}) => ({ id, jour, nature: 'open-gym', titre: id, objectif: 'o', duree_min: 45, difficulte: 'moyenne', cle: false, blocs: [bloc([7])], ...extra });
const cours = (jour) => ({ id: `cours-${jour}`, jour, nature: 'cours', titre: 'WOD', objectif: null, duree_min: 60, cle: false, blocs: [] });
const course = (jour, cle = false) => ({ id: `course-${jour}`, jour, nature: 'course', titre: cle ? 'Sortie longue' : 'Footing', objectif: null, duree_min: null, cle, blocs: [] });
const recup = { id: 'recup', jour: '2026-11-30', nature: 'recuperation', titre: 'Récup', objectif: null, duree_min: 20, difficulte: 'facile', cle: false, blocs: [bloc([5])] };
const programme = (seances) => ({ id: 'p', du: '2026-11-30', au: '2026-12-27', prepare_le: '2026-11-29', resume: 'r', seances: [recup, ...seances] });

const DIMANCHE = '2026-11-29';
// Semaine type de « M » : lun og, mer WOD, jeu og, ven WOD ; mar, sam, dim libres.
const semaineM = programme([og('og-lun', '2026-11-30'), cours('2026-12-02'), og('og-jeu', '2026-12-03'), cours('2026-12-04')]);
const possibles = (p, id, aujourdhui = DIMANCHE) => Object.fromEntries(joursPossibles(p, id, aujourdhui, BIBLIO).map((j) => [j.jour.slice(8), j.possible ? (j.actuel ? 'actuel' : 'oui') : j.raison]));

test('déplacer : jours libres oui ; cours, autre open gym, jour passé non', () => {
  assert.deepEqual(possibles(semaineM, 'og-lun'), {
    30: 'actuel',
    '01': 'oui',
    '02': 'Cours coaché ce jour-là.',
    '03': 'Déjà un open gym ce jour-là.',
    '04': 'Cours coaché ce jour-là.',
    '05': 'oui',
    '06': 'oui',
  });
  // Le mardi, le lundi est passé.
  assert.equal(possibles(semaineM, 'og-jeu', '2026-12-01')['30'], 'Jour passé.');
});

test('déplacer : on garde toujours un jour de repos complet', () => {
  // Semaine type de « C » : seul le samedi est libre.
  const p = programme([og('og-lun', '2026-11-30', { duree_min: 55 }), course('2026-12-01', true), cours('2026-12-02'), course('2026-12-03'), og('og-jeu', '2026-12-03', { duree_min: 30 }), cours('2026-12-04'), course('2026-12-06', true)]);
  const lun = possibles(p, 'og-lun');
  assert.equal(lun['05'], 'oui'); // le lundi libéré devient le jour de repos
  assert.equal(lun['01'], 'Course ce jour-là : en jour double, l’open gym doit durer 30 min au plus.');
  // L'open gym court du jeudi peut rejoindre la course du mardi (jour double permis) ; il libère le jeudi.
  const jeu = possibles(p, 'og-jeu');
  assert.equal(jeu['01'], 'oui');
  assert.equal(jeu['06'], 'oui');
  // Le jeudi garde sa course : déplacer cet open gym au samedi ne laisserait aucun repos.
  assert.equal(jeu['05'], 'C’est ton seul jour de repos de la semaine.');
});

test('déplacer : pas de jambes lourdes la veille d’une course clé, pas deux soutenues d’affilée', () => {
  const lourd = og('og-lun', '2026-11-30', { blocs: [bloc([1, 1, 2])] });
  const p = programme([lourd, course('2026-12-06', true), og('og-jeu', '2026-12-03', { difficulte: 'soutenue' })]);
  assert.equal(possibles(p, 'og-lun')['05'], 'Jambes lourdes la veille de « Sortie longue ».');
  const p2 = programme([og('og-lun', '2026-11-30', { difficulte: 'soutenue' }), og('og-jeu', '2026-12-03', { difficulte: 'soutenue' })]);
  const r = possibles(p2, 'og-lun');
  assert.equal(r['02'], 'Deux séances soutenues d’affilée.');
  assert.equal(r['04'], 'Deux séances soutenues d’affilée.');
  assert.equal(r['01'], 'oui');
});

test('appliquer : le plus récent fait foi, retour possible, autre semaine ignorée', () => {
  const d = (id, vers, noteLe, seanceId = 'og-lun') => ({ id, seanceId, vers, noteLe });
  const un = appliquerDeplacements(semaineM, [d('a', '2026-12-01', '2026-11-29T10:00')]);
  const lun = un.seances.find((s) => s.id === 'og-lun');
  assert.equal(lun.jour, '2026-12-01');
  assert.equal(lun.deplaceDe, '2026-11-30');
  // Deux déplacements : l'ordre d'arrivée ne compte pas, la date de la note si.
  const deux = appliquerDeplacements(semaineM, [d('b', '2026-12-06', '2026-11-29T11:00'), d('a', '2026-12-01', '2026-11-29T10:00')]);
  assert.equal(deux.seances.find((s) => s.id === 'og-lun').jour, '2026-12-06');
  // Retour au jour prévu : plus de « déplacé ».
  const retour = appliquerDeplacements(semaineM, [d('a', '2026-12-01', '2026-11-29T10:00'), d('b', '2026-11-30', '2026-11-29T11:00')]);
  assert.equal(retour.seances.find((s) => s.id === 'og-lun').deplaceDe, undefined);
  // Hors de sa semaine, ou vers un cours : jamais appliqué tel quel.
  assert.equal(appliquerDeplacements(semaineM, [d('a', '2026-12-08', '2026-11-29T10:00')]).seances.find((s) => s.id === 'og-lun').jour, '2026-11-30');
  assert.equal(appliquerDeplacements(semaineM, [d('a', '2026-12-02', '2026-11-29T10:00', 'cours-2026-12-02')]).seances.find((s) => s.id === 'cours-2026-12-02').jour, '2026-12-02');
});

test('statuts : prévu, aujourd’hui, manqué le lendemain, fait même validé après coup', () => {
  const s = { id: 'og-lun', jour: '2026-11-30' };
  assert.equal(statutSeance(s, [], DIMANCHE), 'prevu');
  assert.equal(statutSeance(s, [], '2026-11-30'), 'aujourdhui');
  assert.equal(statutSeance(s, [], '2026-12-01'), 'manque');
  assert.equal(statutSeance(s, [{ seanceId: 'og-lun', faite: true, date: '2026-12-01' }], '2026-12-01'), 'fait');
  assert.equal(statutSeance(s, [{ seanceId: 'og-lun', faite: false, date: '2026-11-30' }], '2026-12-01'), 'pas-fait');
});

test('compteur « 1 sur 2 » et déplaçable', () => {
  const v = [{ seanceId: 'og-lun', faite: true, date: '2026-11-30' }];
  const semaine = semainesDuProgramme(semaineM)[0];
  assert.deepEqual(compteOpenGym(semaine, v, '2026-12-01', 'p'), { faits: 1, prevus: 2 });
  const avecCourse = semainesDuProgramme(programme([og('og-lun', '2026-11-30'), course('2026-12-01'), cours('2026-12-02')]))[0];
  assert.deepEqual(compteOpenGym(avecCourse, v, '2026-12-01', 'p'), { faits: 1, prevus: 1 });
  assert.deepEqual(compteOpenGym(avecCourse, v, '2026-12-01', 'base-trail'), { faits: 1, prevus: 2 }); // un proche : ses courses comptent
  const jeu = semaineM.seances.find((s) => s.id === 'og-jeu');
  const lun = semaineM.seances.find((s) => s.id === 'og-lun');
  assert.equal(deplacable(jeu, v, '2026-12-01'), true);
  assert.equal(deplacable(lun, v, '2026-11-30'), false); // déjà validé
  assert.equal(deplacable(jeu, [], '2026-12-04'), false); // passé
  assert.equal(deplacable(semaineM.seances.find((s) => s.nature === 'cours'), [], DIMANCHE), false);
});
