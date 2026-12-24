// L'équipe et ses places (maquette validée le 23/12) : son nom, que chacun peut changer, qui est là, et le code à donner.
// Le code n'est donné qu'à la personne qui a créé l'équipe (casier, code_equipe).
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { visageDe } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { encre, THEME } from '../apparence/themes';
import { useEquipe } from '../donnees/equipe';
import { supabase } from '../donnees/supabase';
import { NOM_MAX, nomEnvoyable, PLACES } from '../regles/equipe';
import { Carte } from '../ui/Carte';
import { Fermer } from '../ui/Fermer';
import { Icone } from '../ui/Icone';
import { dire } from '../ui/MotBref';
import { Touchable } from '../ui/Touchable';

// La version web, jamais la page Snack : son bouton « Open with Expo Go » reste bloqué sur « Connecting… » (vu le 24/12).
const APP = 'https://betteru.curtissaintpaul.workers.dev';

export default function Inviter() {
  const marges = useSafeAreaInsets();
  const { equipe, renommer } = useEquipe();
  const [nom, setNom] = useState<string | null>(null); // null : pas touché
  const [code, setCode] = useState<{ statut: 'attente' | 'echec' } | { statut: 'lu'; code: string | null }>({ statut: 'attente' });
  const [essai, setEssai] = useState(0);
  const invite = equipe?.invite === true;
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/equipe'));

  useEffect(() => {
    if (!invite) return;
    let actif = true;
    void supabase.rpc('code_equipe').then(({ data, error }) => {
      if (!actif) return;
      if (error) console.warn(`Code d'équipe non reçu : ${error.message}`);
      setCode(error ? { statut: 'echec' } : { statut: 'lu', code: (data as string | null) ?? null });
    });
    return () => {
      actif = false;
    };
  }, [invite, essai]);

  if (!equipe) return <View style={{ flex: 1, backgroundColor: THEME.fond }}><View style={styles.croix}><Fermer onPress={fermer} /></View></View>;

  const libres = Math.max(0, PLACES - equipe.membres.length);
  const valeur = nom ?? equipe.nom;
  const changer = async () => {
    const propre = nomEnvoyable(valeur);
    if (!propre || propre === equipe.nom) return setNom(null);
    if (await renommer(propre)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      dire('Nom changé pour tout le monde');
    } else {
      dire('Pas de réseau : nom inchangé');
    }
    setNom(null);
  };
  const partager = (lu: string) =>
    Share.share({ message: `Viens dans mon équipe sur BetterU.\n\n1. Ouvre ce lien sur ton téléphone : ${APP}\n2. Suis le petit guide pour l’installer\n3. Ton code : ${lu}` }).catch((erreur: unknown) => console.warn(`Partage impossible : ${String(erreur)}`));

  return (
    <ScrollView
      style={{ backgroundColor: THEME.fond }}
      contentContainerStyle={[styles.page, { paddingBottom: marges.bottom + 20 }]}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.haut}>
        <Text accessibilityRole="header" style={[styleTitre(40), { color: THEME.texte, flex: 1 }]}>Ton équipe</Text>
        <Fermer onPress={fermer} />
      </View>

      <Carte style={styles.carte}>
        <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Son nom</Text>
        <TextInput
          value={valeur}
          onChangeText={setNom}
          onBlur={() => void changer()}
          maxLength={NOM_MAX}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          accessibilityLabel="Nom de l’équipe"
          style={[styleTitre(44), styles.nom]}
        />
        <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{NOM_MAX} lettres au plus. Tout le monde peut le changer.</Text>
      </Carte>

      <Carte style={styles.carte}>
        <View style={styles.places} accessible accessibilityLabel={`${equipe.membres.length} personnes, ${libres} places libres`}>
          {equipe.membres.map((m) => <Image key={m.id} source={visageDe(m)} style={styles.visage} />)}
          {Array.from({ length: libres }, (_, i) => <View key={i} style={[styles.visage, styles.libre]} />)}
        </View>
        <Text style={[styleTexte(16, true), styles.centre, { color: THEME.texte }]}>{libres === 0 ? 'L’équipe est au complet' : `Il reste ${libres} place${libres > 1 ? 's' : ''}`}</Text>
        {invite && libres > 0 && (
          <>
            {code.statut === 'attente' && <ActivityIndicator color={THEME.texteDoux} style={{ height: 76 }} />}
            {code.statut === 'lu' && code.code && (
              <>
                <Text selectable accessibilityLabel={`Code : ${code.code.split('').join(' ')}`} style={[styleTitre(56), styles.centre, styles.code]} numberOfLines={1} adjustsFontSizeToFit>{code.code}</Text>
                <Text style={[styleTexte(14), styles.centre, { color: THEME.texteDoux }]}>Ce code fait entrer dans l’app et dans l’équipe.</Text>
              </>
            )}
            {code.statut === 'echec' && (
              <Touchable libelle="Réessayer" onPress={() => { setCode({ statut: 'attente' }); setEssai(essai + 1); }}>
                <Text style={[styleTexte(15, true), styles.centre, { color: THEME.texte, paddingVertical: 24 }]}>Le code n’est pas arrivé. Touche pour réessayer.</Text>
              </Touchable>
            )}
          </>
        )}
        {!invite && libres > 0 && <Text style={[styleTexte(14), styles.centre, { color: THEME.texteDoux, marginTop: 4 }]}>Pour faire venir quelqu’un, demande le code à la personne qui a créé l’équipe.</Text>}
      </Carte>

      {invite && code.statut === 'lu' && code.code && (
        <Touchable libelle="Envoyer l’invitation" onPress={() => void partager(code.code!)} style={styles.bouton}>
          <Icone nom="share-2" couleur={THEME.surAccent} taille={22} />
          <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Envoyer l’invitation</Text>
        </Touchable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingTop: 20 },
  croix: { position: 'absolute', top: 16, right: 16 },
  haut: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 4 },
  carte: { marginTop: 14, padding: 20 },
  nom: { color: THEME.texte, padding: 0, marginVertical: 4 },
  places: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 16 },
  visage: { width: 48, height: 48, borderRadius: 24 },
  libre: { borderWidth: 2, borderStyle: 'dashed', borderColor: encre(0.2) },
  centre: { textAlign: 'center' },
  code: { color: THEME.texte, letterSpacing: 6, marginTop: 14, marginBottom: 2 },
  bouton: { flexDirection: 'row', gap: 10, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', marginTop: 18, backgroundColor: THEME.accent },
});
