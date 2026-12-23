// Tests du repos pendant la séance (#88). Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enMinutes, secondesDeRepos } from '../../src/regles/repos.ts';

test('repos : durées lues en secondes, rien d\'inventé', () => {
  assert.equal(secondesDeRepos('60 s'), 60);
  assert.equal(secondesDeRepos('90 secondes'), 90);
  assert.equal(secondesDeRepos('2 min'), 120);
  assert.equal(secondesDeRepos('1 min 30'), 90);
  assert.equal(secondesDeRepos("1'30"), 90);
  assert.equal(secondesDeRepos('45s'), 45);
  assert.equal(secondesDeRepos('le temps de souffler'), null);
  assert.equal(secondesDeRepos(null), null);
  assert.equal(secondesDeRepos('2 s'), null); // trop court pour un repos
});

test('repos : temps restant en clair', () => {
  assert.equal(enMinutes(65), '1:05');
  assert.equal(enMinutes(41.2), '0:42');
  assert.equal(enMinutes(-3), '0:00');
});
