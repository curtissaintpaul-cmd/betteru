// La bibliothèque d'exercices sur l'iPhone (PRD, sections 6 et 13).
//
// - Elle vient du casier commun, qui n'envoie à chaque profil que les fiches permises
//   (barrière de la base). L'app refait le tri en plus (seconde barrière, regles/bibliotheque.ts).
// - Elle est gardée dans la poche de l'iPhone, par profil : à la salle sans réseau, l'app l'ouvre
//   quand même avec la dernière version reçue.
// - À la connexion et à chaque retour dans l'app, une petite question au casier : « combien de
//   fiches, modifiées quand ? » (sa « signature »). Tout n'est retéléchargé que si la réponse a
//   changé. Si le casier ne répond pas, on garde ce qu'on a.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  estPrudent,
  exerciceValide,
  exercicesPermis,
  kettlebellEnEntier,
  type Exercice,
  type Prudences,
} from '../regles/bibliotheque';
import { useEtat } from './etat';
import { lireBibliotheque, rangerBibliotheque } from './poche';
import { supabase } from './supabase';

type Contenu = { exercices: Exercice[]; prudences: Prudences; signature: string };

export type EtatBibliotheque = {
  statut: 'chargement' | 'prete' | 'indisponible'; // indisponible = jamais reçue et pas de réseau
  exercices: readonly Exercice[]; // seulement celles permises au profil connecté
  prudent: boolean; // le profil connecté est-il prudent ?
  prudences: Prudences;
  recueLe: string | null;
  trouver: (numero: number) => Exercice | undefined;
  actualiser: () => Promise<boolean>; // pose la question au casier tout de suite ; false si pas de réponse
};

const Contexte = createContext<EtatBibliotheque | null>(null);

type Gardee = { proprietaire: string; contenu: Contenu; recueLe: string };

function lireContenu(texte: string): Contenu | null {
  try {
    const brut = JSON.parse(texte) as { exercices?: unknown[]; prudences?: Prudences; signature?: string };
    if (!Array.isArray(brut.exercices) || !brut.prudences) return null;
    return { exercices: brut.exercices.filter(exerciceValide), prudences: brut.prudences, signature: brut.signature ?? '' };
  } catch {
    return null;
  }
}

// La petite question : nombre de fiches reçues par ce profil, dernière modification, prudences.
async function signatureDuCasier(): Promise<{ signature: string; prudences: Prudences }> {
  const [dernier, reponsePrudences] = await Promise.all([
    supabase.from('exercices').select('mis_a_jour', { count: 'exact' }).order('mis_a_jour', { ascending: false }).limit(1),
    supabase.rpc('prudences'),
  ]);
  if (dernier.error) throw new Error(dernier.error.message);
  if (reponsePrudences.error) throw new Error(reponsePrudences.error.message);
  const prudences: Prudences = {};
  for (const ligne of (reponsePrudences.data ?? []) as { prenom: string; prudence: boolean | null }[]) {
    prudences[ligne.prenom] = ligne.prudence ?? true;
  }
  const date = (dernier.data?.[0] as { mis_a_jour?: string } | undefined)?.mis_a_jour ?? '';
  const signature = `${dernier.count ?? 0}|${date}|${JSON.stringify(prudences)}`;
  return { signature, prudences };
}

async function toutesLesFiches(): Promise<Exercice[]> {
  const { data, error } = await supabase
    .from('exercices')
    .select('numero, nom, famille, vigilance, vigilance_pourquoi, fiche, origines, ajout_du_coach, lien')
    .order('numero');
  if (error) throw new Error(error.message);
  const lignes = (data ?? []) as unknown[];
  const exercices = lignes.filter(exerciceValide);
  if (exercices.length !== lignes.length) console.warn(`${lignes.length - exercices.length} fiche(s) mal formée(s) écartée(s).`);
  return exercices;
}

export function BibliothequeProvider({ children }: { children: ReactNode }) {
  const { compte, moi } = useEtat();
  const [gardee, setGardee] = useState<Gardee | null>(null);
  // Compte pour lequel la poche a été lue ET le casier interrogé une première fois.
  const [cherche, setCherche] = useState<string | null>(null);
  const compteActuel = useRef(compte);
  const signatureGardee = useRef<{ proprietaire: string; signature: string } | null>(null);
  const enCours = useRef(false);
  useEffect(() => {
    compteActuel.current = compte;
  }, [compte]);

  const rafraichir = useCallback(async (proprietaire: string): Promise<boolean> => {
    if (enCours.current) return false;
    enCours.current = true;
    try {
      const { signature, prudences } = await signatureDuCasier();
      const connue = signatureGardee.current?.proprietaire === proprietaire ? signatureGardee.current.signature : null;
      if (signature === connue) return true; // rien n'a changé au casier
      const exercices = await toutesLesFiches();
      if (compteActuel.current !== proprietaire) return false; // changement de profil entre-temps
      const contenu: Contenu = { exercices, prudences, signature };
      const maintenant = new Date().toISOString();
      await rangerBibliotheque(proprietaire, JSON.stringify(contenu), maintenant);
      signatureGardee.current = { proprietaire, signature };
      setGardee({ proprietaire, contenu, recueLe: maintenant });
      return true;
    } catch (erreur) {
      // Pas de réseau ou casier en pause : on garde la version de la poche.
      console.warn(`Bibliothèque non rafraîchie : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
      return false;
    } finally {
      enCours.current = false;
    }
  }, []);

  // À la connexion : d'abord la poche (instantané, marche sans réseau), puis la question au casier.
  useEffect(() => {
    if (!compte) return;
    let actif = true;
    (async () => {
      try {
        const ligne = await lireBibliotheque(compte);
        const contenu = ligne ? lireContenu(ligne.contenu) : null;
        if (actif && ligne && contenu) {
          signatureGardee.current = { proprietaire: compte, signature: contenu.signature };
          setGardee({ proprietaire: compte, contenu, recueLe: ligne.recueLe });
        }
      } catch (erreur) {
        console.warn(`Bibliothèque de l'iPhone illisible : ${String(erreur)}`);
      }
      await rafraichir(compte);
      if (actif) setCherche(compte);
    })();
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') void rafraichir(compte);
    });
    return () => {
      actif = false;
      abonnement.remove();
    };
  }, [compte, rafraichir]);

  const valeur = useMemo<EtatBibliotheque>(() => {
    const aMoi = gardee && gardee.proprietaire === compte ? gardee : null;
    const prudences = aMoi?.contenu.prudences ?? {};
    const prudent = moi ? estPrudent(prudences, moi.prenom) : true;
    // Seconde barrière : même si le casier en envoyait trop, l'écran ne les montre pas.
    const exercices = aMoi ? kettlebellEnEntier(exercicesPermis(aMoi.contenu.exercices, prudent)) : [];
    const parNumero = new Map(exercices.map((e) => [e.numero, e]));
    return {
      statut: aMoi ? 'prete' : cherche === compte ? 'indisponible' : 'chargement',
      exercices,
      prudent,
      prudences,
      recueLe: aMoi?.recueLe ?? null,
      trouver: (numero) => parNumero.get(numero),
      actualiser: () => (compte ? rafraichir(compte) : Promise.resolve(false)),
    };
  }, [gardee, compte, moi, cherche, rafraichir]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useBibliotheque(): EtatBibliotheque {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error('useBibliotheque doit être utilisé sous BibliothequeProvider');
  return valeur;
}
