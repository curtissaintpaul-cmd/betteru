// Petite question avant un geste qui touche les autres (fenêtre native de l'iPhone).
// Sur le web, Alert de React Native ne fait rien : on passe par la boîte du navigateur.
import { Alert, Platform } from 'react-native';

export function confirmer(titre: string, message: string, oui: string, non = 'Annuler'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${titre}\n\n${message}`) ?? true);
  return new Promise((resoudre) => {
    Alert.alert(
      titre,
      message,
      [
        { text: non, style: 'cancel', onPress: () => resoudre(false) },
        { text: oui, style: 'destructive', onPress: () => resoudre(true) },
      ],
      { cancelable: true, onDismiss: () => resoudre(false) },
    );
  });
}

// Une information, avec un seul bouton « OK ».
export function prevenir(titre: string, message: string): void {
  if (Platform.OS === 'web') globalThis.alert?.(`${titre}\n\n${message}`);
  else Alert.alert(titre, message);
}
