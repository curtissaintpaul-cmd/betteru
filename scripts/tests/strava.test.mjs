// Tests du lien avec Strava, étape 1 (supabase/functions/strava/index.ts, src/regles/strava.ts).
// Lancer : npm run tests
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lienAutorisation, porteeSuffisante, PORTEE, versApp } from '../../supabase/functions/strava/index.ts';
import { messageRetourStrava } from '../../src/regles/strava.ts';

const TICKET = '0b6f2c1e-1111-4a2b-9c3d-123456789abc';

test('le lien mène à la page « Autoriser » de Strava, avec le ticket et la bonne portée', () => {
  const u = new URL(lienAutorisation('12345', 'https://projet.supabase.co/functions/v1/strava', TICKET));
  assert.equal(u.origin + u.pathname, 'https://www.strava.com/oauth/authorize');
  assert.equal(u.searchParams.get('client_id'), '12345');
  assert.equal(u.searchParams.get('redirect_uri'), 'https://projet.supabase.co/functions/v1/strava/retour');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('state'), TICKET);
  assert.equal(u.searchParams.get('scope'), PORTEE);
  assert.ok(!u.toString().includes('secret'), 'le secret ne part jamais dans le lien');
});

test('sans accès aux activités, le lien n’est pas gardé', () => {
  assert.equal(porteeSuffisante('read,activity:read_all'), true);
  assert.equal(porteeSuffisante('read activity:read'), true);
  assert.equal(porteeSuffisante('read'), false);
  assert.equal(porteeSuffisante(''), false);
  assert.equal(porteeSuffisante(null), false);
  assert.equal(porteeSuffisante('activity:read_allx'), false);
});

test('le retour dans l’app garde son adresse et ajoute le résultat', () => {
  assert.equal(versApp('exps://abc.exp.direct/--/profil', 'ok'), 'exps://abc.exp.direct/--/profil?strava=ok');
  assert.equal(versApp('http://localhost:8090/profil', 'refuse'), 'http://localhost:8090/profil?strava=refuse');
  assert.equal(versApp('betteru://profil?x=1', 'deja'), 'betteru://profil?x=1&strava=deja');
});

test('chaque résultat a sa phrase, le reste n’affiche rien', () => {
  for (const r of ['ok', 'refuse', 'portee', 'deja', 'erreur']) assert.ok(messageRetourStrava(r));
  assert.equal(messageRetourStrava(undefined), null);
  assert.equal(messageRetourStrava('constructor'), null);
  assert.equal(messageRetourStrava(['ok']), null);
});
