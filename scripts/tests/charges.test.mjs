// Tests des charges notées pendant la séance. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  aNoter,
  chargeValide,
  chargesLues,
  derniereCharge,
  dureeMesuree,
  enTemps,
  lirePoids,
  lireReel,
  maxSeries,
  nomSerie,
  poidsPropose,
  resumeCharge,
  seriesCompletes,
  seriesPrevues,
} from '../../src/regles/charges.ts';
import { depuisLigneSeance, versLigneDuo, versLigneSeance } from '../../src/regles/partage.ts';

const travail = { titre: 'Haut du corps', finisher: false, format: '3 séries par exercice' };

test('à noter : travail et finisher, pas l’échauffement, la mobilité ni le cardio', () => {
  assert.equal(aNoter({ numero: 30 }, travail, 'dos'), true);
  assert.equal(aNoter({ numero: 140 }, { titre: 'Finisher', finisher: true }, 'gainage'), true);
  assert.equal(aNoter({ numero: 89 }, { titre: 'Échauffement', finisher: false }, 'force'), false);
  assert.equal(aNoter({ numero: 100 }, { titre: 'Retour au calme', finisher: false }, 'jambes'), false);
  assert.equal(aNoter({ numero: 77 }, travail, 'mobilite'), false);
  assert.equal(aNoter({ numero: 73 }, travail, 'cardio'), false);
});

test('tours prévus : volume, puis format du bloc', () => {
  assert.deepEqual(seriesPrevues({ volume: '3 × 10' }, travail), { min: 3, max: 3, unite: 'série' });
  assert.deepEqual(seriesPrevues({ volume: '12' }, { format: '3 tours' }), { min: 3, max: 3, unite: 'tour' });
  assert.deepEqual(seriesPrevues({ volume: '15' }, { format: '3 à 4 tours, 1 min de repos' }), { min: 3, max: 4, unite: 'tour' });
  assert.deepEqual(seriesPrevues({ volume: '30 s' }, { format: '2 à 3 tours de l’enchaînement' }), { min: 2, max: 3, unite: 'tour' });
  assert.equal(seriesPrevues({ volume: '12' }, { format: 'AMRAP 20 min' }), null);
  assert.deepEqual(seriesPrevues({ volume: '10' }, { format: '1 tour, sans pause' }), { min: 1, max: 1, unite: 'tour' });
  assert.equal(nomSerie(seriesPrevues({ volume: '3 × 10' }, travail), 2), 'Série 2');
  assert.equal(nomSerie(null, 4), 'Tour 4');
});

test('coché au dernier tour : le minimum prévu, ou dès le premier tour d’un AMRAP', () => {
  const trois = { min: 3, max: 3, unite: 'tour' };
  const troisQuatre = { min: 3, max: 4, unite: 'tour' };
  assert.equal(seriesCompletes(2, trois), false);
  assert.equal(seriesCompletes(3, trois), true);
  assert.equal(seriesCompletes(3, troisQuatre), true); // le 4e tour reste possible
  assert.equal(maxSeries(troisQuatre), 4);
  assert.equal(seriesCompletes(1, null), true);
  assert.equal(maxSeries(null), 20);
});

test('poids saisi : virgule, vide = poids du corps, refus de l’illisible', () => {
  assert.equal(lirePoids('12,5'), 12.5);
  assert.equal(lirePoids(' 20 '), 20);
  assert.equal(lirePoids(''), null);
  assert.equal(lirePoids('abc'), undefined);
  assert.equal(lirePoids('0'), undefined);
  assert.equal(lirePoids('400'), undefined);
});

const tour = (poids_kg, tout_fait = true) => ({ poids_kg, tout_fait });
const base = { exercice_id: 'og-1', numero: 30, nom: 'Rowing', series: [tour(12), tour(12), tour(12)] };
const TOURS = { min: 3, max: 3, unite: 'tour' };
const SERIES = { min: 3, max: 3, unite: 'série' };

test('note valable', () => {
  assert.equal(chargeValide(base), true);
  assert.equal(chargeValide({ ...base, series: [tour(null)] }), true); // poids du corps
  assert.equal(chargeValide({ ...base, series: [] }), false);
  assert.equal(chargeValide({ ...base, series: [tour(400)] }), false);
  assert.equal(chargeValide({ ...base, series: [tour(0)] }), false);
  assert.equal(chargeValide({ ...base, series: Array.from({ length: 21 }, () => tour(10)) }), false);
  assert.equal(chargeValide({ ...base, exercice_id: '' }), false);
});

test('résumé en clair, tour par tour', () => {
  assert.equal(resumeCharge(base, TOURS), '3 tours · 12 kg · tout fait');
  assert.equal(resumeCharge({ ...base, series: [tour(12.5)] }, SERIES), '1 série · 12,5 kg · tout fait');
  assert.equal(resumeCharge({ ...base, series: [tour(null), tour(null)] }, TOURS), '2 tours · poids du corps · tout fait');
  assert.equal(resumeCharge({ ...base, series: [tour(12)] }, SERIES, false), '12 kg · tout fait');
  assert.equal(resumeCharge({ ...base, series: [tour(null)] }, SERIES, false), 'Poids du corps · tout fait');
  assert.equal(
    resumeCharge({ ...base, series: [tour(12), tour(12), tour(10, false)] }, TOURS),
    'T1 12 kg · T2 12 kg · T3 10 kg, pas tout fait',
  );
  assert.equal(resumeCharge({ ...base, series: [tour(20), tour(18)] }, SERIES), 'S1 20 kg · S2 18 kg');
});

test('poids proposé : le tour d’avant, sinon la dernière fois, sinon rien', () => {
  assert.equal(poidsPropose([tour(12), tour(10)], { ...base, series: [tour(20)] }), 10);
  assert.equal(poidsPropose([], { ...base, series: [tour(14), tour(12)] }), 14);
  assert.equal(poidsPropose([], undefined), undefined);
  assert.equal(poidsPropose([tour(null)], undefined), null);
});

test('relecture : l’ancienne forme (une note par exercice) est ignorée', () => {
  const ancienne = { exercice_id: 'og-1', numero: 30, nom: 'Rowing', poids_kg: 20, tout_fait: true, baisse_serie: null, baisse_kg: null };
  assert.deepEqual(chargesLues([ancienne, base]), [base]);
  assert.deepEqual(chargesLues('pas un tableau'), []);
});

test('la dernière fois : seulement une séance faite, la plus récente', () => {
  const historique = [
    { faite: true, noteeLe: '2026-11-30T18:00:00Z', charges: [{ ...base, series: [tour(18)] }] },
    { faite: true, noteeLe: '2026-12-07T18:00:00Z', charges: [{ ...base, series: [tour(20)] }] },
    { faite: false, noteeLe: '2026-12-10T18:00:00Z', charges: [{ ...base, series: [tour(99)] }] },
  ];
  assert.equal(derniereCharge(historique, 30)?.series[0].poids_kg, 20);
  assert.equal(derniereCharge(historique, 31), undefined);
  assert.equal(derniereCharge(historique, null), undefined);
});

test('durée mesurée : de l’ouverture à la fin, rien au-delà de 4 h', () => {
  const debut = '2026-11-30T18:00:00.000Z';
  assert.equal(dureeMesuree(debut, new Date('2026-11-30T18:52:20Z')), 52);
  assert.equal(dureeMesuree(debut, new Date('2026-11-30T23:00:00Z')), null);
  assert.equal(dureeMesuree(null, new Date()), null);
});

test('confidentialité : les charges vont dans la séance privée, jamais dans la vitrine', () => {
  const e = {
    id: 'x', seanceId: 'og-2026-11-30', date: '2026-11-30', noteeLe: '2026-11-30T19:00:00Z',
    faite: true, ressenti: 'moyen', bienPassee: true, type: 'Open gym', dureeMin: 52, charges: [base],
  };
  assert.deepEqual(versLigneSeance(e).charges, [base]);
  assert.equal(versLigneSeance(e).duree_min, 52);
  const duo = versLigneDuo(e);
  assert.equal('charges' in duo, false);
  assert.equal(JSON.stringify(duo).includes('kg'), false);
  // Pas faite : aucune charge envoyée, même si l'écran en avait.
  const pasFaite = { ...e, faite: false, raison: 'autre', ressenti: undefined, bienPassee: undefined };
  assert.deepEqual(versLigneSeance(pasFaite).charges, []);
  assert.equal(versLigneSeance(pasFaite).duree_min, null);
  // Aller-retour par le casier : les tours reviennent tels quels.
  assert.deepEqual(depuisLigneSeance(versLigneSeance(e)).charges, [base]);
});

test('confidentialité : distance et notes restent dans la séance privée', () => {
  const e = {
    id: 'x', seanceId: 'course-2026-12-01', date: '2026-12-01', noteeLe: '2026-12-01T19:00:00Z',
    faite: true, ressenti: 'moyen', bienPassee: true, type: 'Course', dureeMin: 46, distanceKm: 8.2, notes: 'Vent de face',
  };
  assert.equal(versLigneSeance(e).distance_km, 8.2);
  assert.deepEqual(Object.keys(versLigneDuo(e)).sort(), ['bien_passee', 'duree_min', 'faite', 'id', 'jour', 'notee_le', 'type']);
  const retour = depuisLigneSeance(versLigneSeance(e));
  assert.equal(retour.distanceKm, 8.2);
  assert.equal(retour.notes, 'Vent de face');
  // Pas faite : plus de distance, mais la note écrite est gardée.
  const pasFaite = versLigneSeance({ ...e, faite: false, raison: 'autre' });
  assert.equal(pasFaite.distance_km, null);
  assert.equal(pasFaite.notes, 'Vent de face');
});

// #89 et #90 : comme prévu, moins ou plus, avec les reps ou les secondes (facultatif).
test('plus / moins : valide, relu et écrit en clair', () => {
  const plus = { poids_kg: 12, tout_fait: true, ecart: 'plus', reps: 12 };
  const moins = { poids_kg: null, tout_fait: false, ecart: 'moins', secondes: 40 };
  const c = { exercice_id: 'e1', numero: 30, nom: 'Rowing', series: [{ poids_kg: 12, tout_fait: true }, plus], variante: 'dure' };
  assert.equal(chargeValide(c), true);
  assert.deepEqual(chargesLues([c]), [c]);
  assert.equal(chargeValide({ ...c, variante: 'extreme' }), false);
  assert.equal(chargeValide({ ...c, series: [{ ...plus, ecart: 'beaucoup' }] }), false);
  assert.equal(chargeValide({ ...c, series: [{ ...plus, reps: 0 }] }), false);
  assert.equal(chargeValide({ ...c, series: [{ ...plus, reps: 2.5 }] }), false);

  assert.equal(resumeCharge(c, null), 'T1 12 kg · T2 12 kg, plus, 12 reps');
  assert.equal(resumeCharge({ ...c, series: [moins] }, null), 'T1 poids du corps, moins, 40 s');
  // Sans écart : la forme courte d'avant ne change pas.
  assert.equal(resumeCharge({ ...c, series: [{ poids_kg: 12, tout_fait: true }, { poids_kg: 12, tout_fait: true }] }, null), '2 tours · 12 kg · tout fait');
  assert.equal(resumeCharge({ ...c, series: [{ poids_kg: 12, tout_fait: false }] }, null), 'T1 12 kg, pas tout fait');
});

test('exercice en temps et nombre réel lu', () => {
  assert.equal(enTemps('45 s'), true);
  assert.equal(enTemps('30 s par côté'), true);
  assert.equal(enTemps('3 × 30 s'), true);
  assert.equal(enTemps('1 min'), true);
  assert.equal(enTemps('3 × 10'), false);
  assert.equal(enTemps('8 par côté'), false);
  assert.equal(enTemps(null), false);
  assert.equal(lireReel(''), undefined);
  assert.equal(lireReel('12'), 12);
  assert.equal(lireReel('0'), null);
  assert.equal(lireReel('1,5'), null);
});
