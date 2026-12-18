// Le Duo sur l'iPhone (PRD, section 9 ; choix de Curtis, 30/11).
//
// - La vitrine (faite, type, durée, bien passée) des deux profils vient du casier ; ses propres
//   séances pas encore envoyées sont ajoutées depuis la poche, pour qu'elles apparaissent tout de suite.
// - Les encouragements : écrits d'abord dans la poche, puis envoyés par la file d'envoi (marche sans
//   réseau). Ceux reçus sont gardés dans la poche : lisibles hors ligne.
// - « Vu » : l'heure du dernier encouragement montré, gardée sur cet iPhone, par profil.
// - Relu à la connexion, à chaque retour dans l'app, et toutes les minutes tant qu'elle est ouverte.
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { estPortrait, type Portrait, type Profil } from '../apparence/images';
import { conversation, DEBUT_DUO, filActivite, nonVus, seanceAEncourager, texteEnvoyable, type Activite, type Encouragement } from '../regles/duo';
import { jourLocal } from '../regles/validation';
import { useEtat } from './etat';
import { lireEncouragements, lireReglage, lireVitrine, rangerEncouragement, rangerReglage, rangerVitrine } from './poche';
import { supabase } from './supabase';
import { synchroniser } from './synchro';

const RELECTURE = 60_000; // ms entre deux relectures quand l'app est ouverte

export type Autre = { id: string; prenom: Profil; portrait?: Portrait | null };

export type EtatDuo = {
  statut: 'chargement' | 'pret' | 'hors-ligne';
  autre: Autre | null;
  fil: Activite[]; // séances faites des deux, la plus récente d'abord
  messages: Encouragement[]; // reçus et envoyés, le plus récent d'abord
  aVoir: Encouragement[]; // reçus pas encore montrés sur cet iPhone
  aEncourager: Activite | null; // séance faite par l'autre (aujourd'hui ou hier) à encourager
  actualiser: () => Promise<void>;
  encourager: (texte: string) => Promise<boolean>;
  marquerVu: () => Promise<void>;
  ecarterSeance: (id: string) => Promise<void>; // la croix du bloc « a fait son open gym »
};

const Contexte = createContext<EtatDuo | null>(null);

type LigneVitrine = {
  id: string;
  proprietaire: string;
  jour: string;
  faite: boolean;
  type: string | null;
  duree_min: number | null;
  bien_passee: boolean | null;
  notee_le: string;
};

const versActivite = (l: LigneVitrine): Activite => ({
  id: l.id,
  proprietaire: l.proprietaire,
  jour: l.jour,
  faite: l.faite,
  type: l.type,
  dureeMin: l.duree_min,
  bienPassee: l.bien_passee,
  noteeLe: l.notee_le,
});

type Donnees = { proprietaire: string; vitrine: Activite[]; encouragements: Encouragement[]; autre: Autre | null; vuJusquA: string | null; ecartee: string | null };

const cleVu = (compte: string) => `duo-vu|${compte}`;
const cleAutre = (compte: string) => `duo-autre|${compte}`;
const cleEcartee = (compte: string) => `duo-seance-ecartee|${compte}`;

export function DuoProvider({ children }: { children: ReactNode }) {
  const { compte, profil, validations } = useEtat();
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [etatReseau, setEtatReseau] = useState<{ proprietaire: string; statut: 'pret' | 'hors-ligne' } | null>(null);
  const compteActuel = useRef(compte);
  useEffect(() => {
    compteActuel.current = compte;
  }, [compte]);

  const relirePoche = useCallback(async (proprietaire: string, autre?: Autre | null) => {
    const [vitrine, encouragements, vu, autreGarde, ecartee] = await Promise.all([
      lireVitrine(proprietaire),
      lireEncouragements(proprietaire),
      lireReglage(cleVu(proprietaire)),
      lireReglage(cleAutre(proprietaire)),
      lireReglage(cleEcartee(proprietaire)),
    ]);
    if (compteActuel.current !== proprietaire) return;
    let autreLu: Autre | null = autre ?? null;
    if (autre === undefined && autreGarde) {
      try {
        autreLu = JSON.parse(autreGarde) as Autre;
      } catch {
        autreLu = null;
      }
    }
    setDonnees({ proprietaire, vitrine, encouragements, autre: autreLu, vuJusquA: vu, ecartee });
  }, []);

  const rafraichir = useCallback(
    async (proprietaire: string) => {
      try {
        // Les encouragements écrits hors ligne partent d'abord.
        await synchroniser(proprietaire).catch(() => undefined);
        const depuis = DEBUT_DUO;
        const [profils, vitrine, messages] = await Promise.all([
          supabase.from('profils').select('id, prenom, portrait'),
          supabase
            .from('duo')
            .select('id, proprietaire, jour, faite, type, duree_min, bien_passee, notee_le')
            .gte('jour', depuis)
            .order('jour', { ascending: false })
            .limit(400),
          supabase.from('encouragements').select('id, de, pour, texte, envoye_le').order('envoye_le', { ascending: false }).limit(100),
        ]);
        const erreur = profils.error ?? vitrine.error ?? messages.error;
        if (erreur) throw new Error(erreur.message);
        if (compteActuel.current !== proprietaire) return;

        const ligneAutre = (profils.data ?? []).find((p) => p.id !== proprietaire);
        const autre: Autre | null = ligneAutre ? { id: ligneAutre.id as string, prenom: ligneAutre.prenom as Profil, portrait: estPortrait(ligneAutre.portrait) ? ligneAutre.portrait : null } : null;
        if (autre) await rangerReglage(cleAutre(proprietaire), JSON.stringify(autre));
        await rangerVitrine(proprietaire, (vitrine.data as LigneVitrine[]).map(versActivite));
        for (const m of messages.data ?? []) {
          await rangerEncouragement(
            proprietaire,
            { id: m.id as string, de: m.de as string, pour: m.pour as string, texte: m.texte as string, envoyeLe: m.envoye_le as string },
            true,
          );
        }
        await relirePoche(proprietaire, autre);
        setEtatReseau({ proprietaire, statut: 'pret' });
      } catch (erreur) {
        console.warn(`Duo non rafraîchi : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
        if (compteActuel.current === proprietaire) setEtatReseau({ proprietaire, statut: 'hors-ligne' });
      }
    },
    [relirePoche],
  );

  useEffect(() => {
    if (!compte) return;
    // Après le rendu (pas pendant l'effet) : d'abord ce que la poche a gardé, puis le casier.
    void Promise.resolve()
      .then(() => relirePoche(compte))
      .catch((erreur: unknown) => console.warn(`Duo de l'iPhone illisible : ${String(erreur)}`))
      .then(() => rafraichir(compte));
    let minuteur: ReturnType<typeof setInterval> | undefined = setInterval(() => void rafraichir(compte), RELECTURE);
    const abonnement = AppState.addEventListener('change', (etat) => {
      clearInterval(minuteur);
      minuteur = undefined;
      if (etat === 'active') {
        void rafraichir(compte);
        minuteur = setInterval(() => void rafraichir(compte), RELECTURE);
      }
    });
    return () => {
      clearInterval(minuteur);
      abonnement.remove();
    };
  }, [compte, relirePoche, rafraichir]);

  const aMoi = donnees && donnees.proprietaire === compte ? donnees : null;
  const autreConnu = aMoi?.autre ?? null;
  const statut: EtatDuo['statut'] = etatReseau && etatReseau.proprietaire === compte ? etatReseau.statut : 'chargement';

  // Écrit dans la poche d'abord (l'écran le montre « en attente »), puis envoyé.
  const encourager = useCallback(
    async (texte: string): Promise<boolean> => {
      const propre = texteEnvoyable(texte);
      if (!compte || !autreConnu || !propre) return false;
      const e: Encouragement = { id: Crypto.randomUUID(), de: compte, pour: autreConnu.id, texte: propre, envoyeLe: new Date().toISOString() };
      await rangerEncouragement(compte, e, false);
      await relirePoche(compte, autreConnu);
      synchroniser(compte)
        .then(() => relirePoche(compte, autreConnu))
        .catch((erreur: unknown) => console.warn(`Encouragement non envoyé : ${String(erreur)}`));
      return true;
    },
    [compte, autreConnu, relirePoche],
  );

  const aVoir = useMemo(() => (compte && aMoi ? nonVus(aMoi.encouragements, compte, aMoi.vuJusquA) : []), [compte, aMoi]);

  const marquerVu = useCallback(async () => {
    if (!compte || aVoir.length === 0) return;
    const dernier = aVoir[0].envoyeLe;
    await rangerReglage(cleVu(compte), dernier);
    setDonnees((avant) => (avant && avant.proprietaire === compte ? { ...avant, vuJusquA: dernier } : avant));
  }, [compte, aVoir]);

  const ecarterSeance = useCallback(
    async (id: string) => {
      if (!compte) return;
      await rangerReglage(cleEcartee(compte), id);
      setDonnees((avant) => (avant && avant.proprietaire === compte ? { ...avant, ecartee: id } : avant));
    },
    [compte],
  );

  const valeur = useMemo<EtatDuo>(() => {
    // Ses propres séances de la poche (y compris pas encore envoyées), puis la vitrine par-dessus.
    const parId = new Map<string, Activite>();
    if (compte) {
      for (const v of validations) {
        parId.set(v.id, {
          id: v.id,
          proprietaire: compte,
          jour: v.date,
          faite: v.faite,
          type: v.type ?? null,
          dureeMin: v.faite ? (v.dureeMin ?? null) : null,
          bienPassee: v.faite ? (v.bienPassee ?? null) : null,
          noteeLe: v.noteeLe,
        });
      }
    }
    for (const a of aMoi?.vitrine ?? []) parId.set(a.id, a);
    // L'autre profil, même sans réseau ni casier : l'autre prénom des deux.
    const autre = autreConnu;
    const fil = filActivite([...parId.values()]);
    const messages = conversation(aMoi?.encouragements ?? []);
    return {
      statut,
      autre: autre ?? (profil ? { id: '', prenom: profil === 'Curtis' ? 'Malaurie' : 'Curtis' } : null),
      fil,
      messages,
      aVoir,
      aEncourager:
        compte && autre && autre.id ? seanceAEncourager(fil, messages, compte, autre.id, jourLocal(new Date()), aMoi?.ecartee ?? null) : null,
      actualiser: () => (compte ? rafraichir(compte) : Promise.resolve()),
      encourager,
      marquerVu,
      ecarterSeance,
    };
  }, [statut, aMoi, autreConnu, compte, profil, validations, aVoir, rafraichir, encourager, marquerVu, ecarterSeance]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useDuo(): EtatDuo {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error('useDuo doit être utilisé sous DuoProvider');
  return valeur;
}
