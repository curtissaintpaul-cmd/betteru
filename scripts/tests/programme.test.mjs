// Tests du contrôle de sécurité du programme (P3). Exercices et programme FICTIFS.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ajouterJours,
  avecVariante,
  controlerProgramme,
  enchainer,
  estJambesLourdes,
  exercicesVisibles,
  joursAVenir,
  lundiDe,
  programmeEpuise,
  prochainOpenGym,
  recuperationDe,
  semainesDuProgramme,
  variantePermise,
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
const recup = (lundi) => ({
  id: `recup-${lundi}`, jour: lundi, nature: 'recuperation', titre: 'Récupération', objectif: 'Bouger en douceur.',
  duree_min: 20, difficulte: 'facile', cle: false, blocs: [bloc([ex(`r-${lundi}`, 5)], { titre: 'Mobilité', format: '1 tour' })],
});
// Le coach chiffre chaque bloc : ici, la durée de la séance répartie entre ses blocs (sauf si un
// test écrit lui-même les minutes).
function chiffrer(s) {
  if (!['open-gym', 'recuperation'].includes(s.nature) || s.blocs.some((b) => b.duree_min !== undefined)) return s;
  const part = Math.floor((s.duree_min ?? 0) / s.blocs.length);
  s.blocs.forEach((b, i) => (b.duree_min = i === 0 ? (s.duree_min ?? 0) - part * (s.blocs.length - 1) : part));
  return s;
}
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
      recup(lundi),
    );
  }
  return { id: 'p1', du, au: ajouterJours(du, 27), prepare_le: '2026-11-29T10:00:00Z', resume: 'Premier programme.', seances: modifier(seances).map(chiffrer) };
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

test('minutes des blocs : écrites par le coach, et elles font la durée de la séance', () => {
  const sans = programme((s) => (s[0].blocs[0].duree_min = null, s));
  assert.ok(controlerProgramme(sans, CURTIS).refus.some((m) => m.includes('minutes du bloc manquantes')));
  const fausses = programme((s) => (s[0].blocs[0].duree_min = 30, s)); // séance de 45 min
  assert.ok(controlerProgramme(fausses, CURTIS).refus.some((m) => m.includes('font 30 min')));
});

test('récupération : une par semaine, au lundi, mobilité douce seulement', () => {
  const sans = programme((s) => s.filter((x) => x.id !== 'recup-2026-12-07'));
  assert.ok(controlerProgramme(sans, CURTIS).refus.some((m) => m.includes('0 séance(s) de récupération')));
  const mardi = programme((s) => (s.find((x) => x.nature === 'recuperation').jour = '2026-12-01', s));
  assert.ok(controlerProgramme(mardi, CURTIS).refus.some((m) => m.includes('au lundi')));
  const jambes = programme((s) => (s.find((x) => x.nature === 'recuperation').blocs[0].exercices.push(ex('rj', 1)), s));
  assert.ok(controlerProgramme(jambes, CURTIS).refus.some((m) => m.includes('que de la mobilité')));
  const longue = programme((s) => {
    const r = s.find((x) => x.nature === 'recuperation');
    r.duree_min = 45;
    r.blocs[0].duree_min = 45;
    return s;
  });
  assert.ok(controlerProgramme(longue, CURTIS).refus.some((m) => m.includes('15 à 30 min')));
  const soutenue = programme((s) => (s.find((x) => x.nature === 'recuperation').difficulte = 'soutenue', s));
  assert.ok(controlerProgramme(soutenue, CURTIS).refus.some((m) => m.includes('« facile »')));
  // Elle n'occupe aucun jour : le lundi reste un jour d'open gym, la semaine garde son repos.
  const p = programme();
  assert.equal(semainesDuProgramme(p)[0].jours[0].seances.length, 1);
  assert.equal(recuperationDe(p, '2026-12-03')?.id, 'recup-2026-11-30');
  assert.equal(recuperationDe(p, '2026-12-28'), undefined);
});

// #91 : une variante passe le même contrôle que l'exercice prévu, et n'est jamais plus risquée pour
// un profil prudent (même règle que les programmes de base).
const var_ = (numero, source = 'T01') => ({ numero, nom: `variante ${numero}`, volume: '3 × 8', source });
const avec = (variantes) => programme((s) => (Object.assign(s[0].blocs[0].exercices[0], variantes), s)); // exercice n° 7, faible

test('variantes : même contrôle de prudence que l\'exercice prévu', () => {
  const dureForte = avec({ facile: var_(5), dure: var_(4) });
  assert.ok(controlerProgramme(dureForte, MALAURIE).refus.some((m) => m.includes('variante dure') && m.includes('vigilance forte')));
  assert.deepEqual(controlerProgramme(dureForte, CURTIS).refus, []);

  const horsBiblio = avec({ dure: var_(null, 'T02') });
  assert.ok(controlerProgramme(horsBiblio, CURTIS).refus.some((m) => m.includes('variante dure') && m.includes('ajout du coach')));

  // n° 2 est « modérée », à la place du n° 7 « faible » : plus risquée.
  const plusRisquee = avec({ dure: var_(2) });
  assert.ok(controlerProgramme(plusRisquee, MALAURIE).refus.some((m) => m.includes('plus risquée')));
  assert.deepEqual(controlerProgramme(plusRisquee, CURTIS).refus, []);

  assert.deepEqual(controlerProgramme(avec({ facile: var_(5), dure: var_(3), }), MALAURIE).refus, []);
  assert.deepEqual(controlerProgramme(avec({ facile: null, dure: null }), MALAURIE).refus, []);
});

test('variantes : seconde barrière et remplacement de l\'exercice', () => {
  const vig = new Map(BIBLIO.map((e) => [e.numero, e.vigilance]));
  const vigilanceDe = (n) => vig.get(n);
  const e = { ...ex('a', 1), facile: var_(5), dure: var_(4) };
  assert.equal(variantePermise(e, 'dure', true, vigilanceDe), undefined); // forte
  assert.equal(variantePermise(e, 'facile', true, vigilanceDe)?.numero, 5);
  assert.equal(variantePermise({ ...e, dure: var_(2) }, 'dure', true, vigilanceDe), undefined); // modérée pour faible
  assert.equal(variantePermise({ ...ex('m', 2), dure: var_(1) }, 'dure', true, vigilanceDe)?.numero, 1); // faible pour modérée
  assert.equal(variantePermise({ ...e, dure: var_(null, 'ajout du coach') }, 'dure', true, vigilanceDe), undefined);
  assert.equal(variantePermise({ ...e, dure: var_(4) }, 'dure', false, vigilanceDe)?.numero, 4);
  assert.equal(variantePermise(ex('b', 1), 'facile', false, vigilanceDe), undefined);

  const dure = avecVariante(e, 'dure');
  assert.equal(dure.id, 'a');
  assert.equal(dure.numero, 4);
  assert.equal(dure.volume, '3 × 8');
  // Sans volume, la variante garde celui de l'exercice.
  assert.equal(avecVariante({ ...e, facile: { numero: 5, nom: 'x', source: 'T01' } }, 'facile').volume, '3 × 10');
  assert.equal(avecVariante(e, undefined), e);
});

test("les jours à venir : sept jours, sans la récupération hors calendrier ni les jours après la fin", () => {
  const p = { du: '2026-12-21', au: '2027-01-17', seances: [recup('2026-12-21'), og('a', '2026-12-22', []), cours('2026-12-23')] };
  const jours = joursAVenir(p, '2026-12-21');
  assert.deepEqual(jours.map((j) => j.jour.slice(8)), ['21', '22', '23', '24', '25', '26', '27']);
  assert.deepEqual(jours.map((j) => j.seances.length), [0, 1, 1, 0, 0, 0, 0]);
  assert.equal(joursAVenir(p, '2027-01-16').length, 2);
  assert.deepEqual(joursAVenir(p, '2027-01-18'), []);
});

test('un programme envoyé en avance ne coupe pas la semaine en cours', () => {
  const s = (id, jour) => ({ id, jour, blocs: [] });
  const ancien = { id: 'a', du: '2026-11-30', au: '2026-12-27', prepare_le: 'x', resume: '', seances: [s('passee', '2026-12-16'), s('mercredi', '2026-12-23'), s('dimanche', '2026-12-27'), s('doublon', '2026-12-28')] };
  const suivant = { id: 'b', du: '2026-12-28', au: '2027-01-24', prepare_le: 'y', resume: '', seances: [s('lundi', '2026-12-28'), s('fin', '2027-01-24')] };
  const p = enchainer(ancien, suivant, '2026-12-23');
  assert.deepEqual(p.seances.map((x) => x.id), ['mercredi', 'dimanche', 'lundi', 'fin']);
  assert.deepEqual([p.id, p.du, p.au], ['b', '2026-12-21', '2027-01-24']);
  assert.equal(semainesDuProgramme(p)[1].du, suivant.du);
});
