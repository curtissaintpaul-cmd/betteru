// Tests des règles de la bibliothèque (src/regles/bibliotheque.ts). Lancer : npm run tests
// Exercices fictifs : aucune vraie fiche ici (le contenu est privé et vit dans le casier).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  avecAvertissement,
  chercher,
  estPrudent,
  exerciceValide,
  exercicesPermis,
  grouperParFamille,
  kettlebellEnEntier,
  libelleSource,
  pourUnProfilPrudent,
  sourcesFiche,
} from '../../src/regles/bibliotheque.ts';

const fiche = {
  objectif: { texte: 'o', source: 'ajout du coach' },
  etapes: [{ texte: 'e', source: 'T01' }],
  points_cles: [],
  muscles: { liste: [], source: 'inconnu' },
  materiel: { liste: [], source: 'inconnu' },
  variantes: [],
};
const ex = (numero, nom, vigilance, famille = 'jambes') => ({
  numero, nom, famille, vigilance, vigilance_pourquoi: null, fiche, origines: [], ajout_du_coach: false, lien: null,
});
const tous = [ex(1, 'Fente arrière', 'faible'), ex(2, 'Sissy squat', 'moderee'), ex(3, 'Planche', 'forte', 'gainage'), ex(4, 'Mystère', 'inconnue')];

test('profil prudent : jamais forte ni inconnue', () => {
  assert.deepEqual(exercicesPermis(tous, true).map((e) => e.numero), [1, 2]);
  assert.deepEqual(exercicesPermis(tous, false).map((e) => e.numero), [1, 2, 3, 4]);
});

test('avertissement seulement pour un profil prudent et une fiche modérée', () => {
  assert.equal(avecAvertissement(tous[1], true), true);
  assert.equal(avecAvertissement(tous[1], false), false);
  assert.equal(avecAvertissement(tous[0], true), false);
});

test('prénom inconnu = prudent (en cas de doute, on protège)', () => {
  assert.equal(estPrudent({ Curtis: false, Malaurie: true }, 'Curtis'), false);
  assert.equal(estPrudent({ Curtis: false, Malaurie: true }, 'Malaurie'), true);
  assert.equal(estPrudent({}, 'Malaurie'), true);
});

test('ligne « Pour … » vue par l’autre profil', () => {
  assert.deepEqual(tous.map(pourUnProfilPrudent), ['oui', 'avec prudence', 'jamais proposé', 'jamais proposé']);
});

test('recherche sans accents ni majuscules, par mots ou numéro', () => {
  assert.deepEqual(chercher(tous, 'fente ARRIERE').map((e) => e.numero), [1]);
  assert.deepEqual(chercher(tous, 'squat').map((e) => e.numero), [2]);
  assert.deepEqual(chercher(tous, '3').map((e) => e.numero), [3]);
  assert.equal(chercher(tous, '   ').length, 4);
});

test('regroupement par famille, dans l’ordre prévu', () => {
  const groupes = grouperParFamille(tous);
  assert.deepEqual(groupes.map((g) => g.famille), ['jambes', 'gainage']);
  assert.deepEqual(groupes[0].exercices.map((e) => e.nom), ['Fente arrière', 'Mystère', 'Sissy squat']);
});

test('une ligne mal formée est écartée', () => {
  assert.equal(exerciceValide(tous[0]), true);
  assert.equal(exerciceValide({ ...tous[0], vigilance: 'nulle' }), false);
  assert.equal(exerciceValide({ ...tous[0], famille: 'autre' }), false);
  assert.equal(exerciceValide({ ...tous[0], fiche: { ...fiche, etapes: undefined } }), false);
  assert.equal(exerciceValide(null), false);
});

test('libellés de source', () => {
  assert.equal(libelleSource('T10'), 'Séance T10');
  assert.equal(libelleSource('ajout du coach'), 'Ajout du coach');
  assert.equal(libelleSource('NOCSY, fiche Box Jump'), 'NOCSY, fiche Box Jump');
});

test('d’où viennent les conseils : une ligne par source', () => {
  const c = (source) => ({ texte: 'x', source });
  assert.deepEqual(sourcesFiche({ ...fiche, etapes: [c('T10'), c('ajout du coach'), c('T10')], points_cles: [c('T10')] }), [
    { source: 'Ajout du coach', pour: 'objectif · étape 2' },
    { source: 'Séance T10', pour: 'étapes 1, 3 · conseil 1' },
    { source: 'Inconnu', pour: 'muscles · matériel' },
  ]);
});

test('« KB » s’écrit kettlebell à l’écran, et se cherche des deux façons', () => {
  assert.deepEqual(kettlebellEnEntier([{ nom: 'Rowing (deux KB)', note: null }, { nom: 'Halo (la KB)' }]), [{ nom: 'Rowing (deux kettlebells)', note: null }, { nom: 'Halo (la kettlebell)' }]);
  assert.equal(chercher([ex(37, 'Halo (la kettlebell)', 'faible')], 'kb').length, 1);
});
