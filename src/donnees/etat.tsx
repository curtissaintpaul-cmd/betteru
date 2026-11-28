// État partagé de l'app : qui est connecté sur cet iPhone, et ses séances validées.
//
// - Le profil connecté vient du casier commun (Supabase) : on tape son code une fois, l'iPhone
//   s'en souvient. Toucher l'avatar de l'autre demande SON code.
// - Les validations sont écrites d'abord dans la poche de l'iPhone (SQLite), puis envoyées au casier
//   par la file d'envoi : tout de suite s'il y a du réseau, sinon dès qu'il revient (retour dans
//   l'app, ou nouvel essai toutes les 20 secondes tant qu'il reste quelque chose à envoyer).
import type { Session } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { Profil } from '../apparence/images';
import type { Charge } from '../regles/charges';
import { profilDeAdresse } from '../regles/code';
import type { Enregistrement } from '../regles/partage';
import type { Validation } from '../regles/validation';
import { creerCode, entrerCode, type ResultatEntree } from './comptes';
import { lire, ranger, type EnAttente } from './poche';
import { supabase } from './supabase';
import { synchroniser } from './synchro';

// Ce qui accompagne une validation : type et durée (aussi visibles dans la vitrine Duo), et les
// charges notées (privées, jamais dans la vitrine).
export type Complements = { type?: string; dureeMin?: number; charges?: readonly Charge[] };

const NOUVEL_ESSAI = 20_000; // ms entre deux essais d'envoi quand le réseau manque

type Etat = {
  pret: boolean; // la session de l'iPhone a été lue
  profil: Profil | null; // profil connecté sur cet iPhone
  compte: string | null; // son identifiant dans le casier
  validations: readonly Enregistrement[]; // celles du profil connecté seulement (charges comprises)
  enAttente: number; // validations pas encore arrivées au casier
  entrer: (profil: Profil, code: string, premiereFois: boolean) => Promise<ResultatEntree>;
  ajouterValidation: (validation: Validation, complements: Complements) => Promise<void>;
};

const EtatContexte = createContext<Etat | null>(null);

// La poche est rangée avec son propriétaire : en changeant de profil, on n'affiche jamais un
// instant les séances de l'autre.
type Poche = { proprietaire: string | null; lignes: readonly EnAttente[] };
const AUCUNE: readonly EnAttente[] = [];

export function EtatProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [pret, setPret] = useState(false);
  const [poche, setPoche] = useState<Poche>({ proprietaire: null, lignes: [] });

  const compte = session?.user.id ?? null;
  const profil = profilDeAdresse(session?.user.email) ?? null;
  const compteActuel = useRef(compte);
  useEffect(() => {
    compteActuel.current = compte;
  }, [compte]);

  // Session gardée sur l'iPhone, puis chaque changement (connexion, renouvellement, déconnexion).
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evenement, nouvelle) => {
      setSession(nouvelle);
      setPret(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const relire = useCallback(async (proprietaire: string) => {
    const lignes = await lire(proprietaire);
    if (compteActuel.current === proprietaire) setPoche({ proprietaire, lignes });
  }, []);

  const envoyer = useCallback(
    async (proprietaire: string) => {
      try {
        await synchroniser(proprietaire);
      } catch (erreur) {
        console.warn(`Envoi au casier interrompu : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
      }
      await relire(proprietaire).catch(() => undefined);
    },
    [relire],
  );

  // À la connexion : la poche de ce profil, puis un premier envoi ; et à chaque retour dans l'app.
  useEffect(() => {
    if (!compte) return;
    relire(compte)
      .catch((erreur: unknown) => console.warn(`Poche de l'iPhone illisible : ${String(erreur)}`))
      .finally(() => envoyer(compte));
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') void envoyer(compte);
    });
    return () => abonnement.remove();
  }, [compte, relire, envoyer]);

  const lignes = poche.proprietaire === compte ? poche.lignes : AUCUNE;
  const enAttente = lignes.filter((ligne) => !ligne.seanceEnvoyee || !ligne.duoEnvoye).length;

  // Tant que quelque chose attend, on réessaie régulièrement (le réseau revient sans prévenir).
  useEffect(() => {
    if (!compte || enAttente === 0) return;
    const minuteur = setInterval(() => void envoyer(compte), NOUVEL_ESSAI);
    return () => clearInterval(minuteur);
  }, [compte, enAttente, envoyer]);

  const entrer = useCallback(async (choisi: Profil, code: string, premiereFois: boolean) => {
    const resultat = premiereFois ? await creerCode(choisi, code) : await entrerCode(choisi, code);
    if (resultat.ok) {
      compteActuel.current = resultat.session.user.id;
      setSession(resultat.session);
      setPret(true);
    }
    return resultat;
  }, []);

  // Écrit d'abord sur l'iPhone (si ça échoue, l'appelant le dit à l'écran), puis tente l'envoi.
  const ajouterValidation = useCallback(
    async (validation: Validation, complements: Complements) => {
      if (!compte) throw new Error('Aucun profil connecté');
      const enregistrement: Enregistrement = {
        ...validation,
        id: Crypto.randomUUID(),
        noteeLe: new Date().toISOString(),
        type: complements.type,
        dureeMin: validation.faite ? complements.dureeMin : undefined,
        ...(validation.faite && complements.charges?.length ? { charges: complements.charges } : {}),
      };
      await ranger(compte, enregistrement);
      setPoche((avant) =>
        avant.proprietaire === compte
          ? { proprietaire: compte, lignes: [...avant.lignes, { ...enregistrement, seanceEnvoyee: false, duoEnvoye: false }] }
          : avant,
      );
      void envoyer(compte);
    },
    [compte, envoyer],
  );

  const valeur = useMemo<Etat>(
    () => ({ pret, profil, compte, validations: lignes, enAttente, entrer, ajouterValidation }),
    [pret, profil, compte, lignes, enAttente, entrer, ajouterValidation],
  );

  return <EtatContexte.Provider value={valeur}>{children}</EtatContexte.Provider>;
}

export function useEtat(): Etat {
  const etat = useContext(EtatContexte);
  if (!etat) throw new Error('useEtat doit être utilisé sous EtatProvider');
  return etat;
}
