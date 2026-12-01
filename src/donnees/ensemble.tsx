// « On y va ensemble » sur l'iPhone (marche 3, case 2 ; choix de Curtis, 01/12).
//
// - Les gestes de la semaine (propose, rejoint, chacun la sienne, finalement chacun la sienne) viennent
//   du casier : chacun lit ceux de son groupe (règle de la base). Gardés dans la poche pour s'afficher
//   tout de suite à l'ouverture.
// - Un geste part DIRECTEMENT au casier, pas par la file d'envoi : une proposition n'a de sens que
//   maintenant, et l'autre doit la recevoir maintenant. Sans réseau, l'écran le dit ; rien n'est gardé
//   pour plus tard.
// - Relu à la connexion, à chaque retour dans l'app, et toutes les minutes tant qu'elle est ouverte.
// - Ce fournisseur est AU-DESSUS du programme : le programme applique la séance commune à l'open gym
//   remplacé (src/donnees/programme.tsx), sans que le reste de l'app ait à le savoir.
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { etatDuJour, gesteValide, lettreAProposer, type EtatDuJour, type Geste, type GesteEnsemble, type Lettre } from '../regles/ensemble';
import { jourLocal } from '../regles/validation';
import { useEtat } from './etat';
import { lireReglage, rangerReglage } from './poche';
import { supabase } from './supabase';
import { synchroniser } from './synchro';

const RELECTURE = 60_000; // ms entre deux relectures quand l'app est ouverte

export type Membre = { id: string; prenom: string };

export type EtatEnsemble = {
  aujourdhui: string;
  membres: Membre[]; // les autres personnes du groupe
  etat: EtatDuJour; // le mien, aujourd'hui
  lettre: Lettre | null; // la séance commune que j'utiliserais en proposant
  envoi: 'libre' | 'en-cours' | 'echec';
  faire: (geste: Geste, options?: { commune?: Lettre; remplace?: string }) => Promise<boolean>;
  actualiser: () => Promise<void>;
};

const Contexte = createContext<EtatEnsemble | null>(null);

type Ligne = { id: string; de: string; jour: string; geste: Geste; commune: Lettre | null; remplace: string | null; note_le: string };
const versGeste = (l: Ligne): GesteEnsemble => ({ id: l.id, de: l.de, jour: l.jour, geste: l.geste, commune: l.commune, remplace: l.remplace, noteLe: l.note_le });

const cle = (compte: string) => `ensemble|${compte}`;

function lundiDe(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

type Garde = { compte: string; gestes: GesteEnsemble[]; membres: Membre[] };

export function EnsembleProvider({ children }: { children: ReactNode }) {
  const { compte } = useEtat();
  const [aujourdhui, setAujourdhui] = useState(() => jourLocal(new Date()));
  const [garde, setGarde] = useState<Garde | null>(null);
  const [envoi, setEnvoi] = useState<EtatEnsemble['envoi']>('libre');
  const compteActuel = useRef(compte);
  useEffect(() => {
    compteActuel.current = compte;
  }, [compte]);

  const garder = useCallback(async (g: Garde) => {
    if (compteActuel.current !== g.compte) return;
    setGarde(g);
    await rangerReglage(cle(g.compte), JSON.stringify({ gestes: g.gestes, membres: g.membres }));
  }, []);

  const rafraichir = useCallback(
    async (proprietaire: string) => {
      const jour = jourLocal(new Date());
      setAujourdhui(jour);
      try {
        const [profils, gestes] = await Promise.all([
          supabase.from('profils').select('id, prenom'),
          supabase.from('ensemble').select('id, de, jour, geste, commune, remplace, note_le').gte('jour', lundiDe(jour)).order('note_le').limit(500),
        ]);
        const erreur = profils.error ?? gestes.error;
        if (erreur) throw new Error(erreur.message);
        const membres = (profils.data ?? []).filter((p) => p.id !== proprietaire).map((p) => ({ id: p.id as string, prenom: p.prenom as string }));
        await garder({ compte: proprietaire, gestes: (gestes.data as Ligne[]).map(versGeste).filter(gesteValide), membres });
      } catch (erreur) {
        console.warn(`Ensemble non rafraîchi : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
      }
    },
    [garder],
  );

  useEffect(() => {
    if (!compte) return;
    void lireReglage(cle(compte))
      .then((texte) => {
        if (!texte || compteActuel.current !== compte) return;
        const lu = JSON.parse(texte) as { gestes?: unknown[]; membres?: Membre[] };
        setGarde({ compte, gestes: (lu.gestes ?? []).filter(gesteValide), membres: lu.membres ?? [] });
      })
      .catch((erreur: unknown) => console.warn(`Ensemble de l'iPhone illisible : ${String(erreur)}`))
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
  }, [compte, rafraichir]);

  const aMoi = garde && garde.compte === compte ? garde : null;

  const faire = useCallback(
    async (geste: Geste, options: { commune?: Lettre; remplace?: string } = {}): Promise<boolean> => {
      if (!compte || !aMoi) return false;
      setEnvoi('en-cours');
      const g: GesteEnsemble = {
        id: Crypto.randomUUID(),
        de: compte,
        jour: jourLocal(new Date()),
        geste,
        commune: geste === 'propose' ? (options.commune ?? null) : null,
        remplace: geste === 'propose' || geste === 'rejoint' ? (options.remplace ?? null) : null,
        noteLe: new Date().toISOString(),
      };
      try {
        // Un open gym ramené à aujourd'hui doit être arrivé au casier avant le geste (la base vérifie
        // qu'on remplace bien son open gym du jour).
        if (g.remplace) {
          const bilan = await synchroniser(compte);
          if (bilan.horsLigne) throw new Error('hors ligne');
        }
        const { error } = await supabase
          .from('ensemble')
          .insert({ id: g.id, jour: g.jour, geste: g.geste, commune: g.commune, remplace: g.remplace, note_le: g.noteLe });
        if (error) throw new Error(error.message);
        await garder({ ...aMoi, gestes: [...aMoi.gestes, g] });
        setEnvoi('libre');
        return true;
      } catch (erreur) {
        console.warn(`Geste non envoyé : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
        setEnvoi('echec');
        return false;
      }
    },
    [compte, aMoi, garder],
  );

  const valeur = useMemo<EtatEnsemble>(() => {
    const gestes = aMoi?.gestes ?? [];
    return {
      aujourdhui,
      membres: aMoi?.membres ?? [],
      etat: etatDuJour(gestes, aujourdhui, compte ?? ''),
      lettre: lettreAProposer(gestes, aujourdhui, compte ?? ''),
      envoi,
      faire,
      actualiser: () => (compte ? rafraichir(compte) : Promise.resolve()),
    };
  }, [aMoi, aujourdhui, compte, envoi, faire, rafraichir]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useEnsemble(): EtatEnsemble {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error('useEnsemble doit être utilisé sous EnsembleProvider');
  return valeur;
}
