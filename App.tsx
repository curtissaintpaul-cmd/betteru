// App.tsx = la "porte d'entrée" de l'app : le premier écran que tu vois.
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';

// Les deux profils. Plus tard, chacun aura son programme et ses objectifs.
const PROFILS = [
  { nom: 'Curtis', objectif: 'Se muscler pour la course' },
  { nom: 'Malaurie', objectif: 'Perdre du poids et se renforcer' },
];

export default function App() {
  // "useState" = la mémoire de l'écran. Ici : quel profil est choisi (aucun au départ).
  const [choisi, setChoisi] = useState<string | null>(null);

  return (
    <View style={styles.page}>
      <Text style={styles.titre}>BetterU</Text>
      <Text style={styles.sousTitre}>Qui s'entraîne aujourd'hui ?</Text>

      {PROFILS.map((p) => (
        <Pressable
          key={p.nom}
          style={[styles.carte, choisi === p.nom && styles.carteActive]}
          onPress={() => setChoisi(p.nom)} // quand on touche : on retient le profil
        >
          <Text style={styles.nom}>{p.nom}</Text>
          <Text style={styles.objectif}>{p.objectif}</Text>
        </Pressable>
      ))}

      {choisi && <Text style={styles.message}>Salut {choisi} ! L'app est bien branchée ✅</Text>}
      <StatusBar style="light" />
    </View>
  );
}

// Le style = la décoration (couleurs, tailles, espaces). Tu pourras tout changer ici.
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#111827', padding: 24, justifyContent: 'center' },
  titre: { color: '#fff', fontSize: 40, fontWeight: '800' },
  sousTitre: { color: '#9CA3AF', fontSize: 18, marginBottom: 24 },
  carte: { backgroundColor: '#1F2937', borderRadius: 16, padding: 20, marginBottom: 12, borderWidth: 2, borderColor: 'transparent' },
  carteActive: { borderColor: '#34D399' },
  nom: { color: '#fff', fontSize: 22, fontWeight: '700' },
  objectif: { color: '#9CA3AF', marginTop: 4 },
  message: { color: '#34D399', fontSize: 18, marginTop: 20, textAlign: 'center' },
});
