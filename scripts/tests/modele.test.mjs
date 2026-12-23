// Tests du contrôle des programmes de base (onboarding, lot 0). Exercices et modèle FICTIFS.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { controlerModele, exercicesDonnes } from '../../src/regles/modele.ts';

const BIBLIO = [
  { numero: 1, famille: 'jambes', vigilance: 'faible', origines: ['T01'] },
  { numero: 2, famille: 'jambes', vigilance: 'moderee', origines: ['T01'] },
  { numero: 4, famille: 'gainage', vigilance: 'forte', origines: [] },
  { numero: 5, famille: 'mobilite', vigilance: 'faible', origines: ['T11'] },
  { numero: 6, famille: 'dos', vigilance: 'inconnue', origines: [] },
];
const PAR_NUMERO = new Map(BIBLIO.map((e) => [e.numero, e]));

const exo = (numero, extra = {}) => ({ numero, nom: `exo ${numero}`, source: 'T01', volume: { debut: ['8', '10', '12'] }, source_volume: 'T01', ...extra });
const seance = (exercices, extra = {}) => ({ titre: 'S', objectif: 'objectif', difficulte: 'facile', blocs: [{ titre: 'Bloc', format: '3 tours', duree_min: 20, exercices }], ...extra });
const semaines = Array.from({ length: 12 }, (_, i) => ({ series: 2, effort: '5 sur 10', ...([3, 7, 11].includes(i) ? { legere: true } : {}) }));
const modele = (seances = {}) => ({
  cle: 'essai', titre: 'Essai', version: 1, pour_qui: 'test',
  consignes: [{ texte: 'Si ça fait mal, demande un avis médical.', source: 'ajout du coach' }],
  semaines: { source: 'ajout du coach', debut: semaines },
  jours: { 2: ['A', 'M'], 3: ['A', 'A', 'M'], 4: ['A', 'A', 'M', 'M'], 5: ['A', 'A', 'A', 'M', 'M'] },
  recuperation: ['M', 'M', 'M'],
  seances: { A: seance([exo(1), exo(2)]), M: seance([exo(5, { source: 'T11', source_volume: 'T11' })]), ...seances },
});

test('un modèle sain passe', () => {
  assert.deepEqual(controlerModele(modele(), BIBLIO).refus, []);
});

test('une fiche forte sans remplacement est refusée au profil prudent', () => {
  const { refus } = controlerModele(modele({ A: seance([exo(4)]) }), BIBLIO);
  assert.ok(refus.some((r) => /prudent.*vigilance forte/.test(r)));
});

test('un remplacement prudent fait passer, et retire est possible', () => {
  const rempl = { numero: 1, nom: 'exo 1', source: 'T01', volume: '10', source_volume: 'T01' };
  assert.deepEqual(controlerModele(modele({ A: seance([exo(4, { prudent: rempl })]) }), BIBLIO).refus, []);
  assert.deepEqual(controlerModele(modele({ A: seance([exo(6, { prudent: { retire: 'rien d’équivalent' } }), exo(1)]) }), BIBLIO).refus, []);
});

test('une variante forte du dernier bloc est contrôlée aussi', () => {
  const v = { numero: 4, nom: 'exo 4', source: 'T01', volume: '10', source_volume: 'T01' };
  const { refus } = controlerModele(modele({ A: seance([exo(1, { variantes: { debut: [null, null, v] } })]) }), BIBLIO);
  assert.ok(refus.some((r) => /bloc 3, prudent.*forte/.test(r)));
});

test('trois « modérée » dans une séance prudente : refusé', () => {
  const { refus } = controlerModele(modele({ A: seance([exo(2), exo(2), exo(2)]) }), BIBLIO);
  assert.ok(refus.some((r) => /3 exercices « modérée »/.test(r)));
});

test('un remplacement prudent sur une « modérée » tient la limite de 2, sans toucher les autres profils', () => {
  const rempl = { numero: 1, nom: 'exo 1', source: 'T01', volume: '10', source_volume: 'T01' };
  const s = seance([exo(2), exo(2), exo(2, { prudent: rempl })]);
  assert.deepEqual(controlerModele(modele({ A: s }), BIBLIO).refus, []);
  assert.equal(exercicesDonnes(s, 'debut', 0, true, PAR_NUMERO)[0].exercices[2].numero, 1);
  assert.equal(exercicesDonnes(s, 'debut', 0, false, PAR_NUMERO)[0].exercices[2].numero, 2);
});

test('course : une sortie par bloc et par variante, et pas de qualité pour « débute »', () => {
  const sortie = { distance_km: null, rythme: { zone: 'facile', allure: null, pulsations: null }, blocs: [], mot: null };
  const F = { titre: 'F', objectif: 'o', difficulte: 'facile', source: 'ajout du coach', sorties: { '5k': { debut: [sortie, sortie, sortie] }, semi: { debut: [sortie, sortie] } } };
  const Q = { titre: 'Q', objectif: 'o', difficulte: 'soutenue', source: 'ajout du coach', qualite: true, sorties: { '5k': {}, semi: {} } };
  const m = { ...modele({ F, Q }), variantes: { '5k': 'premier 5 km', semi: 'semi' }, jours: { 2: ['F', 'Q'], 3: ['A', 'A', 'M'], 4: ['A', 'A', 'M', 'M'], 5: ['A', 'A', 'A', 'M', 'M'] } };
  const { refus } = controlerModele(m, BIBLIO);
  assert.ok(refus.some((r) => /F \(semi, debut\) : une sortie par bloc/.test(r)));
  assert.ok(refus.some((r) => /qualité, jamais pour « débute »/.test(r)));
  F.sorties.semi.debut.push(sortie);
  const j = { 2: ['A', 'M'], 3: ['A', 'A', 'M'], 4: ['A', 'A', 'M', 'M'], 5: ['A', 'A', 'A', 'M', 'M'] };
  assert.deepEqual(controlerModele({ ...m, jours_debut: j }, BIBLIO).refus, []);
});

test('hors bibliothèque : « ajout du coach », et jamais prudent', () => {
  const { refus } = controlerModele(modele({ A: seance([exo(null, { source: 'T02' })]) }), BIBLIO);
  assert.ok(refus.some((r) => /doit être « ajout du coach »/.test(r)));
  assert.ok(refus.some((r) => /jamais pour un profil prudent/.test(r)));
});

test('cadre : semaines légères, jours, récupération, avis médical', () => {
  const m = modele();
  m.semaines.debut = semaines.map((s) => ({ ...s, legere: false }));
  m.jours[3] = ['A', 'X'];
  m.recuperation = ['A', 'M', 'M'];
  m.consignes = [];
  const { refus } = controlerModele(m, BIBLIO);
  for (const motif of [/semaine 4 : la semaine légère/, /3 jours : 2 séances/, /séance X inconnue/, /Récupération A · exo 1 : mobilité/, /avis médical/]) {
    assert.ok(refus.some((r) => motif.test(r)), String(motif));
  }
});

test('la séance donnée prend la variante du bloc', () => {
  const v = { numero: 2, nom: 'variante', source: 'T01', volume: '12', source_volume: 'T01' };
  const s = seance([exo(1, { variantes: { debut: [null, null, v] } })]);
  assert.equal(exercicesDonnes(s, 'debut', 0, false, PAR_NUMERO)[0].exercices[0].volume, '8');
  assert.equal(exercicesDonnes(s, 'debut', 2, false, PAR_NUMERO)[0].exercices[0].nom, 'variante');
});

test('les constantes recopiées restent celles de programme.ts', async () => {
  const p = await import('../../src/regles/programme.ts');
  const m = await import('../../src/regles/modele.ts');
  assert.deepEqual(m.DIFFICULTES, p.DIFFICULTES);
  assert.deepEqual(m.DUREE_RECUPERATION, p.DUREE_RECUPERATION);
});

test('variantes facile et dure : proposées selon le profil', () => {
  // exo 1 faible ; dure = exo 2 (modérée), facile = exo 1 bis (faible), et une dure forte.
  const s = seance([exo(1, { facile: { numero: 1, nom: 'plus facile', source: 'T01', source_volume: 'T01' }, dure: { numero: 2, nom: 'plus dure', source: 'T01', volume: '6', source_volume: 'T01' } }), exo(2, { dure: { numero: 4, nom: 'forte', source: 'T01', source_volume: 'T01' } })]);
  const normal = exercicesDonnes(s, 'debut', 0, false, PAR_NUMERO)[0].exercices;
  assert.equal(normal[0].facile.volume, '8'); // sans volume : celui de l'exercice remplacé
  assert.equal(normal[0].dure.volume, '6');
  assert.equal(normal[1].dure.nom, 'forte');
  const prudent = exercicesDonnes(s, 'debut', 0, true, PAR_NUMERO)[0].exercices;
  assert.equal(prudent[0].facile.nom, 'plus facile');
  assert.equal(prudent[0].dure, null); // « modérée » à la place d'une « faible » : non
  assert.equal(prudent[1].dure, null); // « forte » : jamais
  assert.deepEqual(controlerModele(modele({ A: s }), BIBLIO).refus, []);
});

test('une variante doit avoir une fiche ou être « ajout du coach »', () => {
  const s = seance([exo(1, { dure: { numero: 99, nom: 'fantôme', source: 'T01', source_volume: 'T01' } })]);
  assert.ok(controlerModele(modele({ A: s }), BIBLIO).refus.some((r) => /fantôme.*fiche absente/.test(r)));
});
