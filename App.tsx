// App.tsx = la « porte d'entrée » de l'app.
// Pendant la marche 1A, elle affiche les maquettes à comparer (couleurs, polices, photo).
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Maquettes } from './src/maquettes/Maquettes';

export default function App() {
  return (
    <SafeAreaProvider>
      <Maquettes />
    </SafeAreaProvider>
  );
}
