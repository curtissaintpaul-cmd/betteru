// Tests du tuto des nouveaux : chaque étape se joue jusqu'au bout, et un geste qui n'est pas demandé ne change rien.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COURS, direLaSeance, SEANCES_A_SOI } from '../../src/regles/base.ts';
import { avancer, colle, consigne, ETAPES, gesteAttendu, optionsDe, ouvrirEtape } from '../../src/regles/tuto.ts';

const GESTES = ['jour', 'monter', 'fait', 'autre', 'facile', 'info', 'lever', 'poser', 'reserver', 'mot', 'ajouter', 'bravo', 'profil', 'signaler', 'envoyer'];
const remplir = (t, mots) => mots.reduce((s, m) => {
  assert.ok(optionsDe(s.etat).includes(m), m);
  return avancer(s, 'mot', m);
}, t);

test('tuto : chaque étape va jusqu’au bout, et aucun autre geste ne passe', () => {
  ETAPES.forEach((etape, i) => {
    let t = ouvrirEtape(i);
    for (const [geste, texte] of etape.gestes) {
      assert.equal(gesteAttendu(t), geste);
      assert.equal(consigne(t), colle(texte));
      for (const autre of GESTES) if (autre !== geste) assert.equal(avancer(t, autre, 2), t);
      t = geste === 'mot' ? remplir(t, ['CrossFit', 'mercredi 30', '19 h', 'Juste cette fois']) : avancer(t, geste, 2);
    }
    assert.equal(gesteAttendu(t), null);
    assert.equal(consigne(t), colle(etape.fini));
  });
});

test('tuto : la séance portée ne se pose que sur un jour de repos', () => {
  const porte = avancer(ouvrirEtape(2), 'lever');
  for (const non of [0, 1, 4, 6, 9]) assert.equal(avancer(porte, 'poser', non), porte);
  const { etat, bulle } = avancer(porte, 'poser', 3);
  assert.deepEqual(etat.jours.map((j) => j.titre), ['Repos', 'Course facile', 'Repos', 'Corps entier', 'Jambes', 'Repos', 'Sortie longue']);
  assert.deepEqual([etat.jours[3].nom, etat.jours[3].n, etat.levee, bulle], ['Jeudi', 31, null, 'Séance posée jeudi']);
});

test('tuto : le cours noté un jour de repos remplace la dernière séance de salle', () => {
  const phraseOuverte = avancer(ouvrirEtape(3), 'reserver');
  const repos = avancer(remplir(phraseOuverte, ['Autre', 'samedi 2', '7 h', 'Chaque semaine']), 'ajouter');
  assert.deepEqual(repos.etat.jours.map((j) => j.titre), ['Corps entier', 'Course facile', 'Repos', 'Repos', 'Repos', 'Cours', 'Sortie longue']);
  assert.equal(repos.etat.jours[5].detail, 'Réservé · 7 h · chaque semaine');
  const surUneSeance = avancer(remplir(phraseOuverte, ['Hyrox', 'aujourd’hui', '19 h', 'Juste cette fois']), 'ajouter');
  assert.deepEqual(surUneSeance.etat.jours.map((j) => j.titre), ['Hyrox', 'Course facile', 'Repos', 'Repos', 'Jambes', 'Repos', 'Sortie longue']);
});

test('séance : la phrase s’accorde avec la séance choisie', () => {
  const dite = (t) => Object.values(direLaSeance(t)).join(' ').replace('’ ', '’');
  assert.deepEqual(direLaSeance(undefined), { debut: 'J’ajoute', mot: undefined });
  assert.deepEqual([...SEANCES_A_SOI, ...COURS].map(dite), [
    'J’ajoute une course', 'J’ajoute une séance de muscu', 'J’ajoute une sortie vélo', 'J’ajoute une séance de natation', 'J’ajoute une autre séance',
    'J’ajoute un cours de CrossFit', 'J’ajoute un cours de Hyrox', 'J’ajoute un cours d’haltérophilie', 'J’ajoute un cours de gymnastique', 'J’ajoute un cours de mobilité', 'J’ajoute un autre cours',
  ]);
});
