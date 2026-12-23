// Le code personnel, dans la vitre de l'accueil (PRD, section 10 : « code personnel une seule fois »).
//
// Toucher un avatar transforme la vitre au lieu d'ouvrir un nouvel écran :
//   - première fois pour ce profil : « Choisis ton code », puis « Retape-le » (aucun moyen de le
//     retrouver s'il est oublié, d'où la confirmation) ;
//   - ensuite, ou pour le profil de l'autre : « Code de … ».
// Le code tapé n'est jamais gardé : il part au casier, qui n'en garde qu'une empreinte.
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AVATARS, type Profil } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { encre, THEME } from '../apparence/themes';
import { profilsAvecCode } from '../donnees/comptes';
import { useEtat } from '../donnees/etat';
import { codeValide, LONGUEUR_MAX, nettoyerSaisie } from '../regles/code';
import { COURBE, DUREE } from './mouvement';
import { Touchable } from './Touchable';
import { surAppareil } from './appareil';

// Simple fondu : la vitre change de contenu sur place (un glissement en plus la faisait sauter).
const FONDU = FadeIn.duration(DUREE.normale).easing(COURBE);

type Etape = 'verification' | 'hors-ligne' | 'choisir' | 'confirmer' | 'taper';

type Props = { profil: Profil; onEntre: () => void; onAnnuler: () => void };

export function PanneauCode({ profil, onEntre, onAnnuler }: Props) {
  const { entrer } = useEtat();
  const [etape, setEtape] = useState<Etape>('verification');
  const [saisie, setSaisie] = useState('');
  const [premier, setPremier] = useState(''); // le code choisi, gardé le temps de le retaper
  const [message, setMessage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const [essai, setEssai] = useState(0); // « Réessayer » relance la vérification

  // Ce profil a-t-il déjà son code ? (il faut le réseau pour le savoir)
  useEffect(() => {
    let actif = true;
    profilsAvecCode().then((avecCode) => {
      if (!actif) return;
      if (!avecCode) setEtape('hors-ligne');
      else setEtape(avecCode.includes(profil) ? 'taper' : 'choisir');
    });
    return () => {
      actif = false;
    };
  }, [profil, essai]);

  const reessayer = () => {
    setEtape('verification');
    setMessage(null);
    setEssai((n) => n + 1);
  };

  const pret = codeValide(saisie) && !envoi;

  const valider = async () => {
    if (!pret) return;
    setMessage(null);

    if (etape === 'choisir') {
      setPremier(saisie);
      setSaisie('');
      setEtape('confirmer');
      return;
    }
    if (etape === 'confirmer' && saisie !== premier) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPremier('');
      setSaisie('');
      setEtape('choisir');
      setMessage('Les deux codes sont différents. Recommence.');
      return;
    }

    setEnvoi(true);
    const resultat = await entrer(profil, saisie, etape === 'confirmer');
    setEnvoi(false);

    if (resultat.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSaisie('');
      setPremier('');
      onEntre();
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    switch (resultat.probleme) {
      case 'code-incorrect':
        setSaisie('');
        setMessage('Ce n’est pas le bon code.');
        break;
      case 'deja-un-code':
        setSaisie('');
        setPremier('');
        setEtape('taper');
        setMessage(`${profil} a déjà un code : tape-le.`);
        break;
      case 'reseau':
        setMessage(surAppareil('Pas de réseau. Réessaie quand l’iPhone est connecté.'));
        break;
      case 'trop-d-essais':
        setMessage('Trop d’essais d’affilée. Attends quelques minutes.');
        break;
      default:
        setMessage('Le casier n’a pas répondu comme prévu. Réessaie dans un instant.');
    }
  };

  const textes = TEXTES[etape](profil);
  const saisieVisible = etape === 'choisir' || etape === 'confirmer' || etape === 'taper';

  return (
    <View>
      <Animated.View entering={FONDU} style={styles.entete}>
        <Image source={AVATARS[profil]} style={[styles.avatar, { borderColor: THEME.bordure }]} />
        <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{profil}</Text>
      </Animated.View>

      {/* À chaque étape, le nouveau titre apparaît en fondu */}
      <Animated.View key={etape} entering={FONDU}>
        <Text style={[styleTitre(36), { color: THEME.texte, marginTop: 18 }]}>{textes.titre}</Text>
        <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>{textes.aide}</Text>
      </Animated.View>

      {etape === 'verification' && (
        <View style={styles.attente}>
          <ActivityIndicator color={THEME.texte} />
        </View>
      )}

      {saisieVisible && (
        <Animated.View entering={FONDU}>
          <TextInput
            key={etape} // un champ neuf (et le clavier) à chaque étape
            accessibilityLabel={textes.titre}
            value={saisie}
            onChangeText={(texte) => {
              setSaisie(nettoyerSaisie(texte));
              if (message) setMessage(null);
            }}
            onSubmitEditing={valider}
            autoFocus
            secureTextEntry
            keyboardType="number-pad"
            textContentType="none"
            autoComplete="off"
            maxLength={LONGUEUR_MAX}
            editable={!envoi}
            placeholder="••••••"
            placeholderTextColor={encre(0.25)}
            style={[styleTitre(30), styles.champ, { color: THEME.texte, borderColor: THEME.bordure }]}
          />
        </Animated.View>
      )}

      {message && (
        <Animated.Text entering={FadeIn.duration(DUREE.normale)} style={[styleTexte(14, true), styles.message, { color: THEME.texte }]}>
          {message}
        </Animated.Text>
      )}

      <View>
        {etape === 'hors-ligne' ? (
          <Touchable libelle="Réessayer" onPress={reessayer} style={[styles.bouton, { backgroundColor: THEME.accent }]}>
            <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>Réessayer</Text>
          </Touchable>
        ) : (
          saisieVisible && (
            <Touchable
              libelle={textes.bouton}
              desactive={!pret}
              onPress={valider}
              style={[styles.bouton, { backgroundColor: THEME.accent, opacity: pret ? 1 : 0.35 }]}
            >
              {envoi ? (
                <ActivityIndicator color={THEME.surAccent} />
              ) : (
                <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>{textes.bouton}</Text>
              )}
            </Touchable>
          )
        )}

        <Touchable libelle="Changer de profil" onPress={onAnnuler} style={styles.lien}>
          <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Changer de profil</Text>
        </Touchable>
      </View>
    </View>
  );
}

const TEXTES: Record<Etape, (profil: Profil) => { titre: string; aide: string; bouton: string }> = {
  verification: (profil) => ({ titre: profil, aide: 'Un instant…', bouton: '' }),
  'hors-ligne': () => ({
    titre: 'Pas de réseau',
    aide: surAppareil('Il en faut pour taper un code la première fois sur cet iPhone.'),
    bouton: 'Réessayer',
  }),
  choisir: () => ({
    titre: 'Choisis ton code',
    aide: surAppareil('6 chiffres ou plus. Tu ne le taperas qu’une fois sur cet iPhone.'),
    bouton: 'Continuer',
  }),
  confirmer: () => ({
    titre: 'Retape-le',
    aide: 'Garde-le bien : personne ne pourra le retrouver.',
    bouton: 'C’est mon code',
  }),
  taper: (profil) => ({
    titre: `Code de ${profil}`,
    aide: surAppareil('Une seule fois sur cet iPhone, ensuite il s’en souvient.'),
    bouton: 'Entrer',
  }),
};

const styles = StyleSheet.create({
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 2 },
  attente: { height: 64, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  champ: {
    marginTop: 22,
    height: 64,
    borderRadius: 18,
    borderWidth: 1.5,
    backgroundColor: THEME.champ,
    textAlign: 'center',
    letterSpacing: 8,
  },
  message: { marginTop: 12 },
  bouton: { height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  lien: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
