// Tests du déroulé d'une séance, un exercice à la fois. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sansFin } from '../../src/regles/charges.ts';
import {
  autreExercice,
  blocSuivant,
  cleEtape,
  depart,
  dose,
  enTours,
  formatEnClair,
  lireEtape,
  marquerTour,
  noteDe,
  noterTour,
  oublierNote,
  peutFinir,
  precedente,
  rangEnClair,
  reposApres,
  repriseDe,
  suivante,
  titreDuBloc,
  toursPrevus,
} from '../../src/regles/deroule.ts';

const tours = (min, max = min) => ({ min, max, unite: 'tour' });
const series = (n) => ({ min: n, max: n, unite: 'série' });
const bloc = (ids, prevu, libre = false) => ({ sansFin: libre, exercices: ids.map((id) => ({ id, prevu })) });
// Échauffement 1 tour, circuit libre (AMRAP), séries, finisher en 2 à 3 tours.
const SEANCE = [bloc(['e1', 'e2'], tours(1)), bloc(['a', 'b'], null, true), bloc(['s', 't'], series(2)), bloc(['f'], tours(2, 3))];
const ici = (cle) => lireEtape(cle);
const cle = (e) => e && cleEtape(e);

test('clé d’étape : aller-retour, et rien d’illisible', () => {
  assert.deepEqual(lireEtape('og-2026-12-21-b3|2'), { exercice: 'og-2026-12-21-b3', tour: 2 });
  assert.equal(lireEtape('og-1'), null);
  assert.equal(lireEtape(null), null);
});

test('l’ordre : les tours tournent, les séries finissent un exercice', () => {
  const chemin = (depuis, n) => {
    const vu = [];
    for (let e = ici(depuis); e && vu.length < n; e = suivante(SEANCE, e, [])) vu.push(cleEtape(e));
    return vu;
  };
  assert.deepEqual(chemin('e1|1', 6), ['e1|1', 'e2|1', 'a|1', 'b|1', 'a|2', 'b|2']); // l'AMRAP ne s'arrête pas tout seul
  assert.deepEqual(chemin('s|1', 10), ['s|1', 's|2', 't|1', 't|2', 'f|1', 'f|2', 'f|3']); // et la séance a une fin
});

test('on saute ce qui est déjà fait', () => {
  assert.equal(cle(suivante(SEANCE, ici('s|1'), ['s|2', 't|1'])), 't|2');
  assert.equal(cle(blocSuivant(SEANCE, ici('b|3'), ['s|1'])), 's|2');
  assert.equal(blocSuivant(SEANCE, ici('f|2'), []), null);
});

test('« Passer » va au prochain autre exercice', () => {
  assert.equal(cle(autreExercice(SEANCE, ici('s|1'), [])), 't|1');
  assert.equal(cle(autreExercice(SEANCE, ici('b|1'), [])), 'a|2');
  assert.equal(autreExercice(SEANCE, ici('f|1'), []), null); // seul dans son bloc, le dernier
  assert.equal(cle(autreExercice([bloc(['x'], null, true), bloc(['y'], tours(1))], ici('x|1'), [])), 'y|1'); // ne tourne pas en rond
});

test('revenir en arrière, y compris dans un bloc sans fin', () => {
  assert.equal(precedente(SEANCE, ici('e1|1'), []), null);
  assert.equal(cle(precedente(SEANCE, ici('a|2'), [])), 'b|1');
  assert.equal(cle(precedente(SEANCE, ici('s|2'), [])), 's|1');
  assert.equal(cle(precedente(SEANCE, ici('s|1'), ['a|1', 'b|1', 'a|2', 'b|2'])), 'b|2');
  assert.equal(cle(precedente(SEANCE, ici('s|1'), [])), 'b|1');
});

test('commencer, et reprendre une séance rouverte', () => {
  assert.equal(cle(depart(SEANCE, [], [])), 'e1|1');
  assert.equal(cle(depart(SEANCE, ['e1'], ['e1|1'])), 'e2|1');
  assert.equal(cle(depart(SEANCE, ['e1', 'e2', 'a', 'b', 's'], ['s|1', 's|2', 't|1'])), 't|2');
  assert.equal(cle(depart([bloc(['a', 'b'], tours(3))], [], ['a|1', 'b|1', 'a|2'])), 'b|2');
  assert.equal(depart(SEANCE, ['e1', 'e2', 'a', 'b', 's', 't', 'f'], []), null);
  assert.deepEqual(repriseDe(SEANCE, 't', ['t|1', 't|2']), { exercice: 't', tour: 2 });
  assert.equal(repriseDe(SEANCE, 'inconnu', []), null);
});

test('« J’ai fini ce bloc » : nombre de tours libre, ou minimum dépassé', () => {
  assert.equal(peutFinir(SEANCE[1], 1), true);
  assert.equal(peutFinir(SEANCE[0], 1), false);
  assert.equal(peutFinir(SEANCE[3], 2), false);
  assert.equal(peutFinir(SEANCE[3], 3), true);
  assert.equal(peutFinir(SEANCE[2], 2), false);
});

test('sans nombre de tours écrit : AMRAP et programmes de base, pas l’échauffement', () => {
  assert.equal(sansFin({ titre: 'Épaules', finisher: false, format: 'AMRAP 20 min' }), true);
  assert.equal(sansFin({ titre: 'Bas du corps', finisher: false, format: null }), true);
  assert.equal(sansFin({ titre: 'Échauffement', finisher: false, format: null }), false);
  assert.equal(sansFin({ titre: 'Vélo', finisher: false, format: 'avant les tours' }), false);
  // Sans format mais avec des séries écrites (« 3 × 10 ») : les séries décident.
  const b = bloc(['x', 'y'], series(3), true);
  assert.equal(enTours(b), false);
  assert.deepEqual(toursPrevus(b, 'x'), { min: 3, max: 3 });
});

const VIDE = { cochees: [], charges: {}, faites: [], notees: [], bureau: true };
const FICHE = { numero: 41, nom: 'Curl' };
const kg = (n) => ({ poids_kg: n, tout_fait: true });

test('noter : chaque tour garde sa note, un tour sans poids n’est pas inventé', () => {
  let s = marquerTour(VIDE, ici('a|1'), true, 3); // tour 1 fait sans poids
  s = noterTour(s, ici('a|3'), kg(14), FICHE);
  s = noterTour(s, ici('a|2'), kg(12), FICHE); // noté après coup
  assert.deepEqual(s.charges.a, { exercice_id: 'a', ...FICHE, series: [kg(12), kg(14)] });
  assert.equal(noteDe(s, ici('a|1')), undefined);
  assert.equal(noteDe(s, ici('a|3')).poids_kg, 14);
  s = noterTour(s, ici('a|3'), kg(16), FICHE); // corrigé, pas ajouté
  assert.deepEqual(s.charges.a.series, [kg(12), kg(16)]);
  s = oublierNote(s, ici('a|2'));
  assert.equal(noteDe(s, ici('a|3')).poids_kg, 16);
  s = oublierNote(s, ici('a|3'));
  assert.deepEqual([s.charges, s.notees, s.bureau], [{}, [], true]);
  assert.equal(oublierNote(s, ici('a|3')), s);
});

test('fait : l’exercice se coche au minimum prévu, et se décoche', () => {
  let s = marquerTour(VIDE, ici('f|1'), true, 2);
  assert.deepEqual(s.cochees, []);
  s = marquerTour(marquerTour(s, ici('f|1'), true, 2), ici('f|2'), true, 2);
  assert.deepEqual([s.cochees, s.faites], [['f'], ['f|1', 'f|2']]);
  assert.deepEqual(marquerTour(s, ici('f|2'), false, 2).cochees, []);
});

test('la dose en grand', () => {
  const vu = (v) => { const d = dose(v); return d && `${d.chiffre} · ${d.unite}`; };
  assert.equal(vu('12'), '12 · répétitions');
  assert.equal(vu('1'), '1 · répétition');
  assert.equal(vu('8 par côté'), '8 · par côté');
  assert.equal(vu('3 × 10 à 12 par jambe'), '10 à 12 · par jambe');
  assert.equal(vu('45 s'), '45 · secondes');
  assert.equal(vu('20 à 30 s par côté'), '20 à 30 · secondes par côté');
  assert.equal(vu('8 par côté, 3 s tenu'), '8 · par côté, 3 s tenu');
  assert.equal(vu('10 (5 par côté)'), '10 · répétitions (5 par côté)');
  assert.equal(vu('10, sur les genoux possible'), '10 · répétitions, sur les genoux possible');
  assert.equal(vu('6 à 8 pas'), '6 à 8 · pas');
  assert.equal(vu('1 min'), '1 · minute');
  assert.equal(vu('1 min 30'), '1 min 30 · ');
  assert.equal(vu('10 min, allure modérée'), '10 · minutes, allure modérée');
  assert.equal(vu('3 × 800 m, 2 min de marche entre'), '800 · mètres, 2 min de marche entre');
  assert.equal(vu('3 × 1,5 km, 2 min de marche entre'), '1,5 · kilomètres, 2 min de marche entre');
  assert.equal(vu('30 s × 6'), '30 · secondes, 6 fois');
  assert.equal(vu('même durée'), null);
  assert.equal(vu(null), null);
});

test('le format du bloc, sans jargon', () => {
  assert.equal(formatEnClair('AMRAP 20 min'), 'Le plus de tours possible en 20 min (AMRAP)');
  assert.equal(formatEnClair('EMOM 12 min'), 'On repart au début de chaque minute, pendant 12 min (EMOM)');
  assert.equal(formatEnClair('3 séries par exercice'), '3 séries par exercice');
  assert.equal(formatEnClair('en continu'), 'En continu');
  assert.equal(formatEnClair('séries'), null);
  assert.equal(formatEnClair(null), null);
});

test('ce qui s’écrit autour : bloc, tour, repos', () => {
  assert.equal(titreDuBloc({ titre: 'Fin', finisher: true, theme: 'isometrie' }), 'Finisher · isométrie');
  assert.equal(titreDuBloc({ titre: 'Dos', finisher: false, theme: null }), 'Dos');
  assert.equal(rangEnClair(SEANCE[0], ici('e1|1')), '');
  assert.equal(rangEnClair(SEANCE[1], ici('a|4')), 'tour 4');
  assert.equal(rangEnClair(SEANCE[2], ici('s|1')), 'série 1 sur 2');
  assert.equal(rangEnClair(SEANCE[3], ici('f|3')), 'tour 3 sur 2 à 3');
  assert.equal(reposApres(ici('s|1'), ici('s|2'), '60 s', '30 s'), 'Puis 60 s de repos');
  assert.equal(reposApres(ici('s|2'), ici('t|1'), '60 s', '30 s'), 'Puis 30 s de repos');
  assert.equal(reposApres(ici('s|2'), ici('t|1'), '60 s', null), null);
  assert.equal(reposApres(ici('s|1'), ici('s|2'), 'le temps de souffler', null), 'Repos : le temps de souffler');
  assert.equal(reposApres(ici('f|3'), null, '60 s', '30 s'), null);
});
