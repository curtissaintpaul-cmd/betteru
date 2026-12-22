// Bloc « Strava » de Profil : se connecter (bouton orange « Connect with Strava », charte Strava
// section 1.1) ou se déconnecter. Affiche le résultat quand on revient de la page Strava.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { connecterStrava, deconnecterStrava, stravaRelie } from '../donnees/strava';
import { messageRetourStrava } from '../regles/strava';
import { confirmer } from './confirmer';
import { Touchable } from './Touchable';

const ORANGE_STRAVA = '#FC5200';
const BORDURE = 'rgba(12,13,16,0.14)';

export function LienStrava() {
  const { strava } = useLocalSearchParams<{ strava?: string }>();
  const [relie, setRelie] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    const relire = () => stravaRelie().then(setRelie, () => setRelie(null));
    relire();
    // De retour du navigateur sans passer par le lien (onglet fermé à la main) : on relit.
    const abonnement = AppState.addEventListener('change', (etat) => etat === 'active' && relire());
    return () => abonnement.remove();
  }, [strava]);

  const connecter = async () => {
    setOccupe(true);
    setMessage(null);
    try {
      await connecterStrava();
    } catch {
      setMessage('Pas de réseau, ou le casier ne répond pas. Réessaie.');
    } finally {
      setOccupe(false);
    }
  };

  const deconnecter = async () => {
    if (!(await confirmer('Déconnecter Strava ?', 'BetterU ne lira plus tes courses. Le lien est effacé tout de suite.', 'Déconnecter'))) return;
    setOccupe(true);
    try {
      const revoque = await deconnecterStrava();
      setRelie(false);
      setMessage(revoque ? 'Strava est déconnecté.' : 'Strava est déconnecté ici. S’il apparaît encore dans tes applis Strava, retire BetterU là-bas.');
    } catch {
      setMessage('La déconnexion n’a pas abouti. Réessaie.');
    } finally {
      setOccupe(false);
    }
  };

  const affiche = message ?? messageRetourStrava(strava); // un geste ici l'emporte sur le retour de Strava
  if (relie === null && !affiche) return null; // hors ligne ou pas encore lu : rien plutôt qu'un faux état

  return (
    <View style={{ marginTop: 26 }}>
      <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux }]}>Strava</Text>
      {relie ? (
        <Touchable libelle="Déconnecter Strava" onPress={deconnecter} desactive={occupe} style={[styles.bouton, { borderColor: BORDURE }]}>
          <Text style={[styleTexte(17, true), { color: THEME.texteDoux }]}>Déconnecter Strava</Text>
        </Touchable>
      ) : (
        <>
          <Text style={[styleTexte(15), { color: THEME.texte, marginTop: 10 }]}>
            BetterU lira tes courses pour cocher celles du programme. Ton groupe n’en voit rien.
          </Text>
          {/* shortcut: bouton redessiné en code (orange, 48 px, texte officiel) ; avant l'examen de Strava
              (plus de 10 comptes), prendre l'image officielle de la charte. */}
          <Touchable libelle="Connect with Strava" onPress={connecter} desactive={occupe} style={[styles.strava, occupe && { opacity: 0.5 }]}>
            <Text style={[styleTexte(16, true), { color: '#FFFFFF' }]}>Connect with Strava</Text>
          </Touchable>
        </>
      )}
      {affiche && <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 10 }]}>{affiche}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  strava: { height: 48, borderRadius: 6, backgroundColor: ORANGE_STRAVA, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  bouton: { height: 56, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
});
