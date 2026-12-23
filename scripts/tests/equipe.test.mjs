// Tests de l'Équipe : ce que chacun voit des autres, l'objectif commun, les mots. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  aLaUne, aSaluer, avecMesSeances, dernierFait, equipeLue, faitesCetteSemaine, memeJour, motsDe, motsEnvoyes, nomEnvoyable, nonVus, placer, pointsDe, quandEnClair,
  seancesFaites, tempsRestant, texteEnvoyable,
} from '../../src/regles/equipe.ts';

const [A, B, C] = ['profil-a', 'profil-b', 'profil-c'];
const seance = (id, jour, type = 'Open gym', le = `${jour}T10:00:00Z`) => ({ id, jour, type, le });
const membre = (id, seances = [], plus = {}) => ({ id, prenom: id, proche: true, sexe: 'homme', seances, statues: [], ...plus });
const mot = (id, de, pour, envoyeLe, texte = 'Bravo') => ({ id, de, pour, texte, envoyeLe });

test('équipe lue : une ligne abîmée est ignorée, jamais devinée', () => {
  assert.equal(equipeLue(null), null);
  assert.equal(equipeLue({ nom: 'OURS' }), null);
  const e = equipeLue({
    nom: 'OURS', but: 6, suite: 2, record: 4, invite: true,
    membres: [
      { id: A, prenom: 'Ana', proche: true, sexe: 'f', sport: 'route', portrait: null, seances: [seance('1', '2026-12-21'), { id: '2', jour: 'hier' }], statues: [{ cle: 'solide', le: 'x' }, {}] },
      { prenom: 'Sans identifiant' },
    ],
  });
  assert.equal(e.membres.length, 1);
  assert.deepEqual([e.but, e.suite, e.record, e.invite], [6, 2, 4, true]);
  assert.deepEqual([e.membres[0].sexe, e.membres[0].seances.length, e.membres[0].statues.length], ['femme', 1, 1]);
});

test('une séance envoyée ou notée deux fois ne compte qu’une fois', () => {
  const s = seancesFaites([seance('1', '2026-12-21'), seance('1', '2026-12-21'), seance('2', '2026-12-21', 'Open gym', '2026-12-21T12:00:00Z'), seance('3', '2026-12-21', 'Course')]);
  assert.deepEqual(s.map((x) => x.id), ['2', '3']);
});

test('mes séances pas encore envoyées comptent tout de suite, et je passe en premier', () => {
  const e = { nom: 'OURS', but: 4, suite: 0, record: 0, invite: false, membres: [membre(B), membre(A, [seance('1', '2026-12-21')])] };
  const vu = avecMesSeances(e, A, [seance('1', '2026-12-21'), seance('2', '2026-12-23')]);
  assert.deepEqual(vu.membres.map((m) => m.id), [A, B]);
  assert.deepEqual(vu.membres[0].seances.map((s) => s.id), ['2', '1']);
});

test('la semaine : du lundi au dimanche, faites seulement', () => {
  const membres = [membre(A, [seance('1', '2026-12-20'), seance('2', '2026-12-21')]), membre(B, [seance('3', '2026-12-23'), seance('4', '2026-12-28')])];
  assert.equal(faitesCetteSemaine(membres, '2026-12-23'), 2);
  const points = pointsDe(membres[0], '2026-12-23');
  assert.deepEqual(points.map((p) => p.faite), [true, false, false, false, false, false, false]);
  assert.equal(points[2].aujourdhui, true);
  assert.equal(tempsRestant('2026-12-21'), 'Encore 7 jours');
  assert.equal(tempsRestant('2026-12-27'), 'Dernier jour');
});

test('le défi : le meilleur jour de la semaine, le plus récent à égalité', () => {
  assert.deepEqual(memeJour([membre(A), membre(B)], '2026-12-23'), { jour: null, combien: 0 });
  const membres = [membre(A, [seance('1', '2026-12-21'), seance('2', '2026-12-22')]), membre(B, [seance('3', '2026-12-21'), seance('4', '2026-12-22')]), membre(C, [seance('5', '2026-12-14')])];
  assert.deepEqual(memeJour(membres, '2026-12-23'), { jour: '2026-12-22', combien: 2 });
});

test('à saluer : aujourd’hui ou hier, jamais soi, une seule fois', () => {
  const b = membre(B, [seance('1', '2026-12-22')]);
  assert.equal(aSaluer(b, [], A, '2026-12-23'), 'oui');
  assert.equal(aSaluer(b, [], B, '2026-12-23'), 'non');
  assert.equal(aSaluer(b, [], A, '2026-12-24'), 'non');
  // Le casier et l'iPhone n'écrivent pas l'heure pareil : on compare des dates, pas des textes.
  assert.equal(aSaluer(b, [mot('m', A, B, '2026-12-22T10:30:00.000Z')], A, '2026-12-23'), 'fait');
  assert.equal(aSaluer(b, [mot('m', A, B, '2026-12-22T10:30:00+02:00')], A, '2026-12-23'), 'oui'); // 8 h 30 : avant la séance
  assert.equal(aSaluer(membre(C), [], A, '2026-12-23'), 'non');
});

test('à la une : qui attend un mot d’abord, sinon le dernier à avoir bougé', () => {
  const b = membre(B, [seance('1', '2026-12-23')]);
  const c = membre(C, [seance('2', '2026-12-22')]);
  assert.equal(aLaUne([c, b], [], A, '2026-12-23').id, B);
  assert.equal(aLaUne([c, b], [mot('m', A, B, '2026-12-23T11:00:00Z')], A, '2026-12-23').id, C);
  assert.equal(aLaUne([membre(C)], [], A, '2026-12-23').id, C);
  assert.equal(aLaUne([], [], A, '2026-12-23'), null);
});

test('les mots : un envoi à toute l’équipe se lit et se compte une fois', () => {
  const t = '2026-12-23T08:00:00Z';
  const messages = [mot('1', A, B, t), { ...mot('2', A, C, t), enAttente: true }, mot('3', B, A, '2026-12-23T09:00:00Z', 'Merci'), mot('4', A, B, '2026-12-22T08:00:00Z')];
  const vus = motsDe(messages, A);
  assert.deepEqual(vus.map((m) => m.id), ['3', '1', '4']);
  assert.deepEqual([vus[1].aTous, vus[1].enAttente, vus[2].aTous], [true, true, false]);
  assert.equal(motsEnvoyes(messages, A), 2);
  assert.deepEqual(nonVus(messages, A, null).map((m) => m.id), ['3']);
  assert.deepEqual(nonVus(messages, A, '2026-12-23T09:00:00Z'), []);
});

test('texte et nom : espaces retirés, longueur tenue', () => {
  assert.equal(texteEnvoyable('  Bien   joué \n'), 'Bien joué');
  assert.equal(texteEnvoyable('   '), null);
  assert.equal(texteEnvoyable('a'.repeat(141)), null);
  assert.equal(nomEnvoyable(' LES OURS '), 'LES OURS');
  assert.equal(nomEnvoyable('LES OURSONS'), null);
  assert.equal(nomEnvoyable(''), null);
});

test('le moment en clair, et rien de fait n’est pas un reproche', () => {
  const maintenant = new Date(2026, 11, 23, 12, 0);
  assert.equal(quandEnClair(new Date(2026, 11, 23, 11, 59, 30).toISOString(), maintenant), 'à l’instant');
  assert.equal(quandEnClair(new Date(2026, 11, 23, 9, 0).toISOString(), maintenant), 'il y a 3 h');
  assert.equal(quandEnClair(new Date(2026, 11, 22, 23, 0).toISOString(), maintenant), 'hier');
  assert.equal(quandEnClair(new Date(2026, 11, 14, 9, 0).toISOString(), maintenant), 'lundi 14 déc.');
  assert.equal(dernierFait(membre(A), maintenant), 'Rien pour l’instant');
});

test('la photo d’équipe : une place par personne, de 1 à 10, toujours dans l’écran', () => {
  for (let n = 1; n <= 10; n++) {
    const places = placer(n);
    assert.equal(places.length, n);
    assert.equal(places[0].rang, 0);
    assert.equal(new Set(places.map((p) => `${p.x}|${p.rang}`)).size, n);
    assert.ok(places.every((p) => p.x > 20 && p.x < 373));
  }
});
