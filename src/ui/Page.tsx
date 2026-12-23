// Comment une page arrive à l'écran. Dans l'app iPhone, iOS s'en charge (les options d'Expo Router suffisent) ; un
// navigateur ne connaît ni les feuilles qui montent ni les fondus : voir Page.web.tsx.
import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';

export type OptionsPage = Exclude<ComponentProps<typeof Stack.Screen>['options'], undefined | ((...a: never[]) => unknown)>;
export type Genre =
  | 'feuille' // monte du bas et s'arrête sous l'heure ; se referme en la tirant vers le bas
  | 'petite' // la même, à la hauteur de son contenu
  | 'cote' // arrive de la droite
  | 'bas' // monte du bas, plein écran
  | 'fondu';

export const page = (_genre: Genre, options: OptionsPage = {}): OptionsPage => options;
export const disposition: ComponentProps<typeof Stack>['screenLayout'] = undefined;
