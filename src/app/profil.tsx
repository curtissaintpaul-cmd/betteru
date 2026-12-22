// Feuille Profil (PRD, section 10 : « Profil en rond en haut »), ouverte en touchant sa photo sur
// Aujourd'hui : le portrait (gardé au casier, vu du groupe), le rappel du matin (marche/arrêt, heure au
// quart d'heure, gardé sur cet iPhone) et « Changer de profil ».
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Switch, Text, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AVATARS, imageDeMoi, PORTRAITS, portraitParDefaut, type Portrait } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { useProgramme } from '../donnees/programme';
import { supabase } from '../donnees/supabase';
import { useRappel } from '../donnees/rappel';
import { jourEnClair } from '../regles/programme';
import { decaler, heureEnClair, PAS_MINUTES, rappelsAPlanifier } from '../regles/rappel';
import { jourLocal } from '../regles/validation';
import { LienStrava } from '../ui/LienStrava';
import { Touchable } from '../ui/Touchable';

const BORDURE = 'rgba(12,13,16,0.14)';

export default function FeuilleProfil() {
  const marges = useSafeAreaInsets();
  const { profil, moi, choisirPortrait } = useEtat();
  const [choix, setChoix] = useState<Portrait | null | undefined>(undefined); // affiché tout de suite, avant la réponse du casier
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

  // Le duo garde son avatar dessiné par défaut (null) ; un proche a par défaut le portrait de son sport.
  const portraitActuel = choix !== undefined ? choix : (moi?.portrait ?? (profil || !moi ? null : portraitParDefaut(moi.sport, moi.sexe)));
  const autreSexe = moi?.sexe === 'femme' ? 'homme' : 'femme';
  const portraits = (Object.keys(PORTRAITS) as Portrait[]).sort((a, b) => Number(a.endsWith(autreSexe)) - Number(b.endsWith(autreSexe)));
  const choisir = async (portrait: Portrait | null) => {
    if (portrait === portraitActuel) return;
    setChoix(portrait);
    try {
      await choisirPortrait(portrait);
    } catch {
      setChoix(undefined);
      Alert.alert('Portrait non changé', 'Le casier ne répond pas. Vérifie le réseau et réessaie.');
    }
  };

  const changerDeProfil = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  return (
    // collapsable : sans lui, la feuille prend la rangée de portraits pour son contenu et la colle en haut
    <View collapsable={false} style={[styles.feuille, { paddingBottom: marges.bottom + 16 }]}>
      <View style={styles.ligne}>
        {moi && <Image source={imageDeMoi(profil, { ...moi, portrait: portraitActuel })} style={[styles.avatar, { borderColor: THEME.bordure }]} />}
        <Text style={[styleTitre(30), { color: THEME.texte, flex: 1 }]}>{moi?.prenom || 'Profil'}</Text>
      </View>

      {moi && (
        <>
          <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, marginTop: 26 }]}>Portrait</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.portraits} contentContainerStyle={styles.rangee}>
            {profil && <Vignette image={AVATARS[profil]} libelle="Ton avatar" choisi={portraitActuel === null} onPress={() => void choisir(null)} />}
            {portraits.map((p) => (
              <Vignette key={p} image={PORTRAITS[p]} libelle={`Portrait ${p.replace('-', ' ')}`} choisi={portraitActuel === p} onPress={() => void choisir(p)} />
            ))}
          </ScrollView>
          <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 8 }]}>Ton groupe voit ce portrait.</Text>
        </>
      )}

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

      <LienStrava />

      <Touchable libelle="Se déconnecter" onPress={seDeconnecter} style={[styles.bouton, { borderColor: BORDURE }]}>
        <Text style={[styleTexte(17, true), { color: THEME.texteDoux }]}>Se déconnecter</Text>
      </Touchable>
    </View>
  );
}

function Vignette({ image, libelle, choisi, onPress }: { image: ImageSourcePropType; libelle: string; choisi: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress} choisi={choisi} style={[styles.vignette, { borderColor: choisi ? THEME.accent : 'transparent' }]}>
      <Image source={image} style={styles.vignetteImage} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 28 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, borderWidth: 1 },
  portraits: { marginTop: 10, marginHorizontal: -24 },
  rangee: { gap: 10, paddingHorizontal: 24 },
  vignette: { width: 70, height: 70, borderRadius: 35, borderWidth: 2.5, padding: 3 },
  vignetteImage: { width: '100%', height: '100%', borderRadius: 30 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  heure: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  pas: { width: 56, height: 56, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  bouton: { height: 56, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
