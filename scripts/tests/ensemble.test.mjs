// Tests de « On y va ensemble » : qui y va (à 2 comme à 5), séance commune A puis B, remplacement
// d'un open gym prévu, règles du jour, compteur, contrôle de la préparation. Données FICTIVES.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  appliquerEnsemble,
  carteEnsemble,
  etatDuJour,
  faitsEnsemble,
  gesteValide,
  lettreAProposer,
  listeDePrenoms,
  TYPE_A_PLUSIEURS,
} from '../../src/regles/ensemble.ts';
import { ajouterJours, controlerCommunes, controlerProgramme, raisonCommuneImpossible } from '../../src/regles/programme.ts';

const A = 'profil-a';
const B = 'profil-b';
const C = 'profil-c';
const LUNDI = '2026-11-30';
const JEUDI = '2026-12-03';

let n = 0;
const geste = (de, jour, g, extra = {}) => ({
  id: `g${++n}`, de, jour, geste: g, commune: g === 'propose' ? 'a' : null, remplace: ['propose', 'rejoint'].includes(g) ? `og-${de}` : null,
  noteLe: `${jour}T${String(8 + n).padStart(2, '0')}:00:00Z`, ...extra,
});

const BIBLIO = [
  { numero: 1, famille: 'jambes', vigilance: 'faible' },
  { numero: 2, famille: 'sauts', vigilance: 'faible' },
  { numero: 3, famille: 'jambes', vigilance: 'forte' },
  { numero: 5, famille: 'mobilite', vigilance: 'faible' },
  { numero: 7, famille: 'bras', vigilance: 'faible' },
];
const ex = (numero, id = `e${numero}`) => ({ id, numero, nom: `exo ${numero}`, volume: '3 × 10', repos: null, note: null, source: 'T01' });
const bloc = (numeros, extra = {}) => ({ titre: 'Travail', format: '3 tours', finisher: false, theme: null, duree_min: 45, exercices: numeros.map((x) => ex(x)), ...extra });
const og = (id, jour, extra = {}) => ({ id, jour, nature: 'open-gym', titre: id, objectif: 'o', duree_min: 45, difficulte: 'moyenne', cle: false, blocs: [bloc([7])], ...extra });
const commune = (lettre, lundi, numeros = [7], extra = {}) => ({
  id: `commune-${lettre}-${lundi}`, jour: lundi, nature: 'commune', titre: `À plusieurs ${lettre.toUpperCase()}`, objectif: 'Ensemble.',
  duree_min: 45, difficulte: 'moyenne', cle: false, blocs: [bloc(numeros)], ...extra,
});
const course = (jour, cle = false) => ({ id: `course-${jour}`, jour, nature: 'course', titre: cle ? 'Sortie longue' : 'Footing', objectif: null, duree_min: null, cle, blocs: [] });
const cours = (jour) => ({ id: `cours-${jour}`, jour, nature: 'cours', titre: 'WOD', objectif: null, duree_min: 60, cle: false, blocs: [] });
const recup = (lundi) => ({ id: `recup-${lundi}`, jour: lundi, nature: 'recuperation', titre: 'Récup', objectif: null, duree_min: 20, difficulte: 'facile', cle: false, blocs: [bloc([5], { duree_min: 20 })] });
const programme = (seances) => ({ id: 'p', du: LUNDI, au: ajouterJours(LUNDI, 27), prepare_le: '2026-11-29', resume: 'r', seances });

// ───────────── Qui y va ─────────────

test('personne n’a proposé : rien', () => {
  const e = etatDuJour([], LUNDI, A);
  assert.equal(e.ouverte, false);
  assert.equal(e.lieu, false);
});

test('à deux : la proposition seule ne suffit pas, la réponse « On y va » la fait avoir lieu', () => {
  const p = geste(A, LUNDI, 'propose');
  let e = etatDuJour([p], LUNDI, B);
  assert.equal(e.ouverte, true);
  assert.equal(e.lieu, false);
  assert.equal(e.proposeur, A);
  assert.equal(e.monGeste, null);
  e = etatDuJour([p, geste(B, LUNDI, 'rejoint')], LUNDI, B);
  assert.deepEqual(e.participants, [A, B]);
  assert.equal(e.lieu, true);
  assert.equal(e.remplace, 'og-profil-b');
  assert.equal(e.commune, 'a');
});

test('« Chacun la sienne » : la proposition reste ouverte, sans avoir lieu', () => {
  const e = etatDuJour([geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'decline')], LUNDI, A);
  assert.deepEqual(e.declinent, [B]);
  assert.equal(e.lieu, false);
});

test('« Finalement chacun la sienne » : la personne n’y va plus, l’autre est seule', () => {
  const gestes = [geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'rejoint'), geste(B, LUNDI, 'retire')];
  const e = etatDuJour(gestes, LUNDI, B);
  assert.deepEqual(e.participants, [A]);
  assert.equal(e.lieu, false);
  assert.equal(e.remplace, null);
  // Le proposeur se retire aussi : plus rien d'ouvert.
  assert.equal(etatDuJour([...gestes, geste(A, LUNDI, 'retire')], LUNDI, A).ouverte, false);
});

test('en groupe : 2 sur 3 y vont, puis le proposeur se retire et les deux autres continuent', () => {
  const gestes = [geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'rejoint'), geste(C, LUNDI, 'decline')];
  let e = etatDuJour(gestes, LUNDI, C);
  assert.deepEqual(e.participants, [A, B]);
  assert.equal(e.monGeste, 'decline');
  e = etatDuJour([...gestes, geste(C, LUNDI, 'rejoint'), geste(A, LUNDI, 'retire')], LUNDI, C);
  assert.deepEqual(e.participants, [B, C]);
  assert.equal(e.lieu, true);
  assert.equal(e.commune, 'a'); // celle de la première proposition, même si son auteur est parti
});

test('les gestes d’un autre jour ne comptent pas (une proposition expire à minuit)', () => {
  const e = etatDuJour([geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'rejoint')], ajouterJours(LUNDI, 1), B);
  assert.equal(e.ouverte, false);
});

test('A pour la première sortie à plusieurs de la semaine, B pour la deuxième, rien ensuite', () => {
  assert.equal(lettreAProposer([], LUNDI, A), 'a');
  const lundi = [geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'rejoint')];
  assert.equal(lettreAProposer(lundi, JEUDI, A), 'b');
  // Une proposition restée sans réponse ne compte pas comme faite.
  assert.equal(lettreAProposer([geste(A, LUNDI, 'propose')], JEUDI, A), 'a');
  const deux = [...lundi, geste(A, '2026-12-02', 'propose'), geste(B, '2026-12-02', 'rejoint')];
  assert.equal(lettreAProposer(deux, JEUDI, A), null);
  // La semaine suivante repart à A.
  assert.equal(lettreAProposer(deux, '2026-12-07', A), 'a');
});

// ───────────── Remplacement : jamais une séance de plus ─────────────

test('quand elle a lieu, la séance commune prend la place de l’open gym du jour, même identifiant', () => {
  const p = programme([og('og-profil-b', LUNDI), og('og-jeu', JEUDI), commune('a', LUNDI, [1, 7]), commune('b', LUNDI)]);
  const vecu = appliquerEnsemble(p, etatDuJour([geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'rejoint')], LUNDI, B), LUNDI);
  const lundi = vecu.seances.filter((s) => s.jour === LUNDI && s.nature === 'open-gym');
  assert.equal(lundi.length, 1);
  assert.equal(lundi[0].id, 'og-profil-b');
  assert.equal(lundi[0].titre, 'À plusieurs A');
  assert.equal(lundi[0].aPlusieurs, true);
  assert.deepEqual(lundi[0].blocs[0].exercices.map((e) => e.numero), [1, 7]);
  assert.equal(vecu.seances.filter((s) => s.nature === 'open-gym').length, 2); // toujours 2 dans la semaine
  // Pas encore de réponse : rien ne change.
  assert.equal(appliquerEnsemble(p, etatDuJour([geste(A, LUNDI, 'propose')], LUNDI, A), LUNDI), p);
});

test('la séance commune suit les règles du jour : jour double, veille de course clé', () => {
  const p = programme([og('og', LUNDI), course(LUNDI), course(ajouterJours(LUNDI, 1), true), commune('a', LUNDI, [1, 2, 1])]);
  const c = p.seances.find((s) => s.id === 'commune-a-2026-11-30');
  const remplace = p.seances.find((s) => s.id === 'og');
  assert.match(raisonCommuneImpossible(p, c, remplace, LUNDI, LUNDI, BIBLIO), /jour double/);
  const sansCourse = programme([og('og', LUNDI), course(ajouterJours(LUNDI, 1), true), commune('a', LUNDI, [1, 2, 1], { duree_min: 25 })]);
  assert.match(raisonCommuneImpossible(sansCourse, c, remplace, LUNDI, LUNDI, BIBLIO), /Jambes lourdes/);
  const tranquille = programme([og('og', LUNDI), commune('a', LUNDI)]);
  assert.equal(raisonCommuneImpossible(tranquille, tranquille.seances[1], tranquille.seances[0], LUNDI, LUNDI, BIBLIO), null);
});

// ───────────── Compteur « faits ensemble » ─────────────

const fait = (proprietaire, jour, type = TYPE_A_PLUSIEURS) => ({ id: `${proprietaire}${jour}`, proprietaire, jour, faite: true, type, dureeMin: null, bienPassee: true, noteeLe: `${jour}T12:00:00Z` });

test('faits ensemble : moi et au moins un autre, le même jour, à plusieurs', () => {
  const fil = [
    fait(A, LUNDI), fait(B, LUNDI), // ensemble
    fait(A, JEUDI), // seul ce jour-là : ne compte pas
    fait(B, '2026-12-05'), fait(C, '2026-12-05'), // sans moi
    fait(A, '2026-12-07', 'Open gym'), fait(B, '2026-12-07', 'Open gym'), // chacun la sienne
  ];
  assert.equal(faitsEnsemble(fil, A), 1);
  assert.equal(faitsEnsemble(fil, C), 1);
  assert.equal(faitsEnsemble([], A), 0);
});

// ───────────── Préparation du dimanche (P3) ─────────────

function semaineAvec(communes) {
  const seances = [];
  for (let k = 0; k < 4; k++) {
    const lundi = ajouterJours(LUNDI, 7 * k);
    seances.push(og(`og-${lundi}`, lundi), cours(ajouterJours(lundi, 2)), og(`og-${ajouterJours(lundi, 3)}`, ajouterJours(lundi, 3)), cours(ajouterJours(lundi, 4)), recup(lundi));
    seances.push(...communes(lundi));
  }
  return programme(seances);
}
const CTX = { prudent: false, finisher: true, bibliotheque: BIBLIO };
const PRUDENT = { prudent: true, finisher: false, bibliotheque: BIBLIO };

test('contrôle : A et B au lundi ne comptent pas comme des séances en plus', () => {
  assert.deepEqual(controlerProgramme(semaineAvec((l) => [commune('a', l), commune('b', l)]), CTX).refus, []);
  assert.deepEqual(controlerProgramme(semaineAvec(() => []), CTX).refus, []); // sans séance commune : permis
});

test('contrôle : une seule commune, ou mal rangée, est refusée', () => {
  assert.ok(controlerProgramme(semaineAvec((l) => [commune('a', l)]), CTX).refus.some((r) => r.includes('au lieu de 0 ou 2')));
  const mal = semaineAvec((l) => [commune('a', l), { ...commune('b', l), jour: ajouterJours(l, 1) }]);
  assert.ok(controlerProgramme(mal, CTX).refus.some((r) => r.includes('se range au lundi')));
});

test('contrôle : la séance commune d’un profil prudent suit sa barrière (fiche forte, finisher)', () => {
  const forte = semaineAvec((l) => [commune('a', l, [3]), commune('b', l)]);
  assert.ok(controlerProgramme(forte, PRUDENT).refus.some((r) => r.includes('jamais pour un profil prudent')));
  const finisher = semaineAvec((l) => [
    commune('a', l, [7], { duree_min: 55, blocs: [bloc([7]), bloc([7], { titre: 'Finisher', finisher: true, theme: 'dos', format: '10 min', duree_min: 10 })] }),
    commune('b', l),
  ]);
  assert.ok(controlerProgramme(finisher, PRUDENT).refus.some((r) => r.includes('pas de finisher')));
  assert.deepEqual(controlerProgramme(finisher, CTX).refus, []);
});

test('contrôle du groupe : mêmes blocs pour tous, exercices adaptés permis, absents refusés', () => {
  const a = { prenom: 'A', p: programme([commune('a', LUNDI, [1, 7]), commune('b', LUNDI)]) };
  const b = { prenom: 'B', p: programme([commune('a', LUNDI, [5, 7]), commune('b', LUNDI)]) };
  const r = controlerCommunes([a, b]);
  assert.deepEqual(r.refus, []);
  assert.equal(r.remarques.length, 1); // exercice adapté pour B
  const autreForme = { prenom: 'B', p: programme([commune('a', LUNDI, [7], { blocs: [bloc([7], { duree_min: 30 })] }), commune('b', LUNDI)]) };
  assert.ok(controlerCommunes([a, autreForme]).refus.some((x) => x.includes('blocs différents')));
  assert.ok(controlerCommunes([a, { prenom: 'C', p: programme([]) }]).refus.some((x) => x.includes('absente chez C')));
});

test('prénoms et forme d’un geste reçu du casier', () => {
  assert.equal(listeDePrenoms(['Léa']), 'Léa');
  assert.equal(listeDePrenoms(['Léa', 'Sam', 'Noé']), 'Léa, Sam et Noé');
  assert.equal(gesteValide(geste(A, LUNDI, 'propose')), true);
  assert.equal(gesteValide({ ...geste(A, LUNDI, 'propose'), geste: 'supprime' }), false);
});

// ───────────── La carte d'Aujourd'hui ─────────────

const semaineB = programme([og('og-lun', LUNDI), og('og-jeu', JEUDI), commune('a', LUNDI), commune('b', LUNDI)]);
const entree = (etat, extra = {}) => ({
  etat, moi: B, autres: 1, programme: semaineB, valides: new Set(), aujourdhui: LUNDI, lettre: 'a',
  commencee: () => false, raison: () => null, ...extra,
});

test('carte : sans proposition, je peux proposer si mon open gym du jour est libre', () => {
  assert.deepEqual(carteEnsemble(entree(etatDuJour([], LUNDI, B))), { type: 'proposer', lettre: 'a', remplace: 'og-lun' });
  assert.equal(carteEnsemble(entree(etatDuJour([], LUNDI, B), { valides: new Set(['og-lun']) })).type, 'rien');
  assert.equal(carteEnsemble(entree(etatDuJour([], LUNDI, B), { autres: 0 })).type, 'rien'); // seul dans le groupe
  assert.equal(carteEnsemble(entree(etatDuJour([], '2026-12-01', B), { aujourdhui: '2026-12-01' })).type, 'rien'); // pas d'open gym ce jour
});

test('carte : invité avec un open gym ce jour-là, il le remplace', () => {
  const c = carteEnsemble(entree(etatDuJour([geste(A, LUNDI, 'propose')], LUNDI, B)));
  assert.deepEqual(c, { type: 'invite', de: A, rejoindre: { remplace: 'og-lun', ramene: null }, raison: null });
});

test('carte : invité sans open gym ce jour-là, on ramène le plus proche de la semaine', () => {
  const mardi = '2026-12-01';
  const c = carteEnsemble(entree(etatDuJour([geste(A, mardi, 'propose')], mardi, B), { aujourdhui: mardi }));
  assert.deepEqual(c.rejoindre, { remplace: 'og-jeu', ramene: JEUDI });
  const bloque = carteEnsemble(entree(etatDuJour([geste(A, mardi, 'propose')], mardi, B), { aujourdhui: mardi, raison: () => 'Cours coaché ce jour-là.' }));
  assert.equal(bloque.rejoindre, null);
  assert.equal(bloque.raison, 'Cours coaché ce jour-là.');
});

test('carte : après « On y va », on peut se retirer tant que la séance n’est pas commencée', () => {
  const etat = etatDuJour([geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'rejoint', { remplace: 'og-lun' })], LUNDI, B);
  assert.deepEqual(carteEnsemble(entree(etat)), { type: 'a-lieu', avec: [A], peutRetirer: true });
  assert.equal(carteEnsemble(entree(etat, { commencee: (id) => id === 'og-lun' })).peutRetirer, false);
  // Après « Chacun la sienne » : la carte devient discrète, on peut encore revenir sur sa décision.
  assert.equal(carteEnsemble(entree(etatDuJour([geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'decline')], LUNDI, B))).type, 'revenir');
});

// Cas vu sur iPhone le 03/12 : « Finalement chacun la sienne » touché par erreur 18 s après la proposition.
test('retrait par erreur : on peut reproposer tant que son open gym n’est pas commencé', () => {
  const gestes = [geste(B, LUNDI, 'propose', { remplace: 'og-lun' }), geste(B, LUNDI, 'retire')];
  const etat = etatDuJour(gestes, LUNDI, B);
  assert.equal(etat.ouverte, false);
  assert.deepEqual(carteEnsemble(entree(etat)), { type: 'proposer', lettre: 'a', remplace: 'og-lun' });
  assert.equal(carteEnsemble(entree(etat, { commencee: (id) => id === 'og-lun' })).type, 'rien');
  assert.equal(carteEnsemble(entree(etat, { valides: new Set(['og-lun']) })).type, 'rien');
  // Reproposer rouvre bien la proposition, à son nom.
  const encore = etatDuJour([...gestes, geste(B, LUNDI, 'propose', { remplace: 'og-lun' })], LUNDI, B);
  assert.deepEqual(encore.participants, [B]);
  assert.equal(carteEnsemble(entree(encore)).type, 'en-attente');
});

test('revenir sur sa décision quand d’autres y vont encore : après un refus comme après un retrait', () => {
  const refus = etatDuJour([geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'decline')], LUNDI, B);
  assert.deepEqual(carteEnsemble(entree(refus)), { type: 'revenir', de: A, avec: [A], rejoindre: { remplace: 'og-lun', ramene: null } });
  const retrait = etatDuJour([geste(A, LUNDI, 'propose'), geste(C, LUNDI, 'rejoint'), geste(B, LUNDI, 'rejoint'), geste(B, LUNDI, 'retire')], LUNDI, B);
  assert.deepEqual(carteEnsemble(entree(retrait, { autres: 2 })), { type: 'revenir', de: A, avec: [A, C], rejoindre: { remplace: 'og-lun', ramene: null } });
  // Séance commencée, ou pas possible aujourd'hui : on n'insiste pas.
  assert.equal(carteEnsemble(entree(refus, { commencee: (id) => id === 'og-lun' })).type, 'rien');
  assert.equal(carteEnsemble(entree(refus, { raison: () => 'Cours coaché ce jour-là.' })).type, 'rien');
  // Revenir : « On y va » remet dans la séance.
  const revenu = etatDuJour([geste(A, LUNDI, 'propose'), geste(B, LUNDI, 'decline'), geste(B, LUNDI, 'rejoint', { remplace: 'og-lun' })], LUNDI, B);
  assert.deepEqual(revenu.participants, [A, B]);
  assert.equal(revenu.jaiDitNon, false);
  assert.equal(revenu.remplace, 'og-lun');
});

test('quand tout le monde s’est retiré, la proposition suivante repart de zéro', () => {
  const gestes = [geste(A, LUNDI, 'propose', { commune: 'a' }), geste(B, LUNDI, 'decline'), geste(A, LUNDI, 'retire'), geste(C, LUNDI, 'propose', { commune: 'b' })];
  const e = etatDuJour(gestes, LUNDI, B);
  assert.equal(e.proposeur, C);
  assert.equal(e.commune, 'b');
  assert.deepEqual(e.declinent, []); // les « non » d'avant sont oubliés : nouvelle question
  assert.equal(e.jaiDitNon, false);
  assert.equal(carteEnsemble(entree(e, { autres: 2 })).type, 'invite');
});
