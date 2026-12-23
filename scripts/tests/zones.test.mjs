// Tests des zones travaillées affichées sur l'affiche d'Aujourd'hui. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MUSCLES_EXERCICE } from '../../src/apparence/muscles.ts';
import { afficheDeSeance, exercicesDeLaZone, exercicesPrincipaux, zoneDuMuscle, zonesDeSeance, zonesExercice } from '../../src/regles/zones.ts';

const muscles = {
  1: ["l'avant des cuisses (quadriceps)", 'les mollets'],
  2: ["l'avant des cuisses (quadriceps)", 'les fessiers'],
  3: ['les fessiers', 'le côté de la hanche (moyen fessier)'],
  4: ['les épaules'],
};

test('les deux zones les plus touchées, en comptant les exercices et non les muscles', () => {
  // fessiers : exercices 2 et 3 (le moyen fessier de 3 ne compte pas deux fois) ; cuisses : 1 et 2
  assert.deepEqual(zonesDeSeance([1, 2, 3], muscles), ['cuisses', 'fessiers']);
});

test("à égalité, l'ordre de la séance", () => {
  assert.deepEqual(zonesDeSeance([4, 1], muscles), ['epaules', 'cuisses']);
});

test('les exercices sans numéro ou sans illustration sont ignorés', () => {
  assert.deepEqual(zonesDeSeance([null, undefined, 999], muscles), []);
  assert.deepEqual(zonesDeSeance([999, 4], muscles, 1), ['epaules']);
});

test('chaque muscle du plan des illustrations a une zone', () => {
  const inconnus = new Set(Object.values(MUSCLES_EXERCICE).flat().filter((m) => zoneDuMuscle(m) === undefined));
  assert.deepEqual([...inconnus], []);
});

test("ni l'échauffement ni le finisher ne disent ce que la séance travaille", () => {
  const blocs = [
    { titre: 'Échauffement', finisher: false, exercices: ['a'] },
    { titre: 'Épaules', finisher: false, exercices: ['b', 'c'] },
    { titre: 'Finisher', finisher: true, exercices: ['d'] },
  ];
  assert.deepEqual(exercicesPrincipaux(blocs), ['b', 'c']);
});

test('le mot de l’affiche suit le titre de la séance', () => {
  const m = { 1: ["l'avant des cuisses (quadriceps)", 'le bas du dos'], 2: ['le bas du dos', 'les mollets'] };
  const blocs = [{ titre: 'Force', finisher: false, exercices: [{ numero: 1 }, { numero: 2 }] }];
  assert.deepEqual(afficheDeSeance(blocs, m, 'Bas du corps : squat'), { mot: 'CUISSES', zones: ['Cuisses', 'Mollets'] });
  assert.deepEqual(afficheDeSeance(blocs, m, 'Haut du corps'), { mot: 'DOS', zones: ['Dos'] });
  assert.deepEqual(afficheDeSeance(blocs, m, 'Corps entier : une jambe'), { mot: 'CORPS', zones: ['Dos', 'Cuisses'] });
  assert.equal(afficheDeSeance([], m, 'Bas du corps').mot, 'CUISSES'); // exercices sans illustration
  assert.equal(afficheDeSeance([], m, 'Hyrox').mot, 'GYM');
});

test('une séance faite seulement de mobilité garde tous ses blocs', () => {
  const blocs = [{ titre: 'Échauffement', finisher: false, exercices: ['a'] }, { titre: 'Finisher', finisher: true, exercices: ['b'] }];
  assert.deepEqual(exercicesPrincipaux(blocs), ['a', 'b']);
});

test('les zones d’un exercice : ses illustrations, sinon les muscles écrits dans sa fiche', () => {
  assert.deepEqual(zonesExercice(muscles[2], ['dos']), ['cuisses', 'fessiers']);
  assert.deepEqual(zonesExercice(undefined, ['abdominaux', 'arrière des épaules', 'Épaules']), ['abdos', 'dos', 'epaules']);
  assert.deepEqual(zonesExercice(undefined, ['avant-bras (la prise)', 'muscles le long de la colonne']), ['bras', 'dos']);
  assert.deepEqual(zonesExercice(undefined, ['fléchisseurs de hanche (muscles qui lèvent la cuisse)', 'équilibre']), ['abdos']);
  assert.deepEqual(zonesExercice(undefined, ['arrière des cuisses', 'moyen fessier (le côté de la hanche)']), ['cuisses', 'fessiers']);
});

test('les exercices d’une zone : illustrés d’abord, puis les plus ciblés', () => {
  const e = (numero, ...liste) => ({ numero, fiche: { muscles: { liste } } });
  const tous = [e(90, 'fessiers'), e(2), e(3), e(4), e(91, 'mollets')];
  assert.deepEqual(exercicesDeLaZone(tous, 'fessiers', muscles).map((x) => x.numero), [3, 2, 90]);
});
