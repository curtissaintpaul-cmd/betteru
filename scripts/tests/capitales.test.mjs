// Les grands mots tiennent dans la largeur : un navigateur les couperait (« MEU… »), l'iPhone les réduirait.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { largeurMot } from '../../src/apparence/capitales.ts';

test('largeur des grands mots', () => {
  assert.equal(largeurMot('FORCE', 0.66, -0.045), 0.66 * 5); // un mot ordinaire garde la taille d'avant
  assert.ok(largeurMot('MEUTE', 0.64, -0.05) > 5 * 0.64); // des lettres larges : le mot rétrécit
  assert.ok(largeurMot('LOURD', 0.64, -0.025) > 5 * 0.64);
  assert.equal(largeurMot('', 0.64, -0.05), 0.64); // jamais zéro : on divise par elle
});
