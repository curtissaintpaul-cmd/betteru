// Le tuto d'installation montre-t-il le bon chemin à chacun ?
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cheminPour, CONSIGNES, GESTES } from '../../src/ui/installation.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';

test('chaque navigateur reçoit son chemin', () => {
  assert.equal(cheminPour(`${IPHONE} Version/26.2 Mobile/15E148 Safari/604.1`, true), 'menu');
  assert.equal(cheminPour(`${IPHONE} Version/27.0 Mobile/15E148 Safari/604.1`, true), 'traits');
  assert.equal(cheminPour(`${IPHONE} Version/18.6 Mobile/15E148 Safari/604.1`, true), 'barre');
  assert.equal(cheminPour(`${IPHONE} CriOS/143.0 Mobile/15E148 Safari/604.1`, true), 'haut');
  assert.equal(cheminPour(MAC, true), 'haut'); // un iPad
  assert.equal(cheminPour(MAC, false), null); // un vrai Mac : pas de tuto
  assert.equal(cheminPour(`${IPHONE} Mobile/15E148 Instagram 400.0`, true), 'autre');
  assert.equal(cheminPour(`${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`, true), 'autre');
  assert.equal(cheminPour('Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36', true), 'android');
  assert.equal(cheminPour('Mozilla/5.0 (Linux; Android 16; SM-S921B; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/500.0]', true), 'autre');
  assert.equal(cheminPour('Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 SamsungBrowser/29.0 Chrome/136.0 Mobile Safari/537.36', true), 'android');
});

test('chaque chemin finit par l’ajout, et chaque geste a sa consigne', () => {
  for (const gestes of Object.values(GESTES)) {
    assert.deepEqual(gestes.slice(-3), ['liste', 'ajouter', 'fini']);
    for (const geste of gestes) assert.ok(CONSIGNES[geste]);
  }
});
