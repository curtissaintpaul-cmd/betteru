// Une couleur de jour et sa couleur de nuit en une seule : sur l'iPhone, le système choisit lui-même la bonne.
// Un navigateur ne connaît pas ces couleurs : voir double.web.ts.
import { Appearance, DynamicColorIOS, Platform, useColorScheme, type ColorValue } from 'react-native';

export type Apparence = 'auto' | 'light' | 'dark';

export const double = (jour: string, nuit: string): ColorValue => (Platform.OS === 'ios' ? DynamicColorIOS({ light: jour, dark: nuit }) : jour);
export const useNuit = (): boolean => useColorScheme() === 'dark';
export const appliquerApparence = (a: Apparence): void => Appearance.setColorScheme(a);
