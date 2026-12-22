// Ligne « Strava » de Profil : se connecter (bouton orange « Connect with Strava », charte Strava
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
    <View style={styles.bloc}>
      <View style={styles.ligne}>
        <View style={{ flex: 1 }}>
          <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{relie ? 'Strava est relié' : 'Strava'}</Text>
          <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{relie ? 'Tes courses se cochent toutes seules' : 'Coche tes courses tout seul'}</Text>
        </View>
        {relie ? (
          <Touchable libelle="Déconnecter Strava" onPress={deconnecter} desactive={occupe} style={[styles.bouton, occupe && { opacity: 0.5 }]}>
            <Text style={[styleTexte(15, true), { color: THEME.texte }]}>Déconnecter</Text>
          </Touchable>
        ) : (
          /* shortcut: bouton redessiné en code (orange, 48 px, texte officiel) ; avant l'examen de Strava
             (plus de 10 comptes), prendre l'image officielle de la charte. */
          <Touchable libelle="Connect with Strava" onPress={connecter} desactive={occupe} style={[styles.bouton, styles.strava, occupe && { opacity: 0.5 }]}>
            <Text style={[styleTexte(14, true), { color: '#FFFFFF' }]}>Connect with Strava</Text>
          </Touchable>
        )}
      </View>
      {!relie && <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 8 }]}>BetterU lit tes courses, ton groupe n’en voit rien.</Text>}
      {affiche && <Text style={[styleTexte(14, true), { color: THEME.texte, marginTop: 8 }]}>{affiche}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(12,13,16,0.12)' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bouton: { height: 48, borderRadius: 24, backgroundColor: THEME.fond, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  strava: { borderRadius: 12, backgroundColor: ORANGE_STRAVA },
});
