// L'Équipe sur l'iPhone (#42, maquette validée par Curtis le 23/12).
//
// - L'équipe vient du casier d'un bloc (rpc mon_equipe : prénoms, séances faites, statues, objectif de la semaine) et se
//   garde dans la poche, pour s'ouvrir sans réseau. Mes séances pas encore envoyées s'y ajoutent tout de suite.
// - Les mots : écrits d'abord dans la poche, puis envoyés par la file d'envoi. Ceux reçus y sont gardés aussi.
// - « Vu » : l'heure du dernier mot montré, gardée sur cet iPhone, par profil.
// - Mes statues : gagnées ici, à partir de mes séances ; la poche les garde, le casier les montre à l'équipe.
// - Relu à la connexion, à chaque retour dans l'app, et toutes les minutes tant qu'elle est ouverte.
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { avecMesSeances, equipeLue, nomEnvoyable, nonVus, motsEnvoyes, texteEnvoyable, type Encouragement, type Equipe, type Membre } from '../regles/equipe';
import { couleurForme } from '../regles/forme';
import { mouvements, nombreDeRecords } from '../regles/progres';
import { aGagner, avancees, type CleStatue } from '../regles/statues';
import { useEtat } from './etat';
import { useForme } from './forme';
import { lireEncouragements, lireReglage, rangerEncouragement, rangerReglage } from './poche';
import { useProgramme } from './programme';
import { supabase } from './supabase';
import { synchroniser } from './synchro';

const RELECTURE = 60_000; // ms entre deux relectures quand l'app est ouverte

type Gagnee = { cle: string; le: string };

export type EtatEquipe = {
  statut: 'chargement' | 'pret' | 'hors-ligne';
  equipe: Equipe | null; // moi en premier
  autres: Membre[];
  messages: Encouragement[]; // reçus et envoyés, le plus récent d'abord
  aVoir: Encouragement[]; // reçus pas encore montrés sur cet iPhone
  avancees: Record<CleStatue, number>;
  gagnees: readonly Gagnee[]; // mes statues
  aFeter: { cle: CleStatue; autres: number } | null; // une statue vient d'être gagnée (et combien d'autres avec elle)
  fetee: () => void;
  actualiser: () => Promise<void>;
  encourager: (texte: string, pour: readonly string[]) => Promise<boolean>;
  marquerVu: () => Promise<void>;
  renommer: (nom: string) => Promise<boolean>;
};

const Contexte = createContext<EtatEquipe | null>(null);

type Donnees = { proprietaire: string; equipe: Equipe | null; encouragements: Encouragement[]; vuJusquA: string | null; statues: Gagnee[] | null };

const cleEquipe = (compte: string) => `equipe|${compte}`;
const cleStatues = (compte: string) => `statues|${compte}`;
const cleVu = (compte: string) => `duo-vu|${compte}`; // le nom d'avant l'Équipe : les mots déjà lus le restent

function lireJson(texte: string | null): unknown {
  try {
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null;
  }
}
const statuesLues = (texte: string | null): Gagnee[] | null => {
  const lu = lireJson(texte);
  return Array.isArray(lu) ? (lu as Gagnee[]) : null;
};

export function EquipeProvider({ children }: { children: ReactNode }) {
  const { compte, validations } = useEtat();
  const { programme } = useProgramme();
  const { forme } = useForme();
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [etatReseau, setEtatReseau] = useState<{ proprietaire: string; statut: 'pret' | 'hors-ligne' } | null>(null);
  const [aFeter, setAFeter] = useState<{ compte: string; cle: CleStatue; autres: number } | null>(null);
  const compteActuel = useRef(compte);
  useEffect(() => {
    compteActuel.current = compte;
  }, [compte]);

  const relirePoche = useCallback(async (proprietaire: string) => {
    const [equipe, encouragements, vuJusquA, statues] = await Promise.all([
      lireReglage(cleEquipe(proprietaire)),
      lireEncouragements(proprietaire),
      lireReglage(cleVu(proprietaire)),
      lireReglage(cleStatues(proprietaire)),
    ]);
    if (compteActuel.current !== proprietaire) return;
    setDonnees({ proprietaire, equipe: equipeLue(lireJson(equipe)), encouragements, vuJusquA, statues: statuesLues(statues) });
  }, []);

  const rafraichir = useCallback(
    async (proprietaire: string) => {
      try {
        // Les séances et les mots écrits hors ligne partent d'abord : l'équipe relue en tient compte.
        await synchroniser(proprietaire).catch(() => undefined);
        const [lue, messages, auCasier] = await Promise.all([
          supabase.rpc('mon_equipe'),
          supabase.from('encouragements').select('id, de, pour, texte, envoye_le').order('envoye_le', { ascending: false }).limit(100),
          supabase.from('statues').select('cle, gagnee_le'),
        ]);
        const erreur = lue.error ?? messages.error ?? auCasier.error;
        if (erreur) throw new Error(erreur.message);
        if (compteActuel.current !== proprietaire) return;

        await rangerReglage(cleEquipe(proprietaire), JSON.stringify(lue.data ?? null));
        for (const m of messages.data ?? []) {
          await rangerEncouragement(
            proprietaire,
            { id: m.id as string, de: m.de as string, pour: m.pour as string, texte: m.texte as string, envoyeLe: m.envoye_le as string },
            true,
          );
        }
        // Mes statues : celles de l'iPhone et celles du casier (gagnées sur un ancien téléphone) ; chacun complète l'autre.
        const ici = statuesLues(await lireReglage(cleStatues(proprietaire))) ?? [];
        const labas = (auCasier.data ?? []).map((s) => ({ cle: s.cle as string, le: s.gagnee_le as string }));
        const manquent = ici.filter((s) => !labas.some((x) => x.cle === s.cle));
        await rangerReglage(cleStatues(proprietaire), JSON.stringify([...labas, ...manquent]));
        if (manquent.length > 0) {
          const { error } = await supabase
            .from('statues')
            .upsert(manquent.map((s) => ({ cle: s.cle, gagnee_le: s.le })), { onConflict: 'proprietaire,cle', ignoreDuplicates: true });
          if (error) console.warn(`Statues non envoyées (nouvel essai à la prochaine relecture) : ${error.message}`);
        }
        await relirePoche(proprietaire);
        setEtatReseau({ proprietaire, statut: 'pret' });
      } catch (erreur) {
        console.warn(`Équipe non rafraîchie : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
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
      .catch((erreur: unknown) => console.warn(`Équipe de l'iPhone illisible : ${String(erreur)}`))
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
  const statut: EtatEquipe['statut'] = etatReseau && etatReseau.proprietaire === compte ? etatReseau.statut : 'chargement';

  // Écrits dans la poche d'abord (l'écran les montre « en attente »), puis envoyés. À plusieurs : le même instant pour
  // tous, c'est ce qui en fait un seul mot à l'écran.
  const encourager = useCallback(
    async (texte: string, pour: readonly string[]): Promise<boolean> => {
      const propre = texteEnvoyable(texte);
      if (!compte || pour.length === 0 || !propre) return false;
      const envoyeLe = new Date().toISOString();
      for (const id of pour) await rangerEncouragement(compte, { id: Crypto.randomUUID(), de: compte, pour: id, texte: propre, envoyeLe }, false);
      await relirePoche(compte);
      synchroniser(compte)
        .then(() => relirePoche(compte))
        .catch((erreur: unknown) => console.warn(`Mot non envoyé : ${String(erreur)}`));
      return true;
    },
    [compte, relirePoche],
  );

  const aVoir = useMemo(() => (compte && aMoi ? nonVus(aMoi.encouragements, compte, aMoi.vuJusquA) : []), [compte, aMoi]);

  const marquerVu = useCallback(async () => {
    if (!compte || aVoir.length === 0) return;
    const dernier = aVoir[0].envoyeLe;
    await rangerReglage(cleVu(compte), dernier);
    setDonnees((avant) => (avant && avant.proprietaire === compte ? { ...avant, vuJusquA: dernier } : avant));
  }, [compte, aVoir]);

  const renommer = useCallback(
    async (nom: string): Promise<boolean> => {
      const propre = nomEnvoyable(nom);
      if (!compte || !propre) return false;
      const { error } = await supabase.rpc('renommer_equipe', { p_nom: propre });
      if (error) {
        console.warn(`Équipe non renommée : ${error.message}`);
        return false;
      }
      await rafraichir(compte);
      return true;
    },
    [compte, rafraichir],
  );

  // Où j'en suis de chaque statue.
  const n = useMemo(() => {
    const jour = forme && couleurForme(forme) !== 'orange' ? forme : null; // un jour sans
    return avancees({
      notes: validations.map((v) => ({ ...v, type: v.type ?? undefined })),
      prevues: (programme?.seances ?? []).filter((s) => s.nature !== 'cours'),
      records: nombreDeRecords(mouvements(validations)),
      mots: compte ? motsEnvoyes(aMoi?.encouragements ?? [], compte) : 0,
      ecoute: jour !== null && validations.some((v) => v.faite && v.date === jour.jour && v.noteeLe > jour.noteeLe),
    });
  }, [validations, programme, forme, compte, aMoi]);

  // Une statue gagnée : gardée sur l'iPhone, fêtée une fois, puis envoyée. Rien tant qu'on ne sait pas lesquelles sont
  // déjà gagnées (nouveau téléphone sans réseau) : on fêterait deux fois la même.
  const deja = aMoi?.statues ?? null;
  useEffect(() => {
    if (!compte || !deja) return;
    const nouvelles = aGagner(n, deja);
    if (nouvelles.length === 0) return;
    const le = new Date().toISOString();
    const statues = [...nouvelles.map((cle) => ({ cle, le })), ...deja];
    rangerReglage(cleStatues(compte), JSON.stringify(statues))
      .then(() => {
        if (compteActuel.current !== compte) return;
        setDonnees((avant) => (avant && avant.proprietaire === compte ? { ...avant, statues } : avant));
        setAFeter({ compte, cle: nouvelles[nouvelles.length - 1], autres: nouvelles.length - 1 });
        void rafraichir(compte);
      })
      .catch((erreur: unknown) => console.warn(`Statue non gardée : ${String(erreur)}`));
  }, [compte, deja, n, rafraichir]);
  const fetee = useCallback(() => setAFeter(null), []);

  const valeur = useMemo<EtatEquipe>(() => {
    const miennes = validations.filter((v) => v.faite).map((v) => ({ id: v.id, jour: v.date, type: v.type ?? null, le: v.noteeLe }));
    const equipe = aMoi?.equipe && compte ? avecMesSeances(aMoi.equipe, compte, miennes) : null;
    return {
      statut,
      equipe,
      autres: equipe?.membres.filter((m) => m.id !== compte) ?? [],
      messages: [...(aMoi?.encouragements ?? [])].reverse(),
      aVoir,
      avancees: n,
      gagnees: aMoi?.statues ?? [],
      aFeter: aFeter && aFeter.compte === compte ? aFeter : null,
      fetee,
      actualiser: () => (compte ? rafraichir(compte) : Promise.resolve()),
      encourager,
      marquerVu,
      renommer,
    };
  }, [statut, aMoi, compte, validations, aVoir, n, aFeter, fetee, rafraichir, encourager, marquerVu, renommer]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useEquipe(): EtatEquipe {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error('useEquipe doit être utilisé sous EquipeProvider');
  return valeur;
}
