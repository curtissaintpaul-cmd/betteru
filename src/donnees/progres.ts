// Ce que la page Progrès lit au casier (PRD, section 11 ; architecture validée par Curtis, 04/12).
//
// - Rien n'est écrit : la page lit seulement mes programmes, même anciens, et leurs open gym prévus
//   (les règles de la base ne donnent que les siens à chacun). Les séances notées et leurs charges
//   sont déjà sur l'iPhone (useEtat).
// - Un proche n'a pas de programme au casier : le sien est refait ici depuis sa première semaine, et ses courses
//   comptent autant que ses open gym (seanceSuivie).
// - Une copie est gardée dans la poche, par profil : sans réseau, la régularité s'affiche quand même.
// - Relu à chaque arrivée sur l'onglet.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { seanceSuivie } from '../regles/programme';
import { historiqueLu, type HistoriqueOpenGym } from '../regles/progres';
import { useEtat } from './etat';
import { lireReglage, rangerReglage } from './poche';
import { programmeDeBaseChoisi } from './programme';
import { supabase } from './supabase';

export type EtatHistorique = {
  statut: 'chargement' | 'pret' | 'hors-ligne' | 'indisponible'; // hors-ligne : copie de la poche
  historique: HistoriqueOpenGym;
  actualiser: () => Promise<void>;
};

const VIDE: HistoriqueOpenGym = { programmes: [], openGyms: [] };
const LIGNES_MAX = 2000; // environ 4 ans de programmes : bien au-delà des 8 semaines affichées
const cle = (proprietaire: string) => `progres-open-gym|${proprietaire}`;

async function lireAuCasier(): Promise<HistoriqueOpenGym> {
  const [programmes, openGyms, base] = await Promise.all([
    supabase.from('programmes').select('id, du, au, prepare_le').order('prepare_le').limit(LIGNES_MAX),
    supabase.from('seances_prevues').select('programme, id, jour').eq('nature', 'open-gym').order('jour').limit(LIGNES_MAX),
    programmeDeBaseChoisi(null, true),
  ]);
  if (programmes.error) throw new Error(programmes.error.message);
  if (openGyms.error) throw new Error(openGyms.error.message);
  return historiqueLu({
    programmes: [...(programmes.data ?? []), ...(base ? [base] : [])].map((p) => ({ id: p.id, du: p.du, au: p.au, prepareLe: p.prepare_le })),
    openGyms: [...(openGyms.data ?? []), ...(base?.seances.filter((s) => seanceSuivie(s, base.id)).map((s) => ({ programme: base.id, id: s.id, jour: s.jour })) ?? [])],
  });
}

export function useHistoriqueOpenGym(): EtatHistorique {
  const { compte } = useEtat();
  const [etat, setEtat] = useState<{ proprietaire: string | null; statut: EtatHistorique['statut']; historique: HistoriqueOpenGym }>({
    proprietaire: null,
    statut: 'chargement',
    historique: VIDE,
  });
  const compteActuel = useRef(compte);
  useEffect(() => {
    compteActuel.current = compte;
  }, [compte]);

  const actualiser = useCallback(async () => {
    const proprietaire = compte;
    if (!proprietaire) return;
    try {
      const historique = await lireAuCasier();
      if (compteActuel.current === proprietaire) setEtat({ proprietaire, statut: 'pret', historique });
      // La copie de la poche ne sert que sans réseau : si elle échoue, l'écran garde ce qui vient d'arriver.
      await rangerReglage(cle(proprietaire), JSON.stringify(historique)).catch((erreur: unknown) =>
        console.warn(`Historique des open gym non gardé sur l'iPhone : ${erreur instanceof Error ? erreur.message : String(erreur)}`),
      );
    } catch (erreur) {
      console.warn(`Historique des open gym non relu : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
      let garde: HistoriqueOpenGym | null = null;
      try {
        const texte = await lireReglage(cle(proprietaire));
        garde = texte ? historiqueLu(JSON.parse(texte)) : null;
      } catch {
        garde = null;
      }
      if (compteActuel.current === proprietaire) {
        setEtat({ proprietaire, statut: garde ? 'hors-ligne' : 'indisponible', historique: garde ?? VIDE });
      }
    }
  }, [compte]);

  useFocusEffect(
    useCallback(() => {
      void actualiser();
    }, [actualiser]),
  );

  // En changeant de profil, on n'affiche jamais un instant l'historique de l'autre.
  const aMoi = etat.proprietaire === compte;
  return { statut: aMoi ? etat.statut : 'chargement', historique: aMoi ? etat.historique : VIDE, actualiser };
}
