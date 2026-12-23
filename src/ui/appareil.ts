// L'app parle de « cet iPhone ». La version web s'ouvre aussi sur Android : elle dit « ce téléphone ».
// Dans l'app iPhone, le texte passe sans changement.
import { Platform } from 'react-native';

import { enTelephone } from '../regles/appareil';

export const surAppareil = (texte: string): string => (Platform.OS === 'web' ? enTelephone(texte) : texte);
