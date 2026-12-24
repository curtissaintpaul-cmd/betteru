// Tests des programmes de base dans l'app : semaine en cours et semaine légère. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avecSeancesAjoutees, allegement, allegerSortie, coursDeLaSemaine, debutDe, formatDeLaSemaine, joursDesSeances, programmeDeBase, programmeDepuisLeDebut, semaineDe, varianteDe } from '../../src/regles/base.ts';

const sortie = (blocs, distance_km = null) => ({ distance_km, rythme: null, blocs, mot: null });
const b = (titre, duree = null) => ({ titre, duree, repos: null, rythme: null });
const trois = (s) => [s, s, s];

const course = {
  cle: 'route', titre: 'Course fictive', version: 1, pour_qui: '', consignes: [], recuperation: ['M', 'M', 'M'],
  semaines: { regulier: Array.from({ length: 12 }, (_, i) => ({ series: 3, effort: 'Effort', legere: [4, 8, 12].includes(i + 1) })) },
  jours: { 2: ['L', 'F'], 3: ['L', 'F', 'Q'], 4: ['L', 'F', 'Q', 'F'], 5: ['L', 'F', 'Q', 'F', 'M'] },
  seances: {
    L: { titre: 'Longue', objectif: 'o', difficulte: 'moyenne', source: 'ajout du coach', sorties: { '10k': { regulier: trois(sortie([b('Sortie longue', '60 min')], 12)) } } },
    F: { titre: 'Footing', objectif: 'o', difficulte: 'facile', source: 'ajout du coach', sorties: { '10k': { regulier: trois(sortie([b('Footing', '40 min')])) } } },
    Q: { titre: 'Qualité', objectif: 'o', difficulte: 'soutenue', source: 'ajout du coach', qualite: true,
      sorties: { '10k': { regulier: trois(sortie([b('Échauffement', '15 min'), b('6 × 4 min'), b('Retour au calme', '10 min')])) } },
      piste: { '10k': { regulier: trois(sortie([b('Échauffement', '15 min'), b('6 × 1000 m'), b('Retour au calme', '10 min')])) } } },
    M: { titre: 'Mobilité', objectif: 'o', difficulte: 'facile' },
  },
  prudent: false, niveau: 'regulier',
  donnees: [1, 2, 3].map((bloc) => ({ seance: 'M', bloc, blocs: [{ titre: 'Mobilité', duree_min: 20, exercices: [{ numero: 1, nom: 'Chat-vache', source: 'V01', volume: '10', facile: null, dure: null }] }] })),
};
const choix = { cle: 'route', variante: '10k', niveau: 'regulier', jours: [5, 1, 3], debut: '2026-12-07', choisi_le: '2026-12-07T08:00:00Z' };

test('variante : Route suit l’objectif, les autres n’en ont qu’une', () => {
  assert.equal(varianteDe('route', 'semi'), 'semi');
  assert.equal(varianteDe('route', 'inconnu'), 'forme');
  assert.equal(varianteDe('trail', 'premier'), 'toutes');
});

test('semaine en cours et allègement', () => {
  assert.equal(semaineDe('2026-12-07', '2026-12-07'), 1);
  assert.equal(semaineDe('2026-12-07', '2026-12-13'), 1);
  assert.equal(semaineDe('2026-12-07', '2026-12-14'), 2);
  assert.equal(semaineDe('2026-12-07', '2026-12-01'), 1);
  assert.deepEqual([1, 3, 4, 5, 8, 11, 12].map(allegement), [1, 1, 2 / 3, 1, 2 / 3, 1, 1 / 2]);
});

test('sortie allégée : minutes, répétitions et distance raccourcies, rien d’autre', () => {
  const s = allegerSortie(sortie([b('Échauffement', '15 min'), b('6 × 4 min'), b('25 min de course sans t’arrêter'), b('dont 3 × 10 min à allure semi')], 12), 2 / 3);
  assert.deepEqual(s.blocs.map((x) => [x.titre, x.duree]), [['Échauffement', '10 min'], ['4 × 4 min', null], ['15 min de course sans t’arrêter', null], ['dont 2 × 10 min à allure semi', null]]);
  assert.equal(s.distance_km, 8);
  assert.match(s.mot, /tiers plus courte/);
  const affutage = allegerSortie(sortie([b('Footing', '40 min'), b('Retour', '5 min')]), 1 / 2);
  assert.deepEqual(affutage.blocs.map((x) => x.duree), ['20 min', '5 min']);
  assert.match(affutage.mot, /moitié/);
  const normale = sortie([b('Footing', '40 min')]);
  assert.equal(allegerSortie(normale, 1), normale);
});

test('arrivé en cours de semaine : rien de « manqué » avant le jour du choix', () => {
  const p = programmeDeBase(course, { ...choix, choisi_jour: '2026-12-10' }, '2026-12-10');
  assert.deepEqual(p.seances.filter((s) => s.nature === 'course' && s.jour <= '2026-12-13').map((s) => s.jour), ['2026-12-10', '2026-12-12']);
  assert.equal(p.seances.filter((s) => s.nature === 'course').length, 11); // les semaines suivantes sont entières
  assert.equal(debutDe([0, 2, 4], '2026-12-25'), '2026-12-21'); // vendredi : il reste la séance du jour
  assert.equal(debutDe([0, 2, 4], '2026-12-26'), '2026-12-28'); // samedi : la semaine 1 commence lundi
});

test('programme : 4 semaines aux jours choisis, récupération au lundi', () => {
  const p = programmeDeBase(course, choix, '2026-12-09');
  assert.equal(p.du, '2026-12-07');
  assert.equal(p.au, '2027-01-03');
  const s1 = p.seances.filter((s) => s.jour <= '2026-12-13');
  assert.deepEqual(s1.map((s) => [s.jour, s.titre, s.nature]), [
    ['2026-12-08', 'Longue', 'course'], ['2026-12-10', 'Footing', 'course'], ['2026-12-12', 'Qualité', 'course'], ['2026-12-07', 'Mobilité', 'recuperation'],
  ]);
  assert.equal(s1[2].sortie.blocs[1].titre, '6 × 4 min');
  assert.equal(new Set(p.seances.map((s) => s.id)).size, p.seances.length);
  assert.equal(s1[3].blocs[0].exercices[0].nom, 'Chat-vache');
});

test('semaine 4 : qualité remplacée par un footing raccourci, rien n’est une séance clé', () => {
  const p = programmeDeBase(course, choix, '2026-12-29'); // semaine 4
  const s4 = p.seances.filter((s) => s.jour >= '2026-12-28' && s.jour <= '2027-01-03' && s.nature === 'course');
  assert.deepEqual(s4.map((s) => [s.titre, s.sortie.blocs[0].duree, s.difficulte, s.cle]), [
    ['Longue', '40 min', 'facile', false], ['Footing', '25 min', 'facile', false], ['Footing', '25 min', 'facile', false],
  ]);
  assert.equal(s4[0].sortie.distance_km, 8);
});

test('semaine 12 : affûtage, puis programme fini', () => {
  const p = programmeDeBase(course, choix, '2027-02-24'); // semaine 12
  assert.equal(p.seances.filter((s) => s.nature === 'course').every((s) => s.titre !== 'Qualité'), true);
  assert.equal(p.seances.find((s) => s.titre === 'Longue').sortie.blocs[0].duree, '30 min');
  const fini = programmeDeBase(course, choix, '2027-03-10');
  assert.equal(fini.seances.length, 0);
  assert.ok(fini.au < '2027-03-10');
});

test('depuis le début : toutes les semaines passées, sans doublon, avec les identifiants des séances déjà notées', () => {
  const p = programmeDepuisLeDebut(course, choix, '2027-01-20'); // semaine 7
  assert.deepEqual([p.du, p.au], ['2026-12-07', '2027-01-31']);
  assert.equal(p.seances.filter((s) => s.nature === 'course').length, 24); // 8 semaines de 3 courses
  assert.equal(new Set(p.seances.map((s) => s.id)).size, p.seances.length);
  const vues = programmeDeBase(course, choix, '2026-12-23').seances.filter((s) => s.jour <= '2026-12-27').map((s) => s.id); // ce qu'on pouvait noter en semaine 3
  assert.ok(vues.length > 0 && vues.every((id) => p.seances.some((s) => s.id === id)));
  assert.equal(programmeDepuisLeDebut(course, choix, '2026-12-01').au, '2027-01-03'); // choisi avant sa première semaine
  assert.equal(programmeDepuisLeDebut(course, choix, '2027-06-01').au, '2027-02-28'); // fini depuis longtemps
});

test('coureurs : sortie longue au jour préféré, qualité sur piste si la personne en a une', () => {
  assert.deepEqual(joursDesSeances(['L', 'F', 'Q'], { jours: [5, 1, 3], jour_long: 5 }), [5, 1, 3]);
  assert.deepEqual(joursDesSeances(['L', 'F', 'Q'], { jours: [5, 1, 3], jour_long: null }), [1, 3, 5]);
  assert.deepEqual(joursDesSeances(['L', 'F', 'Q'], { jours: [5, 1, 3], jour_long: 6 }), [1, 3, 5]); // pas un jour choisi
  const p = programmeDeBase(course, { ...choix, jour_long: 5, piste: true }, '2026-12-09');
  const s1 = p.seances.filter((s) => s.jour <= '2026-12-13' && s.nature === 'course');
  assert.deepEqual(s1.map((s) => [s.jour, s.titre]), [['2026-12-12', 'Longue'], ['2026-12-08', 'Footing'], ['2026-12-10', 'Qualité']]);
  assert.equal(s1[2].sortie.blocs[1].titre, '6 × 1000 m');
  const sansPiste = programmeDeBase(course, choix, '2026-12-09').seances.find((s) => s.titre === 'Qualité');
  assert.equal(sansPiste.sortie.blocs[1].titre, '6 × 4 min');
});

// Cours réservés (choix de Curtis, 18/12) : chaque jour de cours prend un des jours de l'accueil.
// Semaine du lundi 7 déc. ; jours choisis mardi, jeudi, samedi (1, 3, 5).
const cours = (jour, note_jour, extra = {}) => ({ id: `c-${jour}`, jour, heure: '19:00', type: 'CrossFit', chaque_semaine: false, sauf: [], fin: null, note_jour, ...extra });
const semaine1 = (prog) => prog.seances.filter((s) => s.jour <= '2026-12-13' && s.nature !== 'recuperation');
const resume = (liste) => liste.map((s) => `${s.jour.slice(8)} ${s.nature === 'cours' ? 'cours' : s.titre}`).sort();

test('cours : à sa date, ou chaque semaine sauf les semaines enlevées et après la fin', () => {
  const unique = cours('2026-12-09', '2026-12-01');
  const chaque = cours('2026-12-02', '2026-12-01', { chaque_semaine: true, sauf: ['2026-12-16'], fin: '2026-12-30' });
  assert.deepEqual(coursDeLaSemaine([unique, chaque], '2026-12-07').map((c) => c.date), ['2026-12-09', '2026-12-09']);
  assert.deepEqual(coursDeLaSemaine([chaque], '2026-12-14'), [], 'semaine enlevée');
  assert.deepEqual(coursDeLaSemaine([chaque], '2026-12-21').map((c) => c.date), ['2026-12-23']);
  assert.deepEqual(coursDeLaSemaine([chaque], '2026-12-28'), [], 'après la fin');
  assert.deepEqual(coursDeLaSemaine([chaque], '2026-11-30').map((c) => c.date), ['2026-12-02']);
  assert.deepEqual(coursDeLaSemaine([cours('2026-12-02', '2026-11-20', { chaque_semaine: true })], '2026-11-23'), [], 'pas avant sa première date');
});

test('cours noté avant la semaine : le programme se refait sur les jours qui restent', () => {
  // 3 jours, un cours mercredi → version 2 jours (Longue, Footing) ; on lâche le jour collé au cours le plus tard (jeudi).
  const p = programmeDeBase(course, { ...choix, jour_long: 5 }, '2026-12-07', [cours('2026-12-09', '2026-12-05')]);
  assert.deepEqual(resume(semaine1(p)), ['08 Footing', '09 cours', '12 Longue']);
  const c = semaine1(p).find((s) => s.nature === 'cours');
  assert.equal(c.titre, 'CrossFit');
  assert.deepEqual(c.reserve, { id: 'c-2026-12-09', heure: '19:00', chaque_semaine: false });
  // Un cours un jour choisi (jeudi) : il prend ce jour, les deux autres restent.
  assert.deepEqual(resume(semaine1(programmeDeBase(course, choix, '2026-12-07', [cours('2026-12-10', '2026-12-05')]))), ['08 Longue', '10 cours', '12 Footing']);
});

test('cours : autant de cours que de jours → aucune séance du programme cette semaine', () => {
  const deux = { ...choix, jours: [1, 3] };
  const p = programmeDeBase(course, deux, '2026-12-07', [cours('2026-12-08', '2026-12-05'), cours('2026-12-11', '2026-12-05')]);
  assert.deepEqual(resume(semaine1(p)), ['08 cours', '11 cours']);
  // 4 jours, 3 cours → une seule séance : la première de la version 2 jours.
  const quatre = programmeDeBase(course, { ...choix, jours: [0, 1, 3, 5] }, '2026-12-07', ['2026-12-07', '2026-12-09', '2026-12-11'].map((j) => cours(j, '2026-12-01')));
  assert.deepEqual(resume(semaine1(quatre)).filter((l) => !l.endsWith('cours')), ['08 Longue'], 'à égale distance des cours, on garde le plus tôt');
});

test('cours : deux le même jour ne comptent qu’une fois', () => {
  const p = programmeDeBase(course, choix, '2026-12-07', [cours('2026-12-09', '2026-12-05'), { ...cours('2026-12-09', '2026-12-06'), id: 'autre', heure: '07:00' }]);
  assert.equal(semaine1(p).filter((s) => s.nature !== 'cours').length, 2);
  assert.equal(semaine1(p).filter((s) => s.nature === 'cours').length, 2);
});

test('cours noté pendant la semaine : seule une séance pas encore passée saute, le reste garde sa place', () => {
  const sans = semaine1(programmeDeBase(course, choix, '2026-12-09'));
  const avec = semaine1(programmeDeBase(course, choix, '2026-12-09', [cours('2026-12-10', '2026-12-09')]));
  assert.deepEqual(resume(sans), ['08 Longue', '10 Footing', '12 Qualité']);
  assert.deepEqual(resume(avec), ['08 Longue', '10 cours', '12 Qualité']);
  // Les séances gardées ont le même identifiant (une validation déjà faite reste la sienne).
  assert.deepEqual(avec.filter((s) => s.nature !== 'cours').map((s) => s.id), sans.filter((s) => s.id !== sans[1].id).map((s) => s.id));
  // Noté jeudi pour samedi alors que mardi est passé : c'est samedi qui saute.
  assert.deepEqual(resume(semaine1(programmeDeBase(course, choix, '2026-12-10', [cours('2026-12-12', '2026-12-10')]))), ['08 Longue', '10 Footing', '12 cours']);
});

test('cours chaque semaine : noté pendant la 1re, il refait le programme des suivantes', () => {
  const c = cours('2026-12-09', '2026-12-08', { chaque_semaine: true });
  const p = programmeDeBase(course, { ...choix, jour_long: 5 }, '2026-12-08', [c]);
  assert.deepEqual(resume(semaine1(p)), ['08 Footing', '09 cours', '12 Longue'], '1re semaine : la qualité de jeudi, collée au cours, saute');
  const s2 = p.seances.filter((s) => s.jour >= '2026-12-14' && s.jour <= '2026-12-20' && s.nature !== 'recuperation');
  assert.deepEqual(resume(s2), ['15 Footing', '16 cours', '19 Longue']);
});

test('séance à soi : elle s’ajoute au programme, qui ne bouge pas', () => {
  const course1 = cours('2026-12-10', '2026-12-05', { type: 'Course' });
  const p = programmeDeBase(course, choix, '2026-12-07', [course1, { ...cours('2026-12-09', '2026-12-08', { type: 'Muscu' }), id: 'muscu' }]);
  const sans = semaine1(programmeDeBase(course, choix, '2026-12-07'));
  assert.deepEqual(semaine1(p).filter((s) => !s.reserve), sans);
  assert.deepEqual(semaine1(p).filter((s) => s.reserve).map((s) => [s.jour, s.nature, s.titre]), [['2026-12-09', 'cours', 'Muscu'], ['2026-12-10', 'course', 'Course']]);
});

test('programme préparé : les séances notées s’ajoutent, un cours réservé remplace le cours coaché du jour', () => {
  const s = (id, jour, nature) => ({ id, jour, nature, titre: id, blocs: [] });
  const prepare = { id: 'curtis', du: '2026-12-07', au: '2027-01-03', prepare_le: '', resume: '', seances: [s('muscu', '2026-12-07', 'open-gym'), s('wod-mer', '2026-12-09', 'cours'), s('wod-ven', '2026-12-11', 'cours')] };
  assert.equal(avecSeancesAjoutees(prepare, []), prepare, 'rien à ajouter');
  const { seances } = avecSeancesAjoutees(prepare, [cours('2026-12-09', '2026-12-08'), { ...cours('2026-12-11', '2026-12-08', { type: 'Vélo', chaque_semaine: true, fin: '2026-12-25' }), id: 'velo' }]);
  assert.deepEqual(seances.map((x) => `${x.jour.slice(5)} ${x.titre}`), ['12-07 muscu', '12-11 wod-ven', '12-09 CrossFit', '12-11 Vélo', '12-18 Vélo']);
});

test('format : le nombre de tours de la semaine arrive sur le téléphone', () => {
  const s = { series: 4, effort: '' }, legere = { series: 2, effort: '', legere: true };
  assert.equal(formatDeLaSemaine('{series} séries, 2 min de repos', s), '4 séries, 2 min de repos');
  assert.equal(formatDeLaSemaine('3 séries (2 en semaine légère), 60 à 90 s de repos', s), '3 séries, 60 à 90 s de repos');
  assert.equal(formatDeLaSemaine('3 séries (2 en semaine légère), 60 à 90 s de repos', legere), '2 séries, 60 à 90 s de repos');
  assert.equal(formatDeLaSemaine('{series} tours, 1 min de repos entre les tours (T12)', legere), '2 tours, 1 min de repos entre les tours');
  assert.equal(formatDeLaSemaine('1 fois, juste après', s), '1 fois, juste après');
  assert.equal(formatDeLaSemaine(undefined, s), null, 'un casier pas encore à jour');
  assert.equal(formatDeLaSemaine('{series} tours', undefined), null);
});
