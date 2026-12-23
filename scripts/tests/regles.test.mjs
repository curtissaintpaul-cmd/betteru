// Tests des règles pures (src/regles). Lancer : npm run tests
// Node lit directement les fichiers TypeScript (types retirés à la volée).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adresseCachee, codeValide, nettoyerSaisie, profilDeAdresse, profilDuPrenom } from '../../src/regles/code.ts';
import { depuisLigneSeance, versLigneDuo, versLigneSeance } from '../../src/regles/partage.ts';
import { reponsesCompletes, versValidation } from '../../src/regles/validation.ts';

test('code : 6 chiffres minimum, chiffres seulement', () => {
  assert.equal(codeValide('12345'), false);
  assert.equal(codeValide('123456'), true);
  assert.equal(codeValide('12345a'), false);
  assert.equal(codeValide(''), false);
  assert.equal(codeValide('1'.repeat(21)), false);
  assert.equal(nettoyerSaisie(' 12 34-56 '), '123456');
});

test('adresse cachée : inventée, réservée, réversible', () => {
  assert.equal(adresseCachee('Curtis'), 'curtis@betteru.invalid');
  assert.equal(adresseCachee('Malaurie'), 'malaurie@betteru.invalid');
  assert.equal(profilDeAdresse('MALAURIE@betteru.invalid'), 'Malaurie');
  assert.equal(profilDeAdresse('quelquun@ailleurs.fr'), undefined);
  assert.equal(profilDeAdresse(undefined), undefined);
  assert.equal(profilDuPrenom(' malaurie '), 'Malaurie'); // « J'ai déjà un compte » : le duo se reconnaît au prénom
  assert.equal(profilDuPrenom('Inès'), undefined);
});

const maintenant = new Date(2026, 10, 28, 9, 30);
const base = { id: '7d3f1c1e-0000-4000-8000-000000000001', noteeLe: '2026-11-28T08:30:00.000Z' };

test('vitrine Duo : jamais la raison d’une absence', () => {
  const v = versValidation('exemple', { faite: false, raison: 'maladie' }, maintenant);
  const duo = versLigneDuo({ ...v, ...base });
  assert.deepEqual(Object.keys(duo).sort(), ['bien_passee', 'duree_min', 'faite', 'id', 'jour', 'notee_le', 'type']);
  assert.equal(duo.faite, false);
  assert.equal(duo.bien_passee, null);
  assert.ok(!JSON.stringify(duo).includes('maladie'));
});

test('vitrine Duo : jamais le ressenti ni les problèmes', () => {
  const v = versValidation('exemple', { faite: true, ressenti: 'dur', bienPassee: false, problemes: ['gene', 'fatigue'] }, maintenant);
  const duo = versLigneDuo({ ...v, ...base });
  assert.equal(duo.bien_passee, false);
  assert.deepEqual(Object.keys(duo).sort(), ['bien_passee', 'duree_min', 'faite', 'id', 'jour', 'notee_le', 'type']);
  const valeurs = JSON.stringify(Object.values(duo));
  for (const prive of ['dur', 'gene', 'fatigue']) assert.ok(!valeurs.includes(`"${prive}"`), prive);
});

test('vitrine Duo : type et durée vides tant qu’inconnus (rien d’inventé)', () => {
  const v = versValidation('exemple', { faite: true, ressenti: 'facile', bienPassee: true }, maintenant);
  const duo = versLigneDuo({ ...v, ...base });
  assert.equal(duo.type, null);
  assert.equal(duo.duree_min, null);
  assert.equal(versLigneDuo({ ...v, ...base, type: 'Renfo', dureeMin: 45 }).duree_min, 45);
});

test('séance privée : aller-retour avec le casier sans perte', () => {
  const cas = [
    { faite: false, raison: 'autre' },
    { faite: true, ressenti: 'moyen', bienPassee: true },
    { faite: true, ressenti: 'dur', bienPassee: false, problemes: ['temps'] },
  ];
  for (const reponses of cas) {
    assert.ok(reponsesCompletes(reponses));
    const e = { ...versValidation('exemple', reponses, maintenant), ...base };
    const ligne = versLigneSeance(e);
    assert.equal(ligne.jour, '2026-11-28');
    const retour = depuisLigneSeance(ligne);
    assert.deepEqual(JSON.parse(JSON.stringify(retour)), JSON.parse(JSON.stringify(e)));
  }
});

test('séance privée : respecte la contrainte de la base (cohérence)', () => {
  const pasFaite = versLigneSeance({ ...versValidation('exemple', { faite: false, raison: 'maladie' }, maintenant), ...base });
  assert.deepEqual([pasFaite.ressenti, pasFaite.bien_passee, pasFaite.problemes], [null, null, []]);
  const bien = versLigneSeance({ ...versValidation('exemple', { faite: true, ressenti: 'facile', bienPassee: true, problemes: ['gene'] }, maintenant), ...base });
  assert.deepEqual(bien.problemes, []); // bien passée → aucun problème envoyé
});
