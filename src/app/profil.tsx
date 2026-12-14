// Feuille Profil (PRD, section 10 : « Profil en rond en haut »), ouverte en touchant sa photo sur
// Aujourd'hui. Pour l'instant : le rappel du matin (marche/arrêt, heure au quart d'heure) et
// « Changer de profil ». Les réglages restent sur cet iPhone.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Alert, Image, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATARS } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { useProgramme } from '../donnees/programme';
import { supabase } from '../donnees/supabase';
import { useRappel } from '../donnees/rappel';
import { jourEnClair } from '../regles/programme';
import { decaler, heureEnClair, PAS_MINUTES, rappelsAPlanifier } from '../regles/rappel';
import { jourLocal } from '../regles/validation';
import { Touchable } from '../ui/Touchable';

const BORDURE = 'rgba(12,13,16,0.14)';

export default function FeuilleProfil() {
  const marges = useSafeAreaInsets();
  const { profil, moi } = useEtat();
  const { programme } = useProgramme();
  const { reglage, autorisation, changer } = useRappel();

  const maintenant = new Date();
  const prochain = rappelsAPlanifier(programme, maintenant, { ...reglage, actif: true })[0];
  const etat = (() => {
    if (!reglage.actif) return 'Rappel coupé.';
    if (autorisation === 'refusee') return 'Les notifications sont coupées pour Expo Go : Réglages de l’iPhone › Expo Go › Notifications.';
    if (autorisation === 'indisponible') return 'Les rappels arrivent sur l’iPhone (pas sur ce navigateur).';
    if (!prochain) return 'Aucun open gym prévu dans les 14 prochains jours.';
    const jour = jourLocal(prochain.date);
    return `Prochain rappel : ${jourEnClair(jour, jourLocal(maintenant)).toLowerCase()} à ${heureEnClair(reglage)}.`;
  })();

  const ajuster = (pas: number) => {
    Haptics.selectionAsync();
    void changer(decaler(reglage, pas));
  };

  // Le parcours des proches, en essai sur le compte du duo : rien n'est envoyé ni gardé (voir bienvenue.tsx).
  const essayerAccueil = () => {
    if (router.canDismiss()) router.dismissAll();
    router.push('/bienvenue?essai=1');
  };

  // Un téléphone = un compte. Le duo revient par « J'ai déjà un compte » avec son code ; un proche
  // n'a pas encore de code perso : en partant, il perd ce compte.
  const seDeconnecter = () => {
    const partir = async () => {
      await supabase.auth.signOut();
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    };
    if (profil) return void partir();
    Alert.alert('Quitter ce compte ?', 'Tu n’as pas encore de code perso : tu ne pourras pas revenir sur ce compte.', [
      { text: 'Rester', style: 'cancel' },
      { text: 'Quitter', style: 'destructive', onPress: () => void partir() },
    ]);
  };

  const changerDeProfil = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  return (
    <View style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
      <View style={styles.ligne}>
        {profil && <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: THEME.bordure }]} />}
        <Text style={[styleTitre(30), { color: THEME.texte, flex: 1 }]}>{moi?.prenom || 'Profil'}</Text>
      </View>

      <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, marginTop: 26 }]}>Rappel du matin</Text>
      <View style={[styles.ligne, { marginTop: 10 }]}>
        <Text style={[styleTexte(16), { color: THEME.texte, flex: 1 }]}>Les jours d’open gym, avec la séance du jour</Text>
        <Switch
          value={reglage.actif}
          onValueChange={(actif) => {
            Haptics.selectionAsync();
            void changer({ ...reglage, actif });
          }}
          trackColor={{ true: THEME.accent, false: BORDURE }}
          accessibilityLabel="Rappel du matin"
        />
      </View>

      <View style={[styles.heure, { opacity: reglage.actif ? 1 : 0.35 }]} pointerEvents={reglage.actif ? 'auto' : 'none'}>
        <Touchable libelle={`${PAS_MINUTES} minutes plus tôt`} onPress={() => ajuster(-PAS_MINUTES)} style={[styles.pas, { borderColor: BORDURE }]}>
          <Text style={[styleTitre(26), { color: THEME.texte }]}>−</Text>
        </Touchable>
        <Text style={[styleTitre(34), { color: THEME.texte, flex: 1, textAlign: 'center' }]} accessibilityLabel={`Rappel à ${heureEnClair(reglage)}`}>
          {heureEnClair(reglage)}
        </Text>
        <Touchable libelle={`${PAS_MINUTES} minutes plus tard`} onPress={() => ajuster(PAS_MINUTES)} style={[styles.pas, { borderColor: BORDURE }]}>
          <Text style={[styleTitre(26), { color: THEME.texte }]}>+</Text>
        </Touchable>
      </View>
      <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 10 }]}>{etat}</Text>

      {profil && (
        <>
          <Touchable libelle="Essayer l’accueil des proches" onPress={essayerAccueil} style={[styles.bouton, { borderColor: BORDURE }]}>
            <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Essayer l’accueil des proches</Text>
          </Touchable>
          <Touchable libelle="Changer de profil" onPress={changerDeProfil} style={[styles.bouton, { borderColor: BORDURE }]}>
            <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Changer de profil</Text>
          </Touchable>
        </>
      )}

      <Touchable libelle="Se déconnecter" onPress={seDeconnecter} style={[styles.bouton, { borderColor: BORDURE }]}>
        <Text style={[styleTexte(17, true), { color: THEME.texteDoux }]}>Se déconnecter</Text>
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 28 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, borderWidth: 1 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  heure: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  pas: { width: 56, height: 56, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  bouton: { height: 56, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
