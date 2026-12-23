// Tests du plan de course : détail des sorties et objectifs. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  allureAuKm,
  barresDeSortie,
  compteARebours,
  controlerSorties,
  courseDuJour,
  datesEnClair,
  distanceEnClair,
  jourCouru,
  joursAvant,
  lireTemps,
  motDeSortie,
  objectifDuCasier,
  objectifsAVenir,
  objectifValide,
  resumeSortie,
  rythmeEnClair,
  semainePreparation,
  sortieValide,
  tempsEnClair,
  tempsVise,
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

test('compte à rebours', () => {
  const o = objectif();
  assert.equal(joursAvant(o, '2026-12-01'), 71);
  assert.equal(compteARebours(o, '2026-12-01'), 'Dans 71 jours');
  assert.equal(compteARebours(o, '2027-02-09'), 'Demain');
  assert.equal(compteARebours(o, '2027-02-10'), 'Aujourd’hui');
  assert.equal(compteARebours(objectif({ du: '2027-06-11', au: '2027-06-13' }), '2027-06-12'), 'Ces jours-ci');
});

test('semaine de préparation : où on en est', () => {
  const o = objectif(); // du 1er décembre au 10 février : 71 jours, 11 semaines
  assert.deepEqual(semainePreparation(o, '2026-12-01'), { semaine: 1, total: 11, part: 0 });
  assert.deepEqual(semainePreparation(o, '2026-12-22'), { semaine: 4, total: 11, part: 0 });
  assert.equal(semainePreparation(o, '2026-11-01').semaine, 1);
  assert.deepEqual(semainePreparation(o, '2027-03-15'), { semaine: 11, total: 11, part: 1 });
  assert.equal(semainePreparation(objectif({ depuis: null }), '2027-01-01'), null);
});

test('temps visé : lu dans le but, avec son allure, jamais un faux chiffre', () => {
  const lire = (but, distance_km = 21.1) => tempsVise({ but, distance_km });
  assert.deepEqual(lire('1h50 à 1h55, avec mon père'), { temps: '1h55', allure: '5:27' });
  assert.deepEqual(lire('Finir en 1 h 55'), { temps: '1h55', allure: '5:27' });
  assert.deepEqual(lire('sous 45 min', 10), { temps: '45 min', allure: '4:30' });
  assert.equal(lire('Finir'), null);
  assert.equal(lire(null), null);
  assert.equal(lire('1h55', null), null);
  assert.equal(lire('départ à 9h15'), null); // 9h15 sur un semi : ce n'est pas un temps visé
});

test('le grand mot et les barres d’une sortie', () => {
  assert.equal(motDeSortie({ sortie: sortie(), titre: 'x', duree_min: null }), '9  KM');
  assert.equal(motDeSortie({ sortie: null, titre: '5 km chronométré', duree_min: null }), '5  KM');
  assert.equal(motDeSortie({ sortie: null, titre: 'Footing', duree_min: 40 }), '40  MIN');
  assert.equal(motDeSortie({ sortie: null, titre: 'Footing', duree_min: null }), 'GO');
  assert.deepEqual(barresDeSortie(sortie().blocs), [{ minutes: 20, fort: false }, { minutes: 24, fort: true }]);
  const bloc = (titre, duree = null, zone = 'Facile') => ({ titre, duree, repos: null, rythme: { zone, allure: null, pulsations: null } });
  assert.deepEqual(barresDeSortie([bloc('Sortie longue', '60 min')]), [{ minutes: 60, fort: true }]); // une seule allure : rien à comparer
  assert.deepEqual(barresDeSortie([bloc('Échauffement', '10 min'), bloc('5 km', null, 'À fond'), bloc('Lignes droites')]).map((b) => b.minutes), [10, 30, 20]);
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

test('noter une course : temps tapé, allure, jour où elle compte', () => {
  assert.equal(lireTemps('', ''), undefined);
  assert.equal(lireTemps('', '46'), 46);
  assert.equal(lireTemps('1', '05'), 65);
  assert.equal(lireTemps('1', ''), 60);
  assert.equal(lireTemps('0', '0'), null);
  assert.equal(lireTemps('11', ''), null); // la base s'arrête à 10 h
  assert.equal(lireTemps('', '4,5'), null);
  assert.equal(allureAuKm(8.2, 46), '5:37');
  assert.equal(allureAuKm(100, 10), null);
  assert.equal(tempsEnClair(46), '46 min');
  assert.equal(tempsEnClair(65), '1h05');
  assert.equal(jourCouru('2026-12-20', '2026-12-23'), '2026-12-20'); // notée après coup : le jour du plan
  assert.equal(jourCouru('2026-12-24', '2026-12-23'), '2026-12-23'); // courue en avance : aujourd'hui
});
