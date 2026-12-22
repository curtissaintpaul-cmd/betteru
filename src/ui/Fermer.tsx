// La croix de verre des pages qui montent, toujours au même endroit : en haut à droite.
import { StyleSheet } from 'react-native';

import { THEME } from '../apparence/themes';
import { Icone } from './Icone';
import { Touchable } from './Touchable';
import { Verre } from './Verre';

export function Fermer({ onPress, libelle = 'Fermer' }: { onPress: () => void; libelle?: string }) {
  return (
    <Touchable libelle={libelle} onPress={onPress}>
      <Verre theme={THEME} rayon={22} style={styles.rond}>
        <Icone nom="x" couleur={THEME.texte} taille={20} epaisseur={2.2} />
      </Verre>
    </Touchable>
  );
}

const styles = StyleSheet.create({ rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } });
