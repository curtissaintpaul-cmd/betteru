// Tests des notifications du Duo. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adresseValide, ecranDeNotification } from '../../src/regles/notifications.ts';

test('une notification n’ouvre que les écrans prévus', () => {
  assert.equal(ecranDeNotification({ lien: '/duo' }), '/duo');
  assert.equal(ecranDeNotification({ lien: '/aujourdhui' }), '/aujourdhui'); // « On y va ensemble »
  assert.equal(ecranDeNotification({ lien: '/profil' }), null);
  assert.equal(ecranDeNotification({ lien: 'https://exemple.invalid' }), null);
  assert.equal(ecranDeNotification({}), null);
  assert.equal(ecranDeNotification(null), null);
  assert.equal(ecranDeNotification('/duo'), null);
});

test('adresse de notification : même forme que celle exigée par le casier', () => {
  assert.equal(adresseValide('ExponentPushToken[abcDEF123_-]'), true);
  assert.equal(adresseValide('ExpoPushToken[abc]'), true);
  assert.equal(adresseValide('ExponentPushToken[]'), false);
  assert.equal(adresseValide('ExponentPushToken[abc] ; drop table'), false);
  assert.equal(adresseValide(undefined), false);
});
