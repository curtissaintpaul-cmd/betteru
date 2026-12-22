// Pochoir : n'affiche ses enfants qu'aux endroits où `maskElement` est opaque.
// Les types livrés avec la bibliothèque ne suivent pas encore React 19 : on les redonne ici.
//
// Sur le web, la bibliothèque ne découpe rien : elle dessine le pochoir lui-même, en noir (carré noir
// à la place de la photo d'accueil, liseré noir autour des cartes, vus le 22/12). Le navigateur sait
// découper tout seul : `masqueWeb` lui donne la même forme en CSS. Sans effet sur l'iPhone.
import MaskedViewNatif from '@react-native-masked-view/masked-view';
import { createElement, type ComponentType, type ReactElement } from 'react';
import { Platform, View, type ViewProps, type ViewStyle } from 'react-native';

export type MasqueProps = ViewProps & { maskElement: ReactElement; masqueWeb: Record<string, string | number> };

function MasqueWeb({ maskElement: _pochoir, masqueWeb, style, ...reste }: MasqueProps) {
  return createElement(View, { ...reste, style: [style, masqueWeb as ViewStyle] });
}

function MasqueNatif({ masqueWeb: _css, ...reste }: MasqueProps) {
  return createElement(MaskedViewNatif as unknown as ComponentType<Omit<MasqueProps, 'masqueWeb'>>, reste);
}

export const Masque: ComponentType<MasqueProps> = Platform.OS === 'web' ? MasqueWeb : MasqueNatif;
