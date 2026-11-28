// Tests du contrôle de sécurité du programme (P3). Exercices et programme FICTIFS.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ajouterJours,
  controlerProgramme,
  estJambesLourdes,
  exercicesVisibles,
  lundiDe,
  programmeEpuise,
  prochainOpenGym,
  semainesDuProgramme,
} from '../../src/regles/programme.ts';

const BIBLIO = [
  { numero: 1, famille: 'jambes', vigilance: 'faible' },
  { numero: 2, famille: 'jambes', vigilance: 'moderee' },
  { numero: 3, famille: 'sauts', vigilance: 'faible' },
  { numero: 4, famille: 'gainage', vigilance: 'forte' },
  { numero: 5, famille: 'mobilite', vigilance: 'faible' },
  { numero: 6, famille: 'dos', vigilance: 'inconnue' },
  { numero: 7, famille: 'bras', vigilance: 'faible' },
];

const ex = (id, numero, source = 'T01') => ({ id, numero, nom: `exo ${id}`, volume: '3 × 10', repos: null, note: null, source });
const bloc = (exercices, extra = {}) => ({ titre: 'Bloc', format: '3 tours', finisher: false, theme: null, exercices, ...extra });
const og = (id, jour, blocs, extra = {}) => ({ id, jour, nature: 'open-gym', titre: id, objectif: 'objectif', duree_min: 45, difficulte: 'moyenne', cle: false, blocs, ...extra });
const cours = (jour) => ({ id: `cours-${jour}`, jour, nature: 'cours', titre: 'WOD', objectif: null, duree_min: 60, cle: false, blocs: [] });
const course = (jour, cle) => ({ id: `course-${jour}`, jour, nature: 'course', titre: cle ? 'Sortie longue' : 'Footing', objectif: null, duree_min: null, cle, blocs: [] });

// Un programme correct : lun + jeu open gym, mer + ven cours, sam et dim de repos.
function programme(modifier = (s) => s) {
  const du = '2026-11-30';
  const seances = [];
  for (let k = 0; k < 4; k++) {
    const lundi = ajouterJours(du, 7 * k);
    seances.push(
      og(`og-${k}-a`, lundi, [bloc([ex(`${k}a1`, 7), ex(`${k}a2`, 5)])]),
      cours(ajouterJours(lundi, 2)),
      og(`og-${k}-b`, ajouterJours(lundi, 3), [bloc([ex(`${k}b1`, 1), ex(`${k}b2`, 2)])]),
      cours(ajouterJours(lundi, 4)),
    );
  }
  return { id: 'p1', du, au: ajouterJours(du, 27), prepare_le: '2026-11-29T10:00:00Z', resume: 'Premier programme.', seances: modifier(seances) };
}

const CURTIS = { prudent: false, finisher: true, bibliotheque: BIBLIO };
const MALAURIE = { prudent: true, finisher: false, bibliotheque: BIBLIO };

test('un programme correct passe, pour les deux profils', () => {
  assert.deepEqual(controlerProgramme(programme(), CURTIS).refus, []);
  assert.deepEqual(controlerProgramme(programme(), MALAURIE).refus, []);
});

test('cadre : commence un lundi, couvre 4 semaines', () => {
  const p = { ...programme(), du: '2026-12-01' };
  assert.ok(controlerProgramme(p, CURTIS).refus.some((r) => r.includes('lundi')));
  const q = { ...programme(), au: '2026-12-20' };
  assert.ok(controlerProgramme(q, CURTIS).refus.some((r) => r.includes('4 semaines')));
});

test('profil prudent : jamais forte, inconnue ni hors bibliothèque', () => {
  const forte = programme((s) => (s[0].blocs[0].exercices.push(ex('x', 4)), s));
  const r = controlerProgramme(forte, MALAURIE).refus;
  assert.ok(r.some((m) => m.includes('vigilance forte')));
  assert.deepEqual(controlerProgramme(forte, CURTIS).refus, []); // Curtis : aucun mouvement à éviter

  const inconnue = programme((s) => (s[0].blocs[0].exercices.push(ex('y', 6)), s));
  assert.ok(controlerProgramme(inconnue, MALAURIE).refus.some((m) => m.includes('vigilance inconnue')));

  const hors = programme((s) => (s[0].blocs[0].exercices.push({ ...ex('z', null, 'ajout du coach') }), s));
  assert.ok(controlerProgramme(hors, MALAURIE).refus.some((m) => m.includes('hors bibliothèque')));
  assert.deepEqual(controlerProgramme(hors, CURTIS).refus, []);
});

test('hors bibliothèque non signalé « ajout du coach » : refusé', () => {
  const p = programme((s) => (s[0].blocs[0].exercices.push(ex('z', null, 'T02')), s));
  assert.ok(controlerProgramme(p, CURTIS).refus.some((m) => m.includes('ajout du coach')));
});

test('fiche inexistante : refusée', () => {
  const p = programme((s) => (s[0].blocs[0].exercices.push(ex('z', 999)), s));
  assert.ok(controlerProgramme(p, CURTIS).refus.some((m) => m.includes('n° 999')));
});

test('par semaine : 2 open gym et un jour de repos complet', () => {
  const un = programme((s) => s.filter((x) => x.id !== 'og-1-b'));
  assert.ok(controlerProgramme(un, CURTIS).refus.some((m) => m.includes('1 open gym')));

  const sansRepos = programme((s) => [
    ...s,
    course('2026-12-01', false),
    course('2026-12-05', false),
    course('2026-12-06', false),
  ]);
  assert.ok(controlerProgramme(sansRepos, CURTIS).refus.some((m) => m.includes('repos complet')));
});

test('pas de jambes lourdes la veille d\'une course clé', () => {
  const lourd = [bloc([ex('l1', 1), ex('l2', 2), ex('l3', 3)])];
  const p = programme((s) => {
    s[0].blocs = lourd; // lundi 30/11
    return [...s, course('2026-12-01', true)];
  });
  assert.equal(estJambesLourdes(p.seances[0], BIBLIO), true);
  assert.ok(controlerProgramme(p, CURTIS).refus.some((m) => m.includes('jambes lourdes')));

  const facile = programme((s) => {
    s[0].blocs = lourd;
    return [...s, course('2026-12-01', false)];
  });
  assert.deepEqual(controlerProgramme(facile, CURTIS).refus, []);
});

test('jour double (P4) : open gym court ou mobilité le jour d\'une course', () => {
  const long = programme((s) => [...s, course('2026-11-30', false)]);
  assert.ok(controlerProgramme(long, CURTIS).refus.some((m) => m.includes('jour double')));
  const court = programme((s) => {
    s[0].duree_min = 30;
    return [...s, course('2026-11-30', false)];
  });
  assert.deepEqual(controlerProgramme(court, CURTIS).refus, []);
});

test('open gym jamais le jour d\'un cours, jamais deux le même jour', () => {
  const p = programme((s) => (s[0].jour = '2026-12-02', s));
  assert.ok(controlerProgramme(p, CURTIS).refus.some((m) => m.includes('cours coaché')));
});

test('finisher : Curtis seulement, 10 min, un thème, en dernier', () => {
  const fin = (theme = 'dos', format = '10 min') => bloc([ex('f1', 7)], { titre: 'Finisher', finisher: true, theme, format });
  const ok = programme((s) => (s[0].blocs.push(fin()), s));
  assert.deepEqual(controlerProgramme(ok, CURTIS).refus, []);
  assert.ok(controlerProgramme(ok, MALAURIE).refus.some((m) => m.includes('pas de finisher')));

  const douze = programme((s) => (s[0].blocs.push(fin('dos', '12 min')), s));
  assert.ok(controlerProgramme(douze, CURTIS).refus.some((m) => m.includes('12 min')));

  const sansTheme = programme((s) => (s[0].blocs.push(fin(null)), s));
  assert.ok(controlerProgramme(sansTheme, CURTIS).refus.some((m) => m.includes('thème')));

  const auMilieu = programme((s) => (s[0].blocs.unshift(fin()), s));
  assert.ok(controlerProgramme(auMilieu, CURTIS).refus.some((m) => m.includes('en dernier')));
});

test('lecture : semaines, prochaine séance, programme épuisé', () => {
  const p = programme();
  const semaines = semainesDuProgramme(p);
  assert.equal(semaines.length, 4);
  assert.equal(semaines[0].jours[0].jour, '2026-11-30');
  assert.equal(semaines[3].jours[6].jour, '2026-12-27');
  assert.equal(prochainOpenGym(p, '2026-12-01')?.id, 'og-0-b');
  assert.equal(programmeEpuise(p, '2026-12-27'), false);
  assert.equal(programmeEpuise(p, '2026-12-28'), true);
  assert.equal(lundiDe('2026-12-06'), '2026-11-30');
});

test('seconde barrière : un exercice non permis n\'est pas montré', () => {
  const b = bloc([ex('a', 1), ex('b', 4), { ...ex('c', null, 'ajout du coach') }]);
  const permises = new Set([1]);
  const prudent = exercicesVisibles(b, true, (n) => permises.has(n));
  assert.deepEqual(prudent.visibles.map((e) => e.id), ['a']);
  assert.equal(prudent.retires, 2);
  const libre = exercicesVisibles(b, false, () => true);
  assert.equal(libre.visibles.length, 3);
});

test('dates en clair', async () => {
  const { jourEnClair } = await import('../../src/regles/programme.ts');
  assert.equal(jourEnClair('2026-12-03', '2026-12-03'), 'Aujourd’hui');
  assert.equal(jourEnClair('2026-12-04', '2026-12-03'), 'Demain');
  assert.equal(jourEnClair('2026-12-07', '2026-12-03'), 'lundi 7 décembre');
  assert.equal(jourEnClair('2027-01-01', '2026-12-03'), 'vendredi 1er janvier');
});

test('dates en clair sans « aujourd’hui » : jamais de plantage', async () => {
  const { jourEnClair } = await import('../../src/regles/programme.ts');
  assert.equal(jourEnClair('2026-12-03', null), 'jeudi 3 décembre');
  assert.equal(jourEnClair('2026-12-03', ''), 'jeudi 3 décembre');
  assert.equal(jourEnClair('pas une date', '2026-12-03'), 'pas une date');
});

test('difficulté : écrite pour chaque open gym, et seulement pour eux', () => {
  const sans = programme((s) => s.map((x, i) => (i === 0 ? { ...x, difficulte: null } : x)));
  assert.ok(controlerProgramme(sans, CURTIS).refus.some((m) => m.includes('difficulté manquante')));
  const inventee = programme((s) => s.map((x, i) => (i === 0 ? { ...x, difficulte: 'extrême' } : x)));
  assert.ok(controlerProgramme(inventee, CURTIS).refus.some((m) => m.includes('difficulté manquante')));
  const surUnCours = programme((s) => s.map((x) => (x.nature === 'cours' ? { ...x, difficulte: 'facile' } : x)));
  assert.ok(controlerProgramme(surUnCours, CURTIS).refus.some((m) => m.includes('réservée aux open gym')));
});
