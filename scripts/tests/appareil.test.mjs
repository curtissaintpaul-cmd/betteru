import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enTelephone, versionIos } from '../../src/regles/appareil.ts';

test('la version web dit « téléphone », avec le bon petit mot devant', () => {
  assert.equal(enTelephone('Une seule fois sur cet iPhone.'), 'Une seule fois sur ce téléphone.');
  assert.equal(enTelephone('Pas réussi à l’enregistrer sur l’iPhone.'), 'Pas réussi à l’enregistrer sur le téléphone.');
  assert.equal(enTelephone('si tu changes d’iPhone'), 'si tu changes de téléphone');
  assert.equal(enTelephone('le réglage de ton iPhone'), 'le réglage de ton téléphone');
  assert.equal(enTelephone('sur un autre iPhone'), 'sur un autre téléphone');
});

test('la version d’iOS se lit dans l’en-tête du navigateur', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  assert.equal(versionIos(`${iphone} Version/26.2 Mobile/15E148 Safari/604.1`), '26.2'); // iOS 26 fige « OS 18_6 »
  assert.equal(versionIos(`${iphone} Mobile/15E148`), '18.6 ou plus récent'); // ouverte depuis l'icône : pas de « Version/ »
  assert.equal(versionIos(`${iphone.replace('18_6', '18_7_1')} Mobile/15E148`), '18.7.1 ou plus récent');
  assert.equal(versionIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1'), '17.5.1');
  assert.equal(versionIos('Mozilla/5.0 (Linux; Android 16; SM-S921B; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0 Mobile Safari/537.36'), 'web');
  assert.equal(versionIos(''), 'web');
});
