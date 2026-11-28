// Tests de la séance expliquée. Fiches et séance FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estBlocDeTravail } from '../../src/regles/charges.ts';
import { difficulteEnClair, musclesCibles } from '../../src/regles/explication.ts';

const MUSCLES = {
  1: ['fessiers', 'quadriceps (devant des cuisses)'],
  2: ['pectoraux', 'triceps (arrière des bras)'],
  3: ['dorsaux (grands muscles du dos)', 'biceps'],
  4: ['fessiers', 'ischio-jambiers (arrière des cuisses)'],
  5: ['triceps', 'abdos', 'arrière des cuisses (ischio-jambiers)'],
  9: ['haut du dos'], // échauffement : ne compte pas
};
const ex = (numero) => ({ id: `e${numero}`, numero, nom: `exo ${numero}`, volume: '10', repos: null, note: null, source: 'T01' });
const blocs = [
  { titre: 'Échauffement', finisher: false, exercices: [ex(9)] },
  { titre: 'Corps entier', finisher: false, exercices: [ex(1), ex(2), ex(3), ex(4), ex(5)] },
  { titre: 'Finisher', finisher: true, exercices: [ex(6)] }, // fiche sans muscles connus
];
const de = (n) => MUSCLES[n];

test('muscles ciblés : le travail principal, les plus sollicités d’abord, sans doublon', () => {
  assert.deepEqual(musclesCibles(blocs, de, estBlocDeTravail), [
    'fessiers',
    'triceps (arrière des bras)',
    'ischio-jambiers (arrière des cuisses)',
    'quadriceps (devant des cuisses)',
    'pectoraux',
    'dorsaux (grands muscles du dos)',
  ]);
  assert.equal(musclesCibles(blocs, de, estBlocDeTravail, 2).length, 2);
});

test('muscles ciblés : rien d’inventé quand les fiches ne disent rien', () => {
  assert.deepEqual(musclesCibles([{ titre: 'Travail', finisher: false, exercices: [ex(6), { ...ex(0), numero: null }] }], de, estBlocDeTravail), []);
  assert.deepEqual(musclesCibles([blocs[0]], de, estBlocDeTravail), []); // échauffement seul
});

test('difficulté en clair', () => {
  assert.equal(difficulteEnClair('moyenne'), 'difficulté moyenne');
  assert.equal(difficulteEnClair(null), undefined);
  assert.equal(difficulteEnClair(undefined), undefined);
});
