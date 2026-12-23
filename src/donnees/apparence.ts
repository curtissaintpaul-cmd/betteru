// Clair, sombre, ou comme l'iPhone (23/12) : un choix gardé sur cet iPhone, le même pour tous ses comptes.
import { useEffect, useState } from 'react';
import { Appearance, Platform } from 'react-native';

import { effacerReglage, lireReglage, rangerReglage } from './poche';

export type Apparence = 'auto' | 'light' | 'dark';
const CLE = 'apparence';
let toujoursClair = false; // une page qui n'existe qu'en clair est ouverte

// Un navigateur n'a pas ce réglage (l'appel arrêtait l'app, vu le 23/12) : la version web reste claire.
const appliquer = (a: Apparence): void => {
  if (Platform.OS !== 'web') Appearance.setColorScheme(a);
};

async function lire(): Promise<Apparence> {
  const garde = await lireReglage(CLE).catch(() => null);
  return garde === 'light' || garde === 'dark' ? garde : 'auto';
}

export async function retrouverApparence(): Promise<void> {
  const choix = await lire();
  if (!toujoursClair) appliquer(choix);
}

// Le parcours d'accueil : son film et ses statues sont faits pour un fond clair.
export function useToujoursClair(): void {
  useEffect(() => {
    toujoursClair = true;
    appliquer('light');
    return () => {
      toujoursClair = false;
      void retrouverApparence();
    };
  }, []);
}

export function useApparence(): [Apparence | undefined, (a: Apparence) => void] {
  const [apparence, setApparence] = useState<Apparence>();
  useEffect(() => {
    void lire().then(setApparence);
  }, []);
  return [
    apparence,
    (a) => {
      setApparence(a);
      appliquer(a);
      void (a === 'auto' ? effacerReglage(CLE) : rangerReglage(CLE, a)).catch(() => undefined);
    },
  ];
}
