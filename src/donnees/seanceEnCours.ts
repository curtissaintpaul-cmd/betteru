// Tout ce que les écrans d'une séance partagent : la page, « pendant l'effort », la note d'un poids et la fin.
// Un seul chemin, pour que les quatre voient la même séance, les mêmes variantes et le même brouillon.
//
// Seconde barrière de prudence : un exercice dont la fiche n'est pas permise au profil n'est pas montré (la préparation et
// la base l'ont déjà écarté ; ceci au cas où).
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { avecAvertissement, type Exercice } from '../regles/bibliotheque';
import { aNoter, derniereCharge, dureeMesuree, sansFin, seriesPrevues, type Charge, type Prevu } from '../regles/charges';
import type { BlocDeroule } from '../regles/deroule';
import { avecVariante, exercicesVisibles, variantePermise, type Bloc, type ExercicePrevu, type NiveauVariante, type Variante } from '../regles/programme';
import { jourLocal, versValidation, type Reponses } from '../regles/validation';
import { useBibliotheque } from './bibliotheque';
import { cleBrouillon, oublierBrouillon, useBrouillon, type Brouillon } from './brouillon';
import { useEtat } from './etat';
import { useSeanceDuJour } from './forme';
import { pourLaVitrine, type Seance } from './seances';

export type ExerciceVu = {
  exercice: ExercicePrevu; // tel qu'on le fait : la variante choisie, sous le même identifiant
  prevuTel: ExercicePrevu; // tel que préparé
  niveau: NiveauVariante | undefined;
  facile: Variante | undefined; // les variantes permises au profil
  dure: Variante | undefined;
  fiche: Exercice | undefined;
  avertir: boolean; // « si ça tire, on arrête »
  avecNote: boolean; // un poids à noter
  prevu: Prevu;
  derniere: Charge | undefined; // ce qui a vraiment été noté la dernière fois
};
export type BlocVu = { bloc: Bloc; exercices: ExerciceVu[] };

export function useSeanceEnCours(id: string | undefined) {
  const { compte, validations } = useEtat();
  const { seance, complete, adaptation, aujourdhui: duJour } = useSeanceDuJour(id);
  const bibliotheque = useBibliotheque();
  const aujourdhui = jourLocal(new Date());
  const cle = compte && seance ? cleBrouillon(compte, seance.id, aujourdhui) : null;
  const [brouillon, modifier] = useBrouillon(cle);
  const { variantes, douleurs } = brouillon;

  const vues = useMemo(() => {
    const { prudent, trouver } = bibliotheque;
    const vigilanceDe = (numero: number) => trouver(numero)?.vigilance;
    // La variante dure seulement sur la séance complète : pas quand la forme du jour l'a allégée.
    const dureProposee = !adaptation || adaptation.version === 'complete';
    let retires = 0;
    const blocs: BlocVu[] = [];
    for (const bloc of seance?.blocs ?? []) {
      const vus = exercicesVisibles(bloc, prudent, (numero) => !prudent || trouver(numero) !== undefined);
      retires += vus.retires;
      if (!vus.visibles.length) continue;
      blocs.push({
        bloc,
        exercices: vus.visibles.map((prevuTel): ExerciceVu => {
          const choix = variantes[prevuTel.id];
          const niveau = choix && variantePermise(prevuTel, choix, prudent, vigilanceDe) ? choix : undefined;
          const exercice = avecVariante(prevuTel, niveau);
          const fiche = exercice.numero !== null ? trouver(exercice.numero) : undefined;
          const avecNote = aNoter(exercice, bloc, fiche?.famille);
          return {
            exercice,
            prevuTel,
            niveau,
            facile: variantePermise(prevuTel, 'facile', prudent, vigilanceDe),
            dure: dureProposee ? variantePermise(prevuTel, 'dure', prudent, vigilanceDe) : undefined,
            fiche,
            avertir: fiche ? avecAvertissement(fiche, prudent) : false,
            avecNote,
            prevu: seriesPrevues(exercice, bloc),
            derniere: avecNote ? derniereCharge(validations, exercice.numero) : undefined,
          };
        }),
      });
    }
    return { blocs, retires, total: blocs.reduce((n, b) => n + b.exercices.length, 0) };
  }, [seance, adaptation, bibliotheque, variantes, validations]);

  // Un exercice arrêté pour une douleur ne revient plus, même au tour suivant.
  const deroule = useMemo<BlocDeroule[]>(
    () =>
      vues.blocs.map(({ bloc, exercices }) => ({
        sansFin: sansFin(bloc),
        exercices: exercices.filter((e) => !douleurs.includes(e.exercice.id)).map((e) => ({ id: e.exercice.id, prevu: e.prevu })),
      })),
    [vues, douleurs],
  );

  return {
    ...vues,
    seance,
    complete,
    adaptation,
    duJour,
    aujourdhui,
    cle,
    brouillon,
    modifier,
    deroule,
    // Un profil prudent ne voit que les exercices de SA bibliothèque. Tant qu'elle n'est pas sur l'iPhone, on ne montre
    // rien plutôt que de montrer trop.
    prudentSansBibliotheque: bibliotheque.prudent && bibliotheque.statut !== 'prete',
    // Déjà notée aujourd'hui (faite ou non) : la dernière réponse.
    notee: validations.findLast((v) => v.seanceId === seance?.id && v.date === aujourdhui),
  };
}

export const nombreFaits = (b: Pick<Brouillon, 'cochees' | 'douleurs'>) => b.cochees.filter((c) => !b.douleurs.includes(c)).length;

// Noter la séance, faite ou non. Elle est d'abord écrite sur l'iPhone (une fraction de seconde), puis envoyée au casier en
// arrière-plan. Si l'iPhone n'arrive pas à l'écrire, on le dit au lieu de faire semblant.
export function useValider(seance: Seance | undefined, cle: string | null, brouillon: Brouillon) {
  const { ajouterValidation } = useEtat();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [fin] = useState(() => new Date()); // l'ouverture de l'écran de fin : la fin de la séance
  const dureeMin = dureeMesuree(brouillon.commenceLe, fin) ?? undefined;

  const valider = async (reponses: Reponses): Promise<boolean> => {
    const validation = seance && !envoi && versValidation(seance.id, reponses, new Date());
    if (!validation) return false;
    setEnvoi(true);
    setErreur(false);
    try {
      // Tout tour noté part, même si l'exercice n'a pas été fini : c'est ce qui a vraiment été fait.
      const charges = Object.values(brouillon.charges).filter((c) => c.series.length > 0);
      await ajouterValidation(validation, { ...pourLaVitrine(seance), dureeMin, charges });
    } catch (probleme) {
      console.warn(`Séance non enregistrée sur l'iPhone : ${probleme instanceof Error ? probleme.message : String(probleme)}`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErreur(true);
      setEnvoi(false);
      return false;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (cle) await oublierBrouillon(cle).catch((e: unknown) => console.warn(`Brouillon non effacé : ${String(e)}`));
    router.dismissTo('/aujourdhui');
    return true;
  };
  return { valider, envoi, erreur, dureeMin };
}
