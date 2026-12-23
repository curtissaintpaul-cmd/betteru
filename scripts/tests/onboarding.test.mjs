// Tests des règles du parcours d'accueil (src/regles/onboarding.ts). Lancer : npm run tests
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { basculerGene, changerDeSport, choisir, flux, peutEnregistrer, pourcent, pourLeCasier, pourLeTelephone, reperes, reponse, reponsesVides, valeurAuCran, RECORDS, zonesAllumees } from '../../src/regles/onboarding.ts';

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

test('garde-fou : l\'essai depuis Profil et le compte du duo n\'enregistrent jamais rien', () => {
  assert.equal(peutEnregistrer({ essai: true, duo: true }), false); // essai depuis le Profil de Curtis ou Malaurie
  assert.equal(peutEnregistrer({ essai: false, duo: true }), false); // ouvert sans le mot « essai », mais sur leur compte
  assert.equal(peutEnregistrer({ essai: true, duo: false }), false);
  assert.equal(peutEnregistrer({ essai: false, duo: false }), true); // le vrai parcours d'un proche
  assert.equal(peutEnregistrer({ essai: false, duo: true, refaire: true }), true); // Malaurie refait son parcours exprès
  assert.equal(peutEnregistrer({ essai: true, duo: true, refaire: true }), false);
});

test('casier et téléphone : la santé ne part jamais au casier', () => {
  const rep = r({ prenom: 'Léa', sexe: 'f', sport: 'route', objectif: '10k', consent: true, genes: ['Genou'], pacte: 'Moi, Léa…',
    mesures: { cinq: 1500, longue: null, age: 34, taille: 168, poids: 60 } });
  const casier = pourLeCasier(rep);
  assert.deepEqual(casier.p_records, { cinq: 1500, longue: null });
  assert.equal(casier.p_prudent, true);
  assert.ok(!JSON.stringify(casier).match(/Genou|168|"age"|poids|taille|pacte/));
  const tel = pourLeTelephone(rep, '2026-12-12T10:00:00.000Z');
  assert.deepEqual(tel.sante, { genes: ['Genou'], age: 34, taille: 168, poids: 60 });
  assert.equal(tel.pacte.texte, 'Moi, Léa…');
  // Sans gêne (ou santé passée) : pas prudent, et rien de santé gardé si elle n'a pas été donnée.
  assert.equal(pourLeCasier(r({ genes: ['Aucune'] })).p_prudent, false);
  assert.equal(pourLeTelephone(r({ consent: false }), 'x').sante, null);
});

test('changer de sport efface objectif, questions des coureurs et records, garde la santé', () => {
  const route = r({ sport: 'route', objectif: '10k', jourLong: 5, piste: true, mesures: { cinq: 1500, longue: 12, age: 30 } });
  const muscu = changerDeSport(route, 'muscu');
  assert.equal(muscu.sport, 'muscu');
  assert.equal(muscu.objectif, undefined);
  assert.equal(muscu.jourLong, undefined);
  assert.equal(muscu.piste, undefined);
  assert.deepEqual(muscu.mesures, { age: 30 });
  assert.equal(changerDeSport(route, 'route'), route); // même sport : rien ne change
});
