// Tests des règles du parcours d'accueil (src/regles/onboarding.ts). Lancer : npm run tests
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { basculerGene, choisir, flux, pourcent, reperes, reponse, reponsesVides, valeurAuCran, RECORDS, zonesAllumees } from '../../src/regles/onboarding.ts';

const r = (extra) => ({ ...reponsesVides(), ...extra });

test('le flux suit le sport et le consentement', () => {
  const muscu = flux(r({ sport: 'muscu', consent: true }));
  assert.deepEqual(muscu.filter((e) => e.startsWith('rec:')), ['rec:pompes', 'rec:tractions', 'rec:squat']);
  assert.ok(muscu.includes('corps:poids'));
  const sansSante = flux(r({ sport: 'route', consent: false }));
  assert.ok(!sansSante.includes('genes'));
  assert.equal(sansSante.at(-1), 'eveil');
  assert.deepEqual(sansSante.slice(sansSante.indexOf('jours') + 1, sansSante.indexOf('jours') + 3), ['jourLong', 'piste']);
  assert.ok(!muscu.includes('jourLong') && !muscu.includes('piste'));
  const trail = flux(r({ sport: 'trail' }));
  assert.ok(trail.includes('jourLong') && !trail.includes('piste'));
});

test('questions des coureurs : bulles', () => {
  assert.equal(reponse(r({ jourLong: 5 }), 'jourLong'), 'Sortie longue le samedi');
  assert.equal(reponse(r({ jourLong: null }), 'jourLong'), 'Peu importe le jour');
  assert.equal(reponse(r({ piste: false }), 'piste'), 'Pas de piste');
});

test('la jauge ne recule jamais et atteint 100 % à la fin des questions', () => {
  for (const sport of ['muscu', 'route', 'trail', 'hybride']) {
  const rep = r({ sport, consent: true });
  const f = flux(rep);
  let avant = -1;
  for (let i = 0; i < f.length; i++) {
    const p = pourcent(rep, i);
    assert.ok(p >= avant, `recul à ${f[i]}`);
    avant = p;
  }
  assert.equal(pourcent(rep, f.indexOf('analyse')), 100);
  // Avant le choix du sport, la jauge ne doit pas dépasser ce qu'elle montrera après.
  assert.ok(pourcent(r({ consent: true }), f.indexOf('sport')) <= pourcent(rep, f.indexOf('sport') + 1));
  }
});

test('choix du programme', () => {
  assert.equal(choisir(r({ sport: 'muscu', objectif: 'force' })), 'force');
  assert.equal(choisir(r({ sport: 'muscu', objectif: 'poids' })), 'forme');
  assert.equal(choisir(r({ sport: 'trail', niveau: 'regulier' })), 'trail');
  assert.equal(choisir(r({ sport: 'route', niveau: 'debut', genes: ['Genou'] })), 'reprise');
  assert.equal(choisir(r({ sport: 'route', niveau: 'debut', genes: ['Aucune'] })), 'route');
});

test('« Je ne sais pas » ne s’invente pas', () => {
  const rep = r({ sport: 'muscu', niveau: 'regulier', jours: [0, 2, 4], mesures: { pompes: null, tractions: null, squat: null } });
  assert.equal(reponse(rep, 'rec:pompes'), 'Je ne sais pas');
  assert.ok(!reperes(rep).items.some((i) => i.nom === 'Force'));
  assert.deepEqual(zonesAllumees(rep, flux(rep).indexOf('consentement')), []);
});

test('règle, bulle et gênes', () => {
  assert.equal(valeurAuCran(RECORDS.squat, 9), 42.5);
  assert.equal(valeurAuCran(RECORDS.squat, 999), 250);
  assert.equal(reponse(r({ mesures: { cinq: 1695 } }), 'rec:cinq'), '28:15 min');
  assert.deepEqual(basculerGene(['Genou'], 'Aucune'), ['Aucune']);
  assert.deepEqual(basculerGene(['Aucune'], 'Genou'), ['Genou']);
});
