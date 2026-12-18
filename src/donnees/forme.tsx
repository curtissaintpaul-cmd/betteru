// La forme du jour sur l'iPhone (PRD, section 4), et la séance adaptée qui en découle.
//
// - Facultative : sans elle, la séance du programme telle quelle, avec la mention « forme non
//   renseignée ».
// - Privée : rangée dans la poche, puis envoyée au casier (table « formes_du_jour », lue par son seul
//   propriétaire et par la préparation du dimanche). Jamais dans la vitrine Duo.
// - Elle ne vaut que pour aujourd'hui : une séance d'un autre jour reste complète.
//
// useSeanceDuJour(id) est le seul chemin par lequel un écran obtient « sa » séance : l'écran de
// séance, la note d'un exercice et la fin de séance voient donc exactement la même version.
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { aNoter, estBlocDeTravail } from '../regles/charges';
import { adapterSeance, type Adaptation, type FormeDuJour } from '../regles/forme';
import { enVersion, recuperationDe } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { useBibliotheque } from './bibliotheque';
import { cleBrouillon, useBrouillon } from './brouillon';
import { useEtat } from './etat';
import { lireForme, rangerForme } from './poche';
import { useProgramme } from './programme';
import { trouverSeance, type Seance } from './seances';
import { synchroniser } from './synchro';

export type NouvelleForme = Omit<FormeDuJour, 'id' | 'jour' | 'noteeLe'>;

type EtatForme = {
  jour: string;
  forme: FormeDuJour | null; // celle d'aujourd'hui, la plus récente
  enregistrer: (f: NouvelleForme) => Promise<void>;
};

const Contexte = createContext<EtatForme | null>(null);

export function FormeProvider({ children }: { children: ReactNode }) {
  const { compte } = useEtat();
  const [jour, setJour] = useState(() => jourLocal(new Date()));
  const [gardee, setGardee] = useState<{ compte: string; jour: string; forme: FormeDuJour | null } | null>(null);

  // Le jour change à minuit, ou quand on revient dans l'app le lendemain.
  useEffect(() => {
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') setJour(jourLocal(new Date()));
    });
    return () => abonnement.remove();
  }, []);

  useEffect(() => {
    if (!compte) return;
    let actif = true;
    lireForme(compte, jour)
      .then((forme) => actif && setGardee({ compte, jour, forme }))
      .catch((erreur: unknown) => console.warn(`Forme du jour illisible : ${String(erreur)}`));
    return () => {
      actif = false;
    };
  }, [compte, jour]);

  const enregistrer = useCallback(
    async (f: NouvelleForme) => {
      if (!compte) return;
      const aujourdhui = jourLocal(new Date());
      const forme: FormeDuJour = { ...f, zone: f.gene ? f.zone : null, id: Crypto.randomUUID(), jour: aujourdhui, noteeLe: new Date().toISOString() };
      await rangerForme(compte, forme); // d'abord sur l'iPhone
      setJour(aujourdhui);
      setGardee({ compte, jour: aujourdhui, forme });
      synchroniser(compte).catch((erreur: unknown) => console.warn(`Forme du jour non envoyée : ${String(erreur)}`));
    },
    [compte],
  );

  const valeur = useMemo<EtatForme>(
    () => ({ jour, forme: gardee && gardee.compte === compte && gardee.jour === jour ? gardee.forme : null, enregistrer }),
    [jour, gardee, compte, enregistrer],
  );
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useForme(): EtatForme {
  const valeur = useContext(Contexte);
  if (!valeur) throw new Error('useForme() hors de FormeProvider');
  return valeur;
}

export type SeanceDuJour = {
  seance: Seance | undefined; // la version à faire (complète si rien ne l'adapte)
  complete: Seance | undefined; // celle du programme, dans la version choisie (bureau ou salle)
  adaptation: Adaptation | null; // null : pas aujourd'hui, ou séance d'exemple
  aujourdhui: boolean;
};

export function useSeanceDuJour(id: string | undefined): SeanceDuJour {
  const { programme } = useProgramme();
  const bibliotheque = useBibliotheque();
  const { forme, jour } = useForme();
  const { compte } = useEtat();
  // Version bureau ou salle (Curtis, 18/12) : choisie dans la séance, gardée dans son brouillon.
  const [brouillon] = useBrouillon(compte && id ? cleBrouillon(compte, id, jour) : null);
  const bureau = brouillon.bureau;
  return useMemo(() => {
    const trouvee = trouverSeance(id, programme);
    const complete = trouvee && enVersion(trouvee, bureau);
    const aujourdhui = complete !== undefined && !complete.exemple && complete.jour === jour;
    if (!complete || !aujourdhui) return { seance: complete, complete, adaptation: null, aujourdhui };
    const fiche = (numero: number) => {
      const e = bibliotheque.trouver(numero);
      return e ? { famille: e.famille, muscles: e.fiche.muscles.liste } : undefined;
    };
    const adaptation = adapterSeance(complete, forme, {
      recuperation: recuperationDe(programme, jour),
      fiche,
      estBlocDeTravail,
      aNoter: (ex, bloc) => aNoter(ex, bloc, ex.numero === null ? undefined : bibliotheque.trouver(ex.numero)?.famille),
    });
    // Repos conseillé sans récupération prévue : on garde la séance sous la main, au cas où.
    const seance = adaptation.seance ? { ...adaptation.seance, exemple: false } : complete;
    return { seance, complete, adaptation, aujourdhui };
  }, [id, programme, bibliotheque, forme, jour, bureau]);
}
