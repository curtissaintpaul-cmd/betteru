// Tests de l'onglet Duo : ce que l'autre voit, encouragements. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { conversation, dernieresBulles, dernierFait, detailActivite, filActivite, nonVus, seanceAEncourager, semaineDe, texteEnvoyable } from '../../src/regles/duo.ts';

const A = 'profil-a';
const B = 'profil-b';
const ligne = (id, proprietaire, jour, faite, extra = {}) => ({
  id, proprietaire, jour, faite, type: 'Open gym', dureeMin: 45, bienPassee: faite ? true : null, noteeLe: `${jour}T10:00:00Z`, ...extra,
});

test('le fil ne montre que les séances faites, depuis le début du programme', () => {
  const fil = filActivite([
    ligne('1', A, '2026-11-28', true), // essai d'avant le programme
    ligne('2', A, '2026-11-30', true),
    ligne('3', B, '2026-11-30', false), // pas faite : n'apparaît jamais
    ligne('4', B, '2026-12-03', true),
  ]);
  assert.deepEqual(fil.map((a) => a.id), ['4', '2']);
});

test('une séance validée deux fois le même jour ne compte qu’une fois (la plus récente)', () => {
  const fil = filActivite([
    ligne('1', A, '2026-12-01', true, { noteeLe: '2026-12-01T08:00:00Z', dureeMin: 30 }),
    ligne('2', A, '2026-12-01', true, { noteeLe: '2026-12-01T09:00:00Z', dureeMin: 50 }),
  ]);
  assert.equal(fil.length, 1);
  assert.equal(fil[0].dureeMin, 50);
});

test('la semaine d’un profil : fait ou rien, jamais « pas fait »', () => {
  const fil = filActivite([ligne('1', B, '2026-11-30', true), ligne('2', B, '2026-12-02', false), ligne('3', A, '2026-12-01', true)]);
  const { jours, faites } = semaineDe(fil, B, '2026-12-02');
  assert.equal(faites, 1);
  assert.deepEqual(jours.map((j) => j.faite), [true, false, false, false, false, false, false]);
  assert.equal(jours[2].aujourdhui, true);
  assert.equal(jours[0].date, '2026-11-30');
});

test('le détail ne contient que la vitrine', () => {
  assert.equal(detailActivite({ type: 'Open gym', dureeMin: 52, bienPassee: true }), 'Open gym · 52 min · bien passée');
  assert.equal(detailActivite({ type: null, dureeMin: null, bienPassee: false }), 'Séance · moins bien passée');
});

test('texte envoyable : nettoyé, ni vide ni plus de 140 signes', () => {
  assert.equal(texteEnvoyable('  Bien   joué  '), 'Bien joué');
  assert.equal(texteEnvoyable('   '), null);
  assert.equal(texteEnvoyable('a'.repeat(141)), null);
  assert.equal(texteEnvoyable('a'.repeat(140)).length, 140);
});

test('non vus : seulement ceux reçus après le dernier vu, le plus récent d’abord', () => {
  const liste = [
    { id: '1', de: B, pour: A, texte: 'vieux', envoyeLe: '2026-12-01T08:00:00Z' },
    { id: '2', de: B, pour: A, texte: 'nouveau', envoyeLe: '2026-12-02T08:00:00Z' },
    { id: '3', de: B, pour: A, texte: 'plus nouveau', envoyeLe: '2026-12-02T09:00:00Z' },
    { id: '4', de: A, pour: B, texte: 'le mien', envoyeLe: '2026-12-02T10:00:00Z' },
  ];
  assert.deepEqual(nonVus(liste, A, '2026-12-01T08:00:00Z').map((e) => e.id), ['3', '2']);
  assert.deepEqual(nonVus(liste, A, null).map((e) => e.id), ['3', '2', '1']);
});

test('conversation : un message en attente puis arrivé n’apparaît qu’une fois', () => {
  const c = conversation([
    { id: '1', de: A, pour: B, texte: 'x', envoyeLe: '2026-12-02T08:00:00Z', enAttente: true },
    { id: '1', de: A, pour: B, texte: 'x', envoyeLe: '2026-12-02T08:00:00Z' },
    { id: '2', de: B, pour: A, texte: 'y', envoyeLe: '2026-12-02T09:00:00Z' },
  ]);
  assert.deepEqual(c.map((e) => [e.id, Boolean(e.enAttente)]), [['2', false], ['1', false]]);
});

test('bloc « a fait son open gym » : aujourd’hui ou hier, pas encore encouragée, pas écartée', () => {
  const fil = filActivite([ligne('s1', B, '2026-12-01', true, { noteeLe: '2026-12-01T18:00:00+00:00' }), ligne('s0', B, '2026-11-29', true)]);
  const mot = (de, pour, envoyeLe) => ({ id: `m-${envoyeLe}`, de, pour, texte: 'Bien joué', envoyeLe });
  assert.equal(seanceAEncourager(fil, [], A, B, '2026-12-01', null)?.id, 's1');
  assert.equal(seanceAEncourager(fil, [], A, B, '2026-12-02', null)?.id, 's1', 'encore le lendemain');
  assert.equal(seanceAEncourager(fil, [], A, B, '2026-12-03', null), null, 'plus le surlendemain');
  assert.equal(seanceAEncourager(fil, [], A, B, '2026-12-01', 's1'), null, 'écartée avec la croix');
  assert.equal(seanceAEncourager(fil, [mot(A, B, '2026-12-01T18:05:00.000Z')], A, B, '2026-12-01', null), null, 'déjà encouragée');
  assert.equal(seanceAEncourager(fil, [mot(A, B, '2026-12-01T09:00:00.000Z')], A, B, '2026-12-01', null)?.id, 's1', 'un mot d’avant la séance ne compte pas');
  assert.equal(seanceAEncourager(fil, [mot(B, A, '2026-12-01T19:00:00.000Z')], A, B, '2026-12-01', null)?.id, 's1', 'un mot reçu ne compte pas');
  assert.equal(seanceAEncourager(fil, [], B, A, '2026-12-01', null), null, 'ses propres séances : jamais');
  const pasFaite = filActivite([ligne('s2', B, '2026-12-01', false)]);
  assert.equal(seanceAEncourager(pasFaite, [], A, B, '2026-12-01', null), null, 'pas faite : jamais');
});

test('sous le prénom : la dernière séance faite, ou rien, sans reproche', () => {
  const maintenant = new Date('2026-12-04T13:00:00Z');
  const fil = filActivite([ligne('1', A, '2026-12-04', true), ligne('2', A, '2026-12-01', true), ligne('3', B, '2026-12-04', false)]);
  assert.equal(dernierFait(fil, A, maintenant), 'Open gym, il y a 3 h');
  assert.equal(dernierFait(fil, B, maintenant), 'Rien pour l’instant');
});

test('bulles : le dernier mot reçu, et le mien seulement s’il vient après', () => {
  const mot = (id, de, envoyeLe) => ({ id, de, pour: de === A ? B : A, texte: id, envoyeLe });
  const vieux = mot('vieux', A, '2026-12-01T10:00:00Z');
  const recu = mot('reçu', B, '2026-12-02T10:00:00Z');
  const reponse = mot('réponse', A, '2026-12-02T11:00:00Z');
  assert.deepEqual(dernieresBulles([recu, vieux], A), { recu, envoye: null });
  assert.deepEqual(dernieresBulles([reponse, recu, vieux], A), { recu, envoye: reponse });
  assert.deepEqual(dernieresBulles([vieux], A), { recu: null, envoye: vieux });
});
