// Tests des statues de l'Équipe : quand chacune se gagne. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nombreDeRecords } from '../../src/regles/progres.ts';
import { aGagner, avancees, resteEnClair, statueDe, STATUES } from '../../src/regles/statues.ts';

const note = (seanceId, date, plus = {}) => ({ seanceId, date, faite: true, noteeLe: `${date}T17:00:00Z`, type: 'Open gym', ...plus });
const compter = (plus = {}) => avancees({ notes: [], prevues: [], records: 0, mots: 0, ecoute: false, ...plus });

test('rien de fait : rien de gagné', () => {
  assert.deepEqual(aGagner(compter(), []), []);
  assert.deepEqual(aGagner(compter({ notes: [note('1', '2026-12-01', { faite: false })] }), []), []);
});

test('premier pas, puis jamais deux fois la même', () => {
  const n = compter({ notes: [note('1', '2026-12-01')] });
  assert.deepEqual(aGagner(n, []), ['premier-pas']);
  assert.deepEqual(aGagner(n, [{ cle: 'premier-pas' }]), []);
});

test('une séance renotée compte une fois, et sa dernière note fait foi', () => {
  const n = compter({ notes: [note('1', '2026-12-01'), note('1', '2026-12-01', { noteeLe: '2026-12-01T18:00:00Z', faite: false })] });
  assert.equal(n['premier-pas'], 0);
  assert.equal(compter({ notes: [note('1', '2026-12-01'), note('1', '2026-12-01')] }).cinquante, 1);
});

test('courses : première foulée, et 10 km d’une traite', () => {
  const course = (km) => compter({ notes: [note('1', '2026-12-01', { type: 'Course', distanceKm: km })] });
  assert.equal(course(8.4)['premiere-foulee'], 1);
  assert.equal(course(8.4)['dix-bornes'], 8);
  assert.equal(course(9.99)['dix-bornes'], 9);
  assert.equal(course(21.1)['dix-bornes'], 10);
  assert.equal(compter({ notes: [note('1', '2026-12-01', { distanceKm: 40 })] })['dix-bornes'], 0); // vélo ou autre : pas une course
});

test('semaine pleine : tout le programme de la semaine, à partir de deux séances', () => {
  const prevues = [{ id: 'a', jour: '2026-12-21' }, { id: 'b', jour: '2026-12-27' }, { id: 'c', jour: '2026-12-28' }];
  assert.equal(compter({ prevues, notes: [note('a', '2026-12-21')] })['semaine-pleine'], 0);
  assert.equal(compter({ prevues, notes: [note('a', '2026-12-21'), note('b', '2026-12-29')] })['semaine-pleine'], 1); // faite en retard : elle compte
  assert.equal(compter({ prevues, notes: [note('c', '2026-12-28')] })['semaine-pleine'], 0); // une seule séance prévue
});

test('solide : 4 semaines d’affilée à 2 séances, un trou recommence', () => {
  const semaines = (lundis) => lundis.flatMap((l) => [note(`${l}a`, l), note(`${l}b`, l)]);
  assert.equal(compter({ notes: semaines(['2026-11-30', '2026-12-07', '2026-12-14']) }).solide, 3);
  assert.equal(compter({ notes: semaines(['2026-11-23', '2026-11-30', '2026-12-14', '2026-12-21']) }).solide, 2);
  // Au changement d'heure du 25 octobre 2026 aussi.
  assert.equal(compter({ notes: semaines(['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02']) }).solide, 4);
});

test('lève-tôt : finie entre 4 h et 8 h, heure de l’iPhone', () => {
  const a = (h) => compter({ notes: [note('1', '2026-12-01', { noteeLe: new Date(2026, 11, 1, h, 30).toISOString() })] })['leve-tot'];
  assert.deepEqual([a(0), a(4), a(7), a(8)], [0, 1, 1, 0]); // minuit et demi n'est pas « tôt »
});

test('records : le premier poids ne compte pas, chaque dépassement si', () => {
  const m = (...poids) => ({ points: poids.map((plusLourd, i) => ({ jour: `2026-12-0${i + 1}`, plusLourd, toutFait: true })) });
  assert.equal(nombreDeRecords([m(60)]), 0);
  assert.equal(nombreDeRecords([m(60, null, 65, 65, 62, 70), m(20, 22)]), 3);
  assert.deepEqual(aGagner(compter({ records: 1 }), []), ['plus-lourd']);
  assert.deepEqual(aGagner(compter({ records: 12 }), []), ['plus-lourd', 'au-sommet']);
});

test('supporter et à l’écoute', () => {
  assert.equal(compter({ mots: 34 }).supporter, 20);
  assert.deepEqual(aGagner(compter({ ecoute: true }), []), ['ecoute']);
});

test('ce qui reste, en clair', () => {
  assert.equal(resteEnClair(statueDe('cinquante'), 22), '22 sur 50');
  assert.equal(resteEnClair(statueDe('dix-bornes'), 8), '8 km déjà');
  assert.equal(resteEnClair(statueDe('dix-bornes'), 0), '10 km d’une traite');
  assert.equal(statueDe('inconnue'), undefined);
  assert.equal(STATUES.length, 12);
});
