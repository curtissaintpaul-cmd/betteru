// Tests de la forme du jour et des versions adaptées (PRD, section 4). Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aNoter, estBlocDeTravail } from '../../src/regles/charges.ts';
import {
  adapterSeance,
  allegerFormat,
  allegerVolume,
  couleurForme,
  criteresMauvais,
  dureeDe,
  formeValide,
  sollicite,
} from '../../src/regles/forme.ts';

const forme = (extra = {}) => ({
  id: 'f1', jour: '2026-11-30', noteeLe: '2026-11-30T07:00:00Z',
  energie: 'moyenne', fatigue: 'moyenne', recuperation: 'moyenne', gene: false, zone: null, temps: 60, ...extra,
});

// ───────── Couleur [P5] ─────────

test('couleur : aucun, un, deux ou trois critères mauvais', () => {
  assert.equal(couleurForme(forme()), 'orange');
  assert.equal(couleurForme(forme({ energie: 'faible' })), 'jaune');
  assert.equal(couleurForme(forme({ fatigue: 'forte' })), 'jaune');
  assert.equal(couleurForme(forme({ recuperation: 'mauvaise' })), 'jaune');
  assert.equal(couleurForme(forme({ energie: 'faible', fatigue: 'forte' })), 'bleu');
  assert.equal(criteresMauvais(forme({ energie: 'faible', fatigue: 'forte', recuperation: 'mauvaise' })), 3);
  assert.equal(couleurForme(forme({ energie: 'elevee', fatigue: 'faible', recuperation: 'bonne' })), 'orange');
});

test('couleur : la gêne passe avant tout', () => {
  assert.equal(couleurForme(forme({ gene: true, zone: 'genou' })), 'jaune'); // au mieux jaune
  assert.equal(couleurForme(forme({ gene: true, zone: 'genou', energie: 'faible', fatigue: 'forte' })), 'bleu');
  assert.equal(couleurForme(forme({ gene: true, zone: null })), 'bleu'); // sans zone : récupération
});

// ───────── Bibliothèque et séance fictives ─────────

const FICHES = {
  1: { famille: 'mobilite', muscles: ['haut du dos', 'arrière des cuisses (ischio-jambiers)'] }, // échauffement
  10: { famille: 'jambes', muscles: ['quadriceps', 'fessiers'] }, // squat
  11: { famille: 'dos', muscles: ['dorsaux (grands muscles du dos)', 'biceps'] }, // rowing
  12: { famille: 'force', muscles: ['pectoraux', 'triceps (arrière des bras)'] }, // développé
  13: { famille: 'gainage', muscles: ['abdos'] }, // finisher
  14: { famille: 'mobilite', muscles: ['fléchisseurs de hanche'] }, // retour au calme
  15: { famille: 'mobilite', muscles: [] }, // muscles non renseignés
  20: { famille: 'mobilite', muscles: ['épaules'] }, // récupération
  21: { famille: 'mobilite', muscles: ['fessiers', 'hanches'] },
};
const fiche = (n) => FICHES[n];
const ex = (id, numero, nom, volume = '3 × 10') => ({ id, numero, nom, volume, repos: null, note: null, source: 'T01' });
const seance = () => ({
  id: 'og-2026-11-30', jour: '2026-11-30', nature: 'open-gym', titre: 'Corps entier', objectif: 'o', duree_min: 55, difficulte: 'moyenne', cle: false,
  blocs: [
    { titre: 'Échauffement', format: '1 tour', finisher: false, theme: null, duree_min: 5, exercices: [ex('e1', 1, 'Ouverture du dos', '5')] },
    { titre: 'Travail', format: '3 séries par exercice', finisher: false, theme: null, duree_min: 30, exercices: [ex('t1', 10, 'Squat goblet'), ex('t2', 11, 'Rowing haltère'), ex('t3', 12, 'Développé couché')] },
    { titre: 'Retour au calme', format: '1 tour', finisher: false, theme: null, duree_min: 10, exercices: [ex('c1', 14, 'Étirement hanche', '30 s')] },
    { titre: 'Finisher', format: '10 min, 3 tours', finisher: true, theme: 'abdos', duree_min: 10, exercices: [ex('f1', 13, 'Cocon', '10')] },
  ],
});
const recuperation = {
  id: 'recup-2026-11-30', jour: '2026-11-30', nature: 'recuperation', titre: 'Récupération', objectif: 'Bouger en douceur.', duree_min: 20, difficulte: 'facile', cle: false,
  blocs: [{ titre: 'Mobilité', format: '1 tour', finisher: false, theme: null, duree_min: 20, exercices: [ex('r1', 20, 'Cercles d’épaules', '10'), ex('r2', 21, 'Bascules 90/90', '8 par côté')] }],
};
const ctx = (extra = {}) => ({
  recuperation,
  fiche,
  estBlocDeTravail,
  aNoter: (e, b) => aNoter(e, b, e.numero === null ? undefined : fiche(e.numero)?.famille),
  ...extra,
});
const noms = (s) => s.blocs.flatMap((b) => b.exercices.map((e) => e.nom));
const tous = (s) => s.blocs.flatMap((b) => b.exercices);

// ───────── Versions ─────────

test('forme non renseignée : séance du programme telle quelle', () => {
  const a = adapterSeance(seance(), null, ctx());
  assert.equal(a.version, 'complete');
  assert.equal(a.couleur, null);
  assert.deepEqual(a.seance, seance());
});

test('orange : complète', () => {
  const a = adapterSeance(seance(), forme(), ctx());
  assert.equal(a.version, 'complete');
  assert.deepEqual(a.seance.blocs, seance().blocs);
  assert.deepEqual(a.changements, []);
});

test('jaune : une série de moins, pas de finisher, un cran plus léger', () => {
  const a = adapterSeance(seance(), forme({ fatigue: 'forte' }), ctx());
  assert.equal(a.version, 'allegee');
  assert.equal(a.seance.blocs.some((b) => b.finisher), false);
  const travail = a.seance.blocs.find((b) => b.titre === 'Travail');
  assert.equal(travail.format, '2 séries par exercice');
  assert.deepEqual(travail.exercices.map((e) => e.volume), ['2 × 10', '2 × 10', '2 × 10']);
  assert.ok(travail.exercices.every((e) => e.note.includes('cran plus léger')));
  assert.equal(travail.duree_min, 20); // 30 min × 2/3
  // L'échauffement et le retour au calme ne bougent pas.
  assert.deepEqual(a.seance.blocs[0], seance().blocs[0]);
  assert.equal(a.seance.duree_min, 35);
  assert.equal(a.seance.id, 'og-2026-11-30');
});

test('bleu : la récupération de la semaine, sous le même identifiant ; sans elle, repos', () => {
  const a = adapterSeance(seance(), forme({ energie: 'faible', recuperation: 'mauvaise' }), ctx());
  assert.equal(a.version, 'recuperation');
  assert.equal(a.seance.id, 'og-2026-11-30');
  assert.deepEqual(noms(a.seance), ['Cercles d’épaules', 'Bascules 90/90']);
  const r = adapterSeance(seance(), forme({ energie: 'faible', recuperation: 'mauvaise' }), ctx({ recuperation: undefined }));
  assert.equal(r.version, 'repos');
  assert.equal(r.seance, null);
});

// ───────── Gêne ─────────

test('gêne au genou : squat retiré, le reste allégé, rien d’ajouté', () => {
  const a = adapterSeance(seance(), forme({ gene: true, zone: 'genou' }), ctx());
  assert.equal(a.version, 'allegee');
  assert.ok(!noms(a.seance).includes('Squat goblet'));
  assert.ok(a.retires.some((r) => r.nom === 'Squat goblet' && r.raison === 'gêne au genou'));
  const avant = new Set(tous(seance()).map((e) => e.id));
  assert.ok(tous(a.seance).every((e) => avant.has(e.id))); // jamais un exercice nouveau
});

test('gêne à l’épaule : rowing et développé retirés, l’échauffement gardé en douceur', () => {
  const a = adapterSeance(seance(), forme({ gene: true, zone: 'epaule' }), ctx());
  for (const n of ['Rowing haltère', 'Développé couché']) assert.ok(!noms(a.seance).includes(n), n);
  assert.ok(noms(a.seance).includes('Squat goblet'));
  // L'échauffement reste, toujours (Curtis, 28/11) ; ce qui y sollicite la zone se fait en douceur.
  const echauffement = a.seance.blocs[0];
  assert.equal(echauffement.titre, 'Échauffement');
  assert.deepEqual(echauffement.exercices.map((e) => e.nom), ['Ouverture du dos']);
  assert.ok(echauffement.exercices[0].note.includes('En douceur à l’épaule'));
  assert.ok(!a.retires.some((r) => r.nom === 'Ouverture du dos'));
  assert.ok(a.changements.some((c) => c.startsWith('Échauffement gardé')));
});

test('gêne au ventre : abdos retirés (et le finisher l’est déjà en jaune)', () => {
  const a = adapterSeance(seance(), forme({ gene: true, zone: 'ventre' }), ctx());
  assert.ok(!noms(a.seance).includes('Cocon'));
});

test('gêne dans une récupération : la zone est retirée là aussi', () => {
  const a = adapterSeance(seance(), forme({ gene: true, zone: 'epaule', energie: 'faible', fatigue: 'forte' }), ctx());
  assert.equal(a.version, 'recuperation');
  assert.deepEqual(noms(a.seance), ['Bascules 90/90']);
});

test('zone : dans le doute, on retire', () => {
  assert.equal(sollicite({ nom: 'Inconnu', numero: null }, undefined, 'genou'), true); // hors bibliothèque
  assert.equal(sollicite({ nom: 'Fiche absente', numero: 99 }, undefined, 'genou'), true);
  assert.equal(sollicite({ nom: 'Muscles non dits', numero: 15 }, fiche(15), 'cheville'), true);
  assert.equal(sollicite({ nom: 'Burpee', numero: 30 }, { famille: 'corps-entier', muscles: ['corps entier'] }, 'hanche'), true);
  assert.equal(sollicite({ nom: 'Rowing haltère', numero: 11 }, fiche(11), 'genou'), false);
});

// ───────── Temps [P6] ─────────

test('temps : finisher, puis retour au calme, puis une série de moins ; jamais l’échauffement', () => {
  const t45 = adapterSeance(seance(), forme({ temps: 45 }), ctx());
  assert.equal(t45.version, 'complete');
  assert.equal(t45.seance.blocs.some((b) => b.finisher), false);
  assert.ok(t45.seance.blocs.some((b) => b.titre === 'Retour au calme'));
  assert.equal(t45.dureeMin, 45);

  const t30 = adapterSeance(seance(), forme({ temps: 30 }), ctx());
  assert.deepEqual(t30.seance.blocs.map((b) => b.titre), ['Échauffement', 'Travail']);
  assert.equal(t30.seance.blocs[1].format, '2 séries par exercice');
  assert.equal(t30.dureeMin, 25);
  assert.ok(t30.changements.some((c) => c.includes('Pour tenir en 30 min')));

  const t15 = adapterSeance(seance(), forme({ temps: 15 }), ctx());
  assert.equal(t15.seance.blocs[0].titre, 'Échauffement'); // toujours là
  assert.equal(t15.seance.blocs[1].format, '1 série par exercice');
  assert.ok(t15.dureeMin <= 15);

  const t60 = adapterSeance(seance(), forme({ temps: 60 }), ctx());
  assert.equal(dureeDe(t60.seance), 55);
});

test('temps : si même raccourcie elle dépasse, on le dit', () => {
  const longue = seance();
  longue.blocs[0].duree_min = 20; // un échauffement de 20 min ne se retire pas
  const a = adapterSeance(longue, forme({ temps: 15 }), ctx());
  assert.ok(a.changements.some((c) => c.startsWith('Même raccourcie')));
});

// ───────── Alléger : formats ─────────

test('alléger : volumes et formats', () => {
  assert.equal(allegerVolume('3 × 10'), '2 × 10');
  assert.equal(allegerVolume('2 × 12 à 15 par jambe'), '1 × 12 à 15 par jambe');
  assert.equal(allegerVolume('1 × 8'), '1 × 8');
  assert.equal(allegerVolume('10'), '10');
  assert.equal(allegerFormat('3 tours'), '2 tours');
  assert.equal(allegerFormat('3 à 4 tours, 1 min de repos entre les tours'), '2 à 3 tours, 1 min de repos entre les tours');
  assert.equal(allegerFormat('2 à 3 tours de l’enchaînement'), '1 à 2 tours de l’enchaînement');
  assert.equal(allegerFormat('AMRAP 20 min'), 'AMRAP 15 min');
  assert.equal(allegerFormat('1 tour, sans pause'), '1 tour, sans pause');
  assert.equal(allegerFormat('séries'), 'séries');
  assert.equal(allegerFormat('2 tours'), '1 tour');
});

// ───────── Relecture ─────────

test('forme relue : bonne forme seulement', () => {
  assert.equal(formeValide(forme()), true);
  assert.equal(formeValide(forme({ gene: true, zone: 'genou' })), true);
  assert.equal(formeValide(forme({ zone: 'genou' })), false); // une zone sans gêne
  assert.equal(formeValide(forme({ temps: 20 })), false);
  assert.equal(formeValide(forme({ energie: 'top' })), false);
  assert.equal(formeValide(null), false);
});
