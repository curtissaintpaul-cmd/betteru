// État partagé de l'app pendant le prototype : le profil choisi et les séances validées.
//
// Prototype : tout reste en mémoire et s'efface quand on ferme l'app. L'enregistrement
// durable (et le partage entre les deux iPhone) arrive en 1B avec le casier commun.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Profil } from '../apparence/images';
import type { Validation } from '../regles/validation';

type Etat = {
  profil: Profil;
  choisirProfil: (profil: Profil) => void;
  validations: readonly Validation[];
  ajouterValidation: (validation: Validation) => void;
};

const EtatContexte = createContext<Etat | null>(null);

export function EtatProvider({ children }: { children: ReactNode }) {
  const [profil, choisirProfil] = useState<Profil>('Curtis');
  // Les validations sont rangées par profil : chacun ne voit que les siennes.
  const [parProfil, setParProfil] = useState<Record<Profil, readonly Validation[]>>({ Curtis: [], Malaurie: [] });

  const valeur = useMemo<Etat>(
    () => ({
      profil,
      choisirProfil,
      validations: parProfil[profil],
      ajouterValidation: (validation) =>
        setParProfil((avant) => ({ ...avant, [profil]: [...avant[profil], validation] })),
    }),
    [profil, parProfil],
  );

  return <EtatContexte.Provider value={valeur}>{children}</EtatContexte.Provider>;
}

export function useEtat(): Etat {
  const etat = useContext(EtatContexte);
  if (!etat) throw new Error('useEtat doit être utilisé sous EtatProvider');
  return etat;
}
