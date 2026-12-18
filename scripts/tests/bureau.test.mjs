// Tests de la version bureau d'un open gym (Curtis, 18/12). Exercices et programme FICTIFS.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ajouterJours, controlerProgramme, DUREE_BUREAU, enVersion } from '../../src/regles/programme.ts';

const fiche = (...materiel) => ({ materiel: { liste: materiel, source: 'T01' } });
const BIBLIO = [
  { numero: 1, famille: 'jambes', vigilance: 'faible', fiche: fiche('2 haltères') },
  { numero: 2, famille: 'jambes', vigilance: 'moderee', fiche: fiche('une barre') },
  { numero: 3, famille: 'sauts', vigilance: 'faible', fiche: fiche('une box') },
  { numero: 4, famille: 'gainage', vigilance: 'forte', fiche: fiche('un tapis') },
  { numero: 5, famille: 'mobilite', vigilance: 'faible', fiche: fiche('Un tapis') },
  { numero: 7, famille: 'bras', vigilance: 'faible', fiche: fiche('un banc', 'un élastique') },
];
const CURTIS = { prudent: false, finisher: true, bibliotheque: BIBLIO };
const MALAURIE = { prudent: true, finisher: false, bibliotheque: BIBLIO };

const ex = (id, numero, extra = {}) => ({ id, numero, nom: `exo ${id}`, volume: '3 × 10', repos: null, note: null, source: 'T01', ...extra });
const bloc = (exercices, duree_min, extra = {}) => ({ titre: 'Bloc', format: '3 tours', finisher: false, theme: null, duree_min, exercices, ...extra });
const og = (id, jour, blocs, duree_min, extra = {}) => ({ id, jour, nature: 'open-gym', titre: id, objectif: 'objectif', duree_min, difficulte: 'moyenne', cle: false, blocs, ...extra });
const cours = (jour) => ({ id: `cours-${jour}`, jour, nature: 'cours', titre: 'WOD', objectif: null, duree_min: 60, cle: false, blocs: [] });
const recup = (lundi) => ({ id: `recup-${lundi}`, jour: lundi, nature: 'recuperation', titre: 'Récup', objectif: 'Doux.', duree_min: 20, difficulte: 'facile', cle: false, blocs: [bloc([ex(`r-${lundi}`, 5)], 20)] });

// Bureau du premier open gym : échauffement + travail, 50 min, matériel du bureau.
const BUREAU = { duree_min: 50, blocs: [bloc([ex('b-1', 5)], 10, { titre: 'Échauffement' }), bloc([ex('b-2', 1), ex('b-3', 7)], 40)] };

function programme(bureau = BUREAU, changer = (s) => s) {
  const du = '2026-11-30';
  const seances = [];
  for (let k = 0; k < 4; k++) {
    const lundi = ajouterJours(du, 7 * k);
    seances.push(
      og(`og-${k}-a`, lundi, [bloc([ex(`${k}a1`, 7), ex(`${k}a2`, 2)], 75)], 75, k === 0 ? { bureau } : {}),
      cours(ajouterJours(lundi, 2)),
      og(`og-${k}-b`, ajouterJours(lundi, 3), [bloc([ex(`${k}b1`, 1)], 45)], 45),
      cours(ajouterJours(lundi, 4)),
      recup(lundi),
    );
  }
  return { id: 'p', du, au: ajouterJours(du, 27), prepare_le: '2026-11-29T10:00:00Z', resume: 'Test.', seances: changer(seances) };
}

const refus = (p, ctx = CURTIS) => controlerProgramme(p, ctx).refus;

test('une version bureau correcte passe ; sans version bureau, rien ne change', () => {
  assert.deepEqual(refus(programme()), []);
  assert.deepEqual(refus(programme(null)), []);
  assert.deepEqual(refus(programme(undefined)), []);
});

test('la version bureau tient en 1 h, échauffement compris', () => {
  assert.equal(DUREE_BUREAU, 60);
  const long = { duree_min: 70, blocs: [bloc([ex('b-1', 5)], 10), bloc([ex('b-2', 1)], 60)] };
  assert.ok(refus(programme(long)).some((r) => r.includes('og-0-a (bureau)') && r.includes('60 min')));
  // Ses blocs font sa durée, comme pour la salle.
  const faux = { duree_min: 50, blocs: [bloc([ex('b-1', 5)], 10), bloc([ex('b-2', 1)], 30)] };
  assert.ok(refus(programme(faux)).some((r) => r.includes('les blocs font 40 min pour une séance de 50 min')));
});

test('matériel : seulement celui de la salle du bureau, variantes comprises', () => {
  const barre = { duree_min: 50, blocs: [bloc([ex('b-1', 5)], 10), bloc([ex('b-2', 2)], 40)] };
  assert.ok(refus(programme(barre)).some((r) => r.includes('une barre') && r.includes('absent de la salle du bureau')));
  const dureBox = { duree_min: 50, blocs: [bloc([ex('b-1', 5)], 10), bloc([ex('b-2', 1, { dure: { numero: 3, nom: 'saut', source: 'T01' } })], 40)] };
  assert.ok(refus(programme(dureBox)).some((r) => r.includes('une box')));
  // La salle, elle, garde la barre : le matériel n'est contrôlé que dans la version bureau.
  assert.ok(!refus(programme()).some((r) => r.includes('une barre')));
  // Un ajout du coach : matériel à vérifier, en remarque.
  const ajout = { duree_min: 50, blocs: [bloc([ex('b-1', null, { source: 'ajout du coach', nom: 'Rameur' })], 10), bloc([ex('b-2', 1)], 40)] };
  const c = controlerProgramme(programme(ajout), CURTIS);
  assert.deepEqual(c.refus, []);
  assert.ok(c.remarques.some((r) => r.includes('Rameur') && r.includes('matériel à vérifier')));
});

test('identifiants : la version bureau a les siens', () => {
  const memeId = { duree_min: 50, blocs: [bloc([ex('0a1', 5)], 10), bloc([ex('b-2', 1)], 40)] };
  assert.ok(refus(programme(memeId)).some((r) => r.includes('identifiant 0a1')));
});

test('prudence, finisher et règles du jour s\'appliquent aussi à la version bureau', () => {
  const forte = { duree_min: 50, blocs: [bloc([ex('b-1', 5)], 10), bloc([ex('b-2', 4)], 40)] };
  assert.ok(refus(programme(forte), MALAURIE).some((r) => r.includes('og-0-a (bureau)') && r.includes('vigilance forte')));
  const finisher = { duree_min: 50, blocs: [bloc([ex('b-1', 5)], 40), bloc([ex('b-f', 7)], 10, { finisher: true, theme: 'dos', format: '10 min' })] };
  assert.deepEqual(refus(programme(finisher)), []);
  assert.ok(refus(programme(finisher), MALAURIE).some((r) => r.includes('og-0-a (bureau)') && r.includes('pas de finisher')));
  // Jour double avec une course : la version bureau aussi doit être courte.
  const avecCourse = programme(BUREAU, (s) => [...s, { id: 'course-2026-11-30', jour: '2026-11-30', nature: 'course', titre: 'Footing', objectif: null, duree_min: null, cle: false, blocs: [] }]);
  const r = refus(avecCourse);
  assert.ok(r.some((m) => m.startsWith('og-0-a :') && m.includes('jour double')));
  assert.ok(r.some((m) => m.startsWith('og-0-a (bureau) :') && m.includes('jour double')));
  // Pas de faux « deux open gym le même jour » à cause de la copie bureau.
  assert.ok(!refus(programme()).some((m) => m.includes('deux open gym')));
});

test('une version bureau est réservée aux open gym', () => {
  const p = programme(null, (s) => s.map((x) => (x.nature === 'cours' && x.jour === '2026-12-02' ? { ...x, bureau: BUREAU } : x)));
  assert.ok(refus(p).some((r) => r.includes('cours-2026-12-02') && r.includes('réservée aux open gym')));
});

test('enVersion : bureau remplace blocs et durée, la salle reste telle quelle', () => {
  const s = programme().seances[0];
  const b = enVersion(s, true);
  assert.equal(b.duree_min, 50);
  assert.equal(b.blocs, BUREAU.blocs);
  assert.equal(b.id, s.id);
  assert.equal(b.bureau, BUREAU); // le bouton reste affiché
  assert.equal(enVersion(s, false), s);
  const sans = programme().seances[2];
  assert.equal(enVersion(sans, true), sans);
});
