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

import { estPortrait, SEXE, SPORT, type Portrait, type Profil } from '../apparence/images';
import type { Charge } from '../regles/charges';
import { profilDeAdresse } from '../regles/code';
import type { Sport } from '../regles/onboarding';
import type { Enregistrement } from '../regles/partage';
import type { Validation } from '../regles/validation';
import { choisirCodePerso, creerCode, entrerCode, rejoindreGroupe, retrouverCompte, type ResultatEntree } from './comptes';
import { lire, lireReglage, ranger, rangerReglage, type EnAttente } from './poche';
import { supabase } from './supabase';
import { synchroniser } from './synchro';

// Ce qui accompagne une validation : type et durée (aussi visibles dans la vitrine Duo), et les
// charges, la distance et les notes (privées, jamais dans la vitrine).
export type Complements = { type?: string; dureeMin?: number; charges?: readonly Charge[]; distanceKm?: number; notes?: string };

const NOUVEL_ESSAI = 20_000; // ms entre deux essais d'envoi quand le réseau manque

// Qui est connecté, pour l'affichage : Curtis ou Malaurie (le duo), ou un proche lu dans le casier
// (gardé aussi dans la poche, pour s'ouvrir sans réseau). accueilFini : le proche a fini l'accueil.
// code : le proche a choisi son code perso, il peut revenir sur un autre iPhone.
// portrait : choisi dans Profil, gardé au casier et vu du groupe ; null = celui par défaut (voir images.ts).
export type Moi = { prenom: string; sexe: 'homme' | 'femme'; proche: boolean; accueilFini: boolean; code?: boolean; sport?: Sport; portrait?: Portrait | null };
const cleMoi = (compte: string) => `moi|${compte}`;
const clePortrait = (compte: string) => `portrait|${compte}`;
// L'écran à deux profils n'existe que sur l'iPhone de Curtis (choix du 23/12) : chacun a son téléphone, l'app s'ouvre
// directement sur son profil. Cet iPhone s'en souvient, même quand Curtis y ouvre le profil de Malaurie.
const CLE_DEUX_PROFILS = 'deux-profils';

type Etat = {
  pret: boolean; // la session de l'iPhone a été lue
  profil: Profil | null; // Curtis ou Malaurie connecté sur cet iPhone (null pour un proche)
  moi: Moi | null; // null : personne, ou proche pas encore lu
  compte: string | null; // son identifiant dans le casier
  deuxProfils: boolean | null; // l'iPhone de Curtis (null : pas encore lu)
  validations: readonly Enregistrement[]; // celles du profil connecté seulement (charges comprises)
  enAttente: number; // validations pas encore arrivées au casier
  entrer: (profil: Profil, code: string, premiereFois: boolean) => Promise<ResultatEntree>;
  retrouver: (prenom: string, code: string) => Promise<ResultatEntree>;
  choisirCode: (code: string) => ReturnType<typeof choisirCodePerso>;
  rejoindre: (invitation: string) => Promise<ResultatEntree>;
  quitter: () => Promise<void>;
  finirAccueil: (prenom: string, sexe: 'homme' | 'femme', sport?: Sport) => Promise<void>;
  choisirPortrait: (portrait: Portrait | null) => Promise<void>; // rejette si le casier refuse ou sans réseau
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
  const [proche, setProche] = useState<{ compte: string; moi: Moi } | null>(null);
  const [deuxProfils, setDeuxProfils] = useState<boolean | null>(null);
  const [portrait, setPortrait] = useState<{ compte: string; portrait: Portrait | null } | null>(null);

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

  useEffect(() => {
    if (profil === 'Curtis') void rangerReglage(CLE_DEUX_PROFILS, '1').catch(() => undefined);
    let actif = true;
    (profil === 'Curtis' ? Promise.resolve('1') : lireReglage(CLE_DEUX_PROFILS))
      .catch(() => null)
      .then((lu) => actif && setDeuxProfils(lu === '1'));
    return () => {
      actif = false;
    };
  }, [profil]);

  // Son profil, du casier (sinon de la poche, sans réseau). Pour Curtis et Malaurie, seul le sport en sert :
  // celui de l'accueil, s'ils l'ont refait.
  useEffect(() => {
    if (!compte) return;
    let actif = true;
    (async () => {
      const garde = await lireReglage(cleMoi(compte)).catch(() => null);
      if (garde && actif) setProche({ compte, moi: JSON.parse(garde) as Moi });
      const { data, error } = await supabase.from('profils').select('prenom, sexe, sport, onboarde_le, code_le').eq('id', compte).maybeSingle();
      if (error || !data) {
        if (error) console.warn(`Profil non relu : ${error.message}`);
        if (!garde && actif && !profil) setProche({ compte, moi: { prenom: '', sexe: 'homme', proche: true, accueilFini: false } });
        return;
      }
      const moi: Moi = { prenom: data.prenom as string, sexe: data.sexe === 'f' ? 'femme' : 'homme', proche: !profil, accueilFini: !!data.onboarde_le, code: !!data.code_le, sport: (data.sport as Sport | null) ?? undefined };
      await rangerReglage(cleMoi(compte), JSON.stringify(moi)).catch(() => undefined);
      if (actif) setProche({ compte, moi });
    })();
    return () => {
      actif = false;
    };
  }, [compte, profil]);

  // Le portrait de chacun (duo ou proche) : la poche d'abord, pour s'ouvrir sans réseau, puis le casier.
  useEffect(() => {
    if (!compte) return;
    let actif = true;
    (async () => {
      const garde = await lireReglage(clePortrait(compte)).catch(() => null);
      if (actif && garde !== null) setPortrait({ compte, portrait: estPortrait(garde) ? garde : null });
      const { data, error } = await supabase.from('profils').select('portrait').eq('id', compte).maybeSingle();
      if (error || !data) return void (error && console.warn(`Portrait non relu : ${error.message}`));
      const lu = estPortrait(data.portrait) ? data.portrait : null;
      await rangerReglage(clePortrait(compte), lu ?? '').catch(() => undefined);
      if (actif) setPortrait({ compte, portrait: lu });
    })();
    return () => {
      actif = false;
    };
  }, [compte]);

  const choisirPortrait = useCallback(
    async (choisi: Portrait | null) => {
      if (!compte) throw new Error('Aucun compte connecté');
      const { error } = await supabase.rpc('choisir_portrait', { p_portrait: choisi });
      if (error) throw new Error(error.message);
      await rangerReglage(clePortrait(compte), choisi ?? '').catch(() => undefined);
      setPortrait({ compte, portrait: choisi });
    },
    [compte],
  );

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

  const retrouver = useCallback(async (prenom: string, code: string) => {
    const resultat = await retrouverCompte(prenom, code);
    if (resultat.ok) {
      compteActuel.current = resultat.session.user.id;
      setSession(resultat.session);
      setPret(true);
    }
    return resultat;
  }, []);

  const choisirCode = useCallback(
    async (code: string) => {
      const resultat = await choisirCodePerso(code);
      if (resultat.ok && proche && proche.compte === compte) {
        const moi = { ...proche.moi, code: true };
        await rangerReglage(cleMoi(proche.compte), JSON.stringify(moi)).catch(() => undefined);
        setProche({ compte: proche.compte, moi });
      }
      return resultat;
    },
    [compte, proche],
  );

  // Se déconnecter : cet iPhone redevient celui de personne.
  const quitter = useCallback(async () => {
    await rangerReglage(CLE_DEUX_PROFILS, '').catch(() => undefined);
    setDeuxProfils(false);
    await supabase.auth.signOut();
  }, []);

  const rejoindre = useCallback(async (invitation: string) => {
    const resultat = await rejoindreGroupe(invitation);
    if (resultat.ok) {
      compteActuel.current = resultat.session.user.id;
      setProche({ compte: resultat.session.user.id, moi: { prenom: '', sexe: 'homme', proche: true, accueilFini: false } });
      setSession(resultat.session);
      setPret(true);
    }
    return resultat;
  }, []);

  const finirAccueil = useCallback(
    async (prenom: string, sexe: 'homme' | 'femme', sport?: Sport) => {
      if (!compte) throw new Error('Aucun compte connecté');
      const moi: Moi = { prenom, sexe, proche: !profil, accueilFini: true, code: proche?.compte === compte && proche.moi.code, sport };
      await rangerReglage(cleMoi(compte), JSON.stringify(moi));
      setProche({ compte, moi });
    },
    [compte, profil, proche],
  );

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
        distanceKm: validation.faite ? complements.distanceKm : undefined,
        notes: complements.notes,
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

  const moi = useMemo<Moi | null>(() => {
    const lu = proche && proche.compte === compte ? proche.moi : null;
    const base = profil ? { prenom: profil, sexe: SEXE[profil], proche: false, accueilFini: true, sport: lu?.sport ?? SPORT[profil] } : lu;
    return base && { ...base, portrait: portrait?.compte === compte ? portrait.portrait : null };
  }, [profil, proche, compte, portrait]);

  const valeur = useMemo<Etat>(
    () => ({ pret, profil, moi, compte, deuxProfils, validations: lignes, enAttente, entrer, retrouver, choisirCode, rejoindre, quitter, finirAccueil, choisirPortrait, ajouterValidation }),
    [pret, profil, moi, compte, deuxProfils, lignes, enAttente, entrer, retrouver, choisirCode, rejoindre, quitter, finirAccueil, choisirPortrait, ajouterValidation],
  );

  return <EtatContexte.Provider value={valeur}>{children}</EtatContexte.Provider>;
}

export function useEtat(): Etat {
  const etat = useContext(EtatContexte);
  if (!etat) throw new Error('useEtat doit être utilisé sous EtatProvider');
  return etat;
}
