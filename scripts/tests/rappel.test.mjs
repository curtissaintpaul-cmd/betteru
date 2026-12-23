// Tests du rappel du matin. Programme FICTIF.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decaler, heureEnClair, momentLocal, RAPPEL_PAR_DEFAUT, rappelsAPlanifier, reglageValide } from '../../src/regles/rappel.ts';

const og = (jour, titre = 'Haut du corps', duree_min = 55) => ({ id: `og-${jour}`, jour, nature: 'open-gym', titre, objectif: null, duree_min, cle: false, blocs: [] });
const programme = {
  id: 'p', du: '2026-11-30', au: '2026-12-27', prepare_le: '2026-11-28', resume: 'r',
  seances: [
    og('2026-11-30'),
    { id: 'cours-2026-12-02', jour: '2026-12-02', nature: 'cours', titre: 'WOD', objectif: null, duree_min: 60, cle: false, blocs: [] },
    { id: 'course-2026-12-01', jour: '2026-12-01', nature: 'course', titre: 'Fractionné', objectif: null, duree_min: null, cle: true, blocs: [] },
    { id: 'recup-2026-11-30', jour: '2026-11-30', nature: 'recuperation', titre: 'Récupération', objectif: null, duree_min: 20, cle: false, blocs: [] },
    og('2026-12-03', 'Jambes de coureur', 30),
    og('2026-12-24', 'Genoux', 30), // au-delà de 14 jours
  ],
};

test('rappel : jours d’open gym seulement, à 7 h 30, dans les 14 jours', () => {
  const samedi = new Date(2026, 10, 28, 20, 0);
  const r = rappelsAPlanifier(programme, samedi, RAPPEL_PAR_DEFAUT);
  assert.deepEqual(r.map((x) => x.seanceId), ['og-2026-11-30', 'og-2026-12-03']);
  assert.equal(r[0].date.getTime(), new Date(2026, 10, 30, 7, 30).getTime());
  assert.equal(r[0].titre, 'Aujourd’hui : Haut du corps');
  assert.equal(r[0].corps, '55 min · Note ta forme du jour pour adapter la séance.');
});

test('rappel : chez un proche, les jours de course aussi', () => {
  const r = rappelsAPlanifier({ ...programme, id: 'base-route-regulier-normal-2026-11-30' }, new Date(2026, 10, 28, 20, 0), RAPPEL_PAR_DEFAUT);
  assert.deepEqual(r.map((x) => x.seanceId), ['og-2026-11-30', 'course-2026-12-01', 'og-2026-12-03']);
  assert.equal(r[1].corps, 'Le détail est dans l’app.');
});

test('rappel : l’heure passée du jour même ne sonne plus', () => {
  const lundiMidi = new Date(2026, 10, 30, 12, 0);
  assert.deepEqual(rappelsAPlanifier(programme, lundiMidi, RAPPEL_PAR_DEFAUT).map((x) => x.seanceId), ['og-2026-12-03']);
  const lundiTot = new Date(2026, 10, 30, 6, 0);
  assert.equal(rappelsAPlanifier(programme, lundiTot, RAPPEL_PAR_DEFAUT)[0].seanceId, 'og-2026-11-30');
});

test('rappel : coupé ou sans programme, rien', () => {
  const samedi = new Date(2026, 10, 28, 20, 0);
  assert.deepEqual(rappelsAPlanifier(programme, samedi, { ...RAPPEL_PAR_DEFAUT, actif: false }), []);
  assert.deepEqual(rappelsAPlanifier(null, samedi, RAPPEL_PAR_DEFAUT), []);
});

test('réglage : quart d’heure, entre 5 h et 22 h, en clair', () => {
  assert.equal(heureEnClair(RAPPEL_PAR_DEFAUT), '7 h 30');
  assert.equal(heureEnClair(decaler(RAPPEL_PAR_DEFAUT, 30)), '8 h');
  assert.equal(heureEnClair(decaler({ actif: true, heure: 5, minute: 0 }, -15)), '5 h');
  assert.equal(heureEnClair(decaler({ actif: true, heure: 22, minute: 0 }, 15)), '22 h');
  assert.equal(momentLocal('pas une date', RAPPEL_PAR_DEFAUT), null);
  assert.equal(reglageValide({ actif: true, heure: 7, minute: 30 }), true);
  assert.equal(reglageValide({ actif: true, heure: 25, minute: 0 }), false);
});
