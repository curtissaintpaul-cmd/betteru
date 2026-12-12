// Tests des programmes de base dans l'app : semaine en cours et semaine légère. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allegement, allegerSortie, joursDesSeances, programmeDeBase, semaineDe, varianteDe } from '../../src/regles/base.ts';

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
