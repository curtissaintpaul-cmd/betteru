// Pochoir : n'affiche ses enfants qu'aux endroits où `maskElement` est opaque.
// Les types livrés avec la bibliothèque ne suivent pas encore React 19 : on les redonne ici.
import MaskedViewNatif from '@react-native-masked-view/masked-view';
import type { ComponentType, ReactElement } from 'react';
import type { ViewProps } from 'react-native';

export type MasqueProps = ViewProps & { maskElement: ReactElement };

export const Masque = MaskedViewNatif as unknown as ComponentType<MasqueProps>;
