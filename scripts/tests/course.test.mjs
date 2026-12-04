// Tests du plan de course : détail des sorties et objectifs. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  avancement,
  compteARebours,
  controlerSorties,
  courseDuJour,
  datesEnClair,
  distanceEnClair,
  joursAvant,
  objectifDuCasier,
  objectifsAVenir,
  objectifValide,
  resumeSortie,
  rythmeEnClair,
  sortieValide,
} from '../../src/regles/course.ts';

const rythme = (zone, allure = '6:00-6:20', pulsations = '150-160') => ({ zone, allure, pulsations });
const sortie = (extra = {}) => ({
  distance_km: 9,
  rythme: rythme('Allure de course'),
  blocs: [
    { titre: 'Échauffement', duree: '20 min', repos: null, rythme: rythme('Facile') },
    { titre: '4 × 1000 m', duree: null, repos: '2 min de trot entre', rythme: rythme('Allure de course') },
  ],
  mot: 'Garde de la marge.',
  ...extra,
});
const objectif = (extra = {}) => ({
  id: 'semi-test',
  nom: 'Semi test',
  lieu: 'Ville',
  du: '2027-02-10',
  au: '2027-02-10',
  distance_km: 21.1,
  but: 'Finir',
  depuis: '2026-12-01',
  ...extra,
});

test('une sortie bien formée est reconnue, une mal formée refusée', () => {
  assert.equal(sortieValide(sortie()), true);
  assert.equal(sortieValide(sortie({ blocs: [], rythme: null, distance_km: null, mot: null })), true);
  assert.equal(sortieValide(sortie({ distance_km: -3 })), false);
  assert.equal(sortieValide(sortie({ blocs: [{ titre: '', duree: null, repos: null, rythme: null }] })), false);
  assert.equal(sortieValide(sortie({ rythme: { zone: '', allure: null, pulsations: null } })), false);
  assert.equal(sortieValide(sortie({ blocs: 'texte' })), false);
  assert.equal(sortieValide(null), false);
});

test('la préparation refuse un détail de sortie hors course ou mal formé', () => {
  const course = { id: 'course-1', nature: 'course' };
  assert.deepEqual(controlerSorties([{ ...course, sortie: sortie() }, { ...course, sortie: null }, { id: 'og', nature: 'open-gym' }]), []);
  assert.match(controlerSorties([{ ...course, nature: 'cours', sortie: sortie() }]).join(), /seule une course a un détail de sortie/);
  assert.match(controlerSorties([{ ...course, sortie: { distance_km: 'neuf' } }]).join(), /détail de sortie mal formé/);
});

test('objectifs : validés, ramenés du casier, triés, passés écartés', () => {
  assert.equal(objectifValide(objectif()), true);
  assert.equal(objectifValide(objectif({ au: '2027-02-09' })), false); // fin avant début
  assert.equal(objectifValide(objectif({ du: '10/02/2027' })), false);
  // numeric renvoyé en texte par la base
  assert.deepEqual(objectifDuCasier({ ...objectif(), distance_km: '21.1' }), objectif());
  assert.equal(objectifDuCasier({ ...objectif(), distance_km: null })?.distance_km, null);
  assert.equal(objectifDuCasier({ ...objectif(), nom: '' }), null);

  const liste = [objectif({ id: 'b', nom: 'B', du: '2027-06-11', au: '2027-06-13' }), objectif({ id: 'passe', du: '2026-11-15', au: '2026-11-15' }), objectif({ id: 'a', nom: 'A' })];
  assert.deepEqual(objectifsAVenir(liste, '2026-12-01').map((o) => o.id), ['a', 'b']);
  // une fenêtre en cours reste affichée jusqu'à son dernier jour
  assert.deepEqual(objectifsAVenir(liste, '2027-06-12').map((o) => o.id), ['b']);
});

test('compte à rebours et anneau de préparation', () => {
  const o = objectif();
  assert.equal(joursAvant(o, '2026-12-01'), 71);
  assert.equal(compteARebours(o, '2026-12-01'), 'Dans 71 jours');
  assert.equal(compteARebours(o, '2027-02-09'), 'Demain');
  assert.equal(compteARebours(o, '2027-02-10'), 'Aujourd’hui');
  assert.equal(compteARebours(objectif({ du: '2027-06-11', au: '2027-06-13' }), '2027-06-12'), 'Ces jours-ci');

  assert.equal(avancement(o, '2026-12-01'), 0);
  assert.equal(avancement(o, '2027-02-10'), 1);
  assert.equal(avancement(o, '2027-03-01'), 1);
  assert.equal(avancement(o, '2026-11-01'), 0);
  assert.ok(Math.abs(avancement(objectif({ depuis: '2027-02-01' }), '2027-02-04') - 3 / 9) < 1e-9);
  assert.equal(avancement(objectif({ depuis: null }), '2027-01-01'), null);
});

test('dates et distances en clair', () => {
  assert.equal(datesEnClair(objectif()), '10 février 2027');
  assert.equal(datesEnClair(objectif({ du: '2027-06-11', au: '2027-06-13' })), '11-13 juin 2027');
  assert.equal(datesEnClair(objectif({ du: '2027-06-30', au: '2027-07-01' })), '30 juin-1er juillet 2027');
  assert.equal(datesEnClair(objectif({ du: '2027-12-31', au: '2028-01-02' })), '31 décembre 2027-2 janvier 2028');
  assert.equal(distanceEnClair(21.1), '21,1 km');
  assert.equal(distanceEnClair(10), '10 km');
  assert.equal(rythmeEnClair(rythme('Facile')), 'Facile · 6:00\u2060-\u20606:20\u00A0/km · 150\u2060-\u2060160\u00A0pulsations/min');
  assert.equal(rythmeEnClair(rythme('Récupération', '7:25-7:50', '≤ 148')), 'Récupération · 7:25\u2060-\u20607:50\u00A0/km · ≤\u00A0148\u00A0pulsations/min');
  assert.equal(rythmeEnClair({ zone: 'Course', allure: null, pulsations: null }), 'Course');
});

test('résumé d’une sortie dans la semaine, et sortie du jour', () => {
  assert.equal(resumeSortie({ sortie: sortie() }), '9 km · Allure de course');
  assert.equal(resumeSortie({ sortie: sortie({ distance_km: null }) }), 'Allure de course');
  assert.equal(resumeSortie({ sortie: sortie({ distance_km: null, rythme: null }) }), 'Course');
  assert.equal(resumeSortie({}), 'Course');
  const seances = [
    { id: 'og', jour: '2026-12-01', nature: 'open-gym' },
    { id: 'c', jour: '2026-12-01', nature: 'course' },
    { id: 'c2', jour: '2026-12-03', nature: 'course' },
  ];
  assert.equal(courseDuJour(seances, '2026-12-01')?.id, 'c');
  assert.equal(courseDuJour(seances, '2026-12-02'), undefined);
});
