import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enTelephone } from '../../src/regles/appareil.ts';

test('la version web dit « téléphone », avec le bon petit mot devant', () => {
  assert.equal(enTelephone('Une seule fois sur cet iPhone.'), 'Une seule fois sur ce téléphone.');
  assert.equal(enTelephone('Pas réussi à l’enregistrer sur l’iPhone.'), 'Pas réussi à l’enregistrer sur le téléphone.');
  assert.equal(enTelephone('si tu changes d’iPhone'), 'si tu changes de téléphone');
  assert.equal(enTelephone('le réglage de ton iPhone'), 'le réglage de ton téléphone');
  assert.equal(enTelephone('sur un autre iPhone'), 'sur un autre téléphone');
});
