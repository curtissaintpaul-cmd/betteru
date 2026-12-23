// Tests de la page Progrès : régularité, charges, records. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  bilanOpenGym,
  chercherMouvements,
  cleMouvement,
  historiqueLu,
  departBattu,
  detailMouvement,
  evolution,
  jourCourt,
  kgEnClair,
  mouvements,
  programmeEnVigueur,
  recordEnClair,
  regularite,
  regulariteFaitsSeulement,
  semaineEnClair,
} from '../../src/regles/progres.ts';

const prog = (id, du, prepareLe) => {
  const [a, m, j] = du.split('-').map(Number);
  const fin = new Date(Date.UTC(a, m - 1, j + 27)).toISOString().slice(0, 10);
  return { id, du, au: fin, prepareLe };
};
const og = (programme, id, jour) => ({ programme, id, jour });
const note = (seanceId, faite, date, noteeLe = `${date}T18:00:00Z`) => ({ seanceId, faite, date, noteeLe });
const serie = (poids_kg, tout_fait = true) => ({ poids_kg, tout_fait });
const charge = (numero, nom, series) => ({ exercice_id: `x-${numero ?? nom}`, numero, nom, series });
const seance = (seanceId, date, charges, faite = true, noteeLe = `${date}T18:00:00Z`) => ({ seanceId, faite, date, noteeLe, charges });

// ───────────── Régularité ─────────────

test('le programme en vigueur est le plus récemment préparé qui couvre la semaine', () => {
  const p1 = prog('p1', '2026-01-05', '2026-01-04T10:00:00Z');
  const p2 = prog('p2', '2026-01-12', '2026-01-11T10:00:00Z');
  assert.equal(programmeEnVigueur([p1, p2], '2026-01-05')?.id, 'p1');
  assert.equal(programmeEnVigueur([p1, p2], '2026-01-12')?.id, 'p2');
  assert.equal(programmeEnVigueur([p2, p1], '2026-01-19')?.id, 'p2');
  assert.equal(programmeEnVigueur([p1], '2026-03-02'), undefined);
});

test('régularité : faits sur prévus, semaine par semaine, avec le programme de chaque semaine', () => {
  const p1 = prog('p1', '2026-01-05', '2026-01-04T10:00:00Z');
  const p2 = prog('p2', '2026-01-12', '2026-01-11T10:00:00Z');
  const openGyms = [
    og('p1', 'og-a', '2026-01-05'),
    og('p1', 'og-b', '2026-01-08'),
    og('p1', 'og-c', '2026-01-12'), // remplacé par p2 pour la semaine du 12
    og('p2', 'og-c', '2026-01-12'),
    og('p2', 'og-d', '2026-01-15'),
    og('p2', 'og-e', '2026-01-19'),
    og('p2', 'og-f', '2026-01-22'),
  ];
  const notes = [note('og-a', true, '2026-01-05'), note('og-b', true, '2026-01-08'), note('og-c', false, '2026-01-12'), note('og-d', true, '2026-01-15'), note('og-e', true, '2026-01-19')];
  const semaines = regularite([p1, p2], openGyms, notes, '2026-01-20');
  assert.deepEqual(semaines, [
    { lundi: '2026-01-05', faits: 2, prevus: 2, enCours: false },
    { lundi: '2026-01-12', faits: 1, prevus: 2, enCours: false },
    { lundi: '2026-01-19', faits: 1, prevus: 2, enCours: true },
  ]);
});

test('régularité : rien avant le premier programme, au plus 8 semaines', () => {
  const p = prog('p', '2026-01-05', '2026-01-04T10:00:00Z');
  assert.equal(regularite([p], [], [], '2026-01-07').length, 1);
  const tard = regularite([p], [], [], '2026-06-03');
  assert.equal(tard.length, 8);
  assert.equal(tard.at(-1).lundi, '2026-06-01');
  assert.equal(tard.at(-1).prevus, 0); // aucun programme en vigueur : rien de prévu, pas « inventé »
  assert.deepEqual(regularite([], [], [], '2026-01-07'), []);
});

test('régularité : une séance pas faite, ou des séances hors programme, ne comptent pas', () => {
  const p = prog('p', '2026-01-05', '2026-01-04T10:00:00Z');
  const openGyms = [og('p', 'og-a', '2026-01-05'), og('p', 'og-b', '2026-01-08')];
  const notes = [note('essai', true, '2026-01-05'), note('og-a', false, '2026-01-05'), note('og-b', true, '2026-01-08', '2026-01-08T18:00:00Z'), note('og-b', false, '2026-01-08', '2026-01-08T09:00:00Z')];
  assert.equal(regularite([p], openGyms, notes, '2026-01-09')[0].faits, 1); // la note la plus récente d'og-b compte
});

test('régularité « faits seulement » pour un membre du groupe (porte ouverte)', () => {
  const s = regulariteFaitsSeulement(['2026-01-05', '2026-01-08', '2026-01-13', 'n’importe quoi'], '2026-01-14', 3);
  assert.deepEqual(
    s.map((x) => [x.lundi, x.faits, x.prevus, x.enCours]),
    [
      ['2025-12-29', 0, null, false],
      ['2026-01-05', 2, null, false],
      ['2026-01-12', 1, null, true],
    ],
  );
});

test('textes de la régularité', () => {
  assert.equal(semaineEnClair({ faits: 1, prevus: 2 }), '1 sur 2');
  assert.equal(semaineEnClair({ faits: 2, prevus: null }), '2');
  assert.equal(semaineEnClair({ faits: 0, prevus: 0 }), 'rien de prévu');
  const semaines = [
    { lundi: '2026-01-05', faits: 2, prevus: 2, enCours: false },
    { lundi: '2026-01-12', faits: 1, prevus: 2, enCours: false },
    { lundi: '2026-01-19', faits: 2, prevus: 2, enCours: true },
  ];
  // La semaine en cours ne compte que pour ce qui est fait : 2 + 1 finis, 2 de plus cette semaine.
  assert.deepEqual(bilanOpenGym(semaines), { faits: 5, prevus: 6, depuis: '2026-01-05' });
  assert.deepEqual(bilanOpenGym([semaines[1], { ...semaines[2], faits: 0 }]), { faits: 1, prevus: 2, depuis: '2026-01-12' });
  assert.deepEqual(bilanOpenGym([{ ...semaines[2], faits: 1 }]), { faits: 1, prevus: 2, depuis: null }); // toute première semaine
  assert.equal(bilanOpenGym([{ ...semaines[2], faits: 0, prevus: 0 }]), null);
  assert.equal(bilanOpenGym([]), null);
});

// ───────────── Charges et records ─────────────

test('un mouvement se reconnaît par sa fiche, sinon par son nom', () => {
  assert.equal(cleMouvement({ numero: 14, nom: 'Soulevé de terre' }), 'fiche-14');
  assert.equal(cleMouvement({ numero: null, nom: ' Gainage ' }), cleMouvement({ numero: null, nom: 'gainage' }));
});

test('courbe : le tour le plus lourd de chaque séance, de la plus ancienne à la plus récente', () => {
  const liste = mouvements([
    seance('s2', '2026-01-08', [charge(6, 'Fente bulgare', [serie(12), serie(null), serie(12, false)])]),
    seance('s1', '2026-01-05', [charge(6, 'Fente bulgare', [serie(10), serie(10), serie(10)])]),
  ]);
  assert.equal(liste.length, 1);
  assert.deepEqual(liste[0].points, [
    { jour: '2026-01-05', plusLourd: 10, toutFait: true },
    { jour: '2026-01-08', plusLourd: 12, toutFait: false },
  ]);
});

test('deux records : le plus lourd noté, et le plus lourd avec toutes les reps', () => {
  const [m] = mouvements([
    seance('s1', '2026-01-05', [charge(14, 'Soulevé de terre sur une jambe', [serie(10), serie(10)])]),
    seance('s2', '2026-01-08', [charge(14, 'Soulevé de terre sur une jambe', [serie(12, false), serie(12, false)])]),
    seance('s3', '2026-01-12', [charge(14, 'Soulevé de terre sur une jambe', [serie(10), serie(11, false)])]),
  ]);
  assert.deepEqual(m.plusLourd, { kg: 12, jour: '2026-01-08' });
  assert.deepEqual(m.serieComplete, { kg: 10, jour: '2026-01-05' }); // à poids égal, la première fois
});

test('« tu portes plus lourd » : seulement si le record a dépassé le premier poids', () => {
  const m = (poids) => mouvements(poids.map((kg, i) => seance(`s${i}`, `2026-01-0${i + 1}`, [charge(14, 'Soulevé', [serie(kg)])])))[0];
  assert.deepEqual(departBattu(m([null, 10, 14, 12])), { kg: 10, jour: '2026-01-02' });
  assert.equal(departBattu(m([10, 10])), null);
  assert.equal(departBattu(m([12, 10])), null);
  assert.equal(departBattu(m([null])), null);
});

test('d’une séance à l’autre, en clair', () => {
  const p = (plusLourd, toutFait = true) => ({ plusLourd, toutFait });
  const points = [p(10), p(12.5), p(12.5, false), p(10)];
  assert.equal(evolution(points, 0), 'tu démarrais, toutes les répétitions');
  assert.equal(evolution(points, 1), '2,5\u00a0kg de plus, toutes les répétitions');
  assert.equal(evolution(points, 2), 'même poids, pas toutes les répétitions');
  assert.equal(evolution(points, 3), '2,5\u00a0kg de moins, toutes les répétitions');
  assert.equal(evolution([p(10)], 0), 'toutes les répétitions');
});

test('poids du corps seulement : pas de record, détail en clair', () => {
  const [m] = mouvements([
    seance('s1', '2026-01-05', [charge(null, 'Pompes', [serie(null), serie(null)])]),
    seance('s2', '2026-01-08', [charge(null, 'Pompes', [serie(null, false)])]),
  ]);
  assert.equal(m.poidsDuCorps, true);
  assert.equal(m.plusLourd, null);
  assert.equal(detailMouvement(m), 'Poids du corps · 2 séances');
});

test('ordre : le dernier fait d’abord ; séances pas faites et notes refaites gérées', () => {
  const liste = mouvements([
    seance('s1', '2026-01-05', [charge(1, 'Squat', [serie(40)]), charge(2, 'Rowing', [serie(20)])]),
    seance('s2', '2026-01-08', [charge(2, 'Rowing', [serie(22)])]),
    seance('s3', '2026-01-09', [charge(3, 'Presse', [serie(50)])], false), // pas faite : ignorée
    seance('s2', '2026-01-08', [charge(2, 'Rowing', [serie(24)])], true, '2026-01-08T20:00:00Z'), // refaite : la plus récente
  ]);
  assert.deepEqual(liste.map((m) => m.nom), ['Rowing', 'Squat']);
  assert.equal(liste[0].points.length, 2);
  assert.equal(liste[0].plusLourd.kg, 24);
  assert.equal(detailMouvement(liste[0]), '2 séances · dernière le 8 janv.');
  assert.equal(detailMouvement(liste[1]), '1 séance · le 5 janv.');
});

test('formats courts', () => {
  assert.equal(jourCourt('2026-12-01'), '1er déc.');
  assert.equal(kgEnClair(7.5), '7,5 kg');
  assert.deepEqual(mouvements([]), []);
});

test('historique relu : les lignes abîmées sont ignorées', () => {
  const lu = historiqueLu({
    programmes: [{ id: 'p', du: '2026-01-05', au: '2026-02-01', prepareLe: '2026-01-04T10:00:00Z' }, { id: 'p2', du: 'hier' }, null],
    openGyms: [{ programme: 'p', id: 'og-a', jour: '2026-01-05' }, { programme: 'p', id: '', jour: '2026-01-05' }, 3],
  });
  assert.equal(lu.programmes.length, 1);
  assert.equal(lu.openGyms.length, 1);
  assert.deepEqual(historiqueLu(null), { programmes: [], openGyms: [] });
  assert.deepEqual(historiqueLu('texte'), { programmes: [], openGyms: [] });
});

test('recherche d’un mouvement : sans accents ni majuscules, tous les mots', () => {
  const liste = [{ nom: 'Soulevé de terre sur une jambe' }, { nom: 'Fente bulgare (pied arrière sur un banc)' }, { nom: 'Mollets sur une jambe' }];
  assert.deepEqual(chercherMouvements(liste, 'souleve').map((m) => m.nom), ['Soulevé de terre sur une jambe']);
  assert.deepEqual(chercherMouvements(liste, 'JAMBE sur').length, 2);
  assert.equal(chercherMouvements(liste, '  ').length, 3);
  assert.equal(chercherMouvements(liste, 'squat').length, 0);
});

test('record sur la ligne de la liste', () => {
  assert.equal(recordEnClair({ plusLourd: { kg: 12, jour: '2026-01-05' } }), '12\u00a0kg');
  assert.equal(recordEnClair({ plusLourd: null }), 'Poids du corps');
});
