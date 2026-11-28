// Tests des charges notées pendant la séance. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  aNoter,
  chargeValide,
  derniereCharge,
  dureeMesuree,
  lirePoids,
  nombreSeries,
  resumeCharge,
} from '../../src/regles/charges.ts';
import { versLigneDuo, versLigneSeance } from '../../src/regles/partage.ts';

const travail = { titre: 'Haut du corps', finisher: false, format: '3 séries par exercice' };

test('à noter : travail et finisher, pas l’échauffement, la mobilité ni le cardio', () => {
  assert.equal(aNoter({ numero: 30 }, travail, 'dos'), true);
  assert.equal(aNoter({ numero: 140 }, { titre: 'Finisher', finisher: true }, 'gainage'), true);
  assert.equal(aNoter({ numero: 89 }, { titre: 'Échauffement', finisher: false }, 'force'), false);
  assert.equal(aNoter({ numero: 100 }, { titre: 'Retour au calme', finisher: false }, 'jambes'), false);
  assert.equal(aNoter({ numero: 77 }, travail, 'mobilite'), false);
  assert.equal(aNoter({ numero: 73 }, travail, 'cardio'), false);
});

test('nombre de séries : volume, puis format du bloc', () => {
  assert.equal(nombreSeries({ volume: '3 × 10' }, travail), 3);
  assert.equal(nombreSeries({ volume: '12' }, { format: '3 tours' }), 3);
  assert.equal(nombreSeries({ volume: '15' }, { format: '3 à 4 tours, 1 min de repos' }), 4);
  assert.equal(nombreSeries({ volume: '12' }, { format: 'AMRAP 20 min' }), null);
});

test('poids saisi : virgule, vide = poids du corps, refus de l’illisible', () => {
  assert.equal(lirePoids('12,5'), 12.5);
  assert.equal(lirePoids(' 20 '), 20);
  assert.equal(lirePoids(''), null);
  assert.equal(lirePoids('abc'), undefined);
  assert.equal(lirePoids('0'), undefined);
  assert.equal(lirePoids('400'), undefined);
});

const base = { exercice_id: 'og-1', numero: 30, nom: 'Rowing', poids_kg: 20, tout_fait: true, baisse_serie: null, baisse_kg: null };

test('note valable', () => {
  assert.equal(chargeValide(base, 3), true);
  assert.equal(chargeValide({ ...base, poids_kg: null }, 3), true);
  assert.equal(chargeValide({ ...base, tout_fait: false }, 3), false); // il faut la série
  assert.equal(chargeValide({ ...base, tout_fait: false, baisse_serie: 3, baisse_kg: 16 }, 3), true);
  assert.equal(chargeValide({ ...base, tout_fait: false, baisse_serie: 4 }, 3), false); // 3 séries seulement
  assert.equal(chargeValide({ ...base, tout_fait: false, baisse_serie: 2, baisse_kg: 24 }, 3), false); // pas une baisse
  assert.equal(chargeValide({ ...base, tout_fait: false, baisse_serie: 2 }, 3), true); // kg facultatif
  assert.equal(chargeValide({ ...base, baisse_serie: 2 }, 3), false); // tout fait : pas de baisse
});

test('résumé en clair', () => {
  assert.equal(resumeCharge(base), '20 kg · tout fait');
  assert.equal(resumeCharge({ ...base, poids_kg: 12.5 }), '12,5 kg · tout fait');
  assert.equal(resumeCharge({ ...base, poids_kg: null }), 'Poids du corps · tout fait');
  assert.equal(resumeCharge({ ...base, tout_fait: false, baisse_serie: 3, baisse_kg: 16 }), '20 kg · baissé à 16 kg à la série 3');
  assert.equal(resumeCharge({ ...base, tout_fait: false, baisse_serie: 2 }), '20 kg · pas tout fait, à partir de la série 2');
});

test('la dernière fois : seulement une séance faite, la plus récente', () => {
  const historique = [
    { faite: true, noteeLe: '2026-11-30T18:00:00Z', charges: [{ ...base, poids_kg: 18 }] },
    { faite: true, noteeLe: '2026-12-07T18:00:00Z', charges: [{ ...base, poids_kg: 20 }] },
    { faite: false, noteeLe: '2026-12-10T18:00:00Z', charges: [{ ...base, poids_kg: 99 }] },
  ];
  assert.equal(derniereCharge(historique, 30)?.poids_kg, 20);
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
});
