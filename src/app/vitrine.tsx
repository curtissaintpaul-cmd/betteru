// Ma vitrine (maquette validée le 23/12) : les douze statues, posées sur des tablettes. Celles qui restent à gagner se
// remplissent de menthe à chaque séance. Ouverte depuis l'onglet Équipe.
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME, useNuit } from '../apparence/themes';
import { useEquipe } from '../donnees/equipe';
import { useEtat } from '../donnees/etat';
import { resteEnClair, STATUES } from '../regles/statues';
import { Fermer } from '../ui/Fermer';
import { arrivee } from '../ui/mouvement';
import { Statue } from '../ui/Statue';
import { Touchable } from '../ui/Touchable';

const PAR_TABLETTE = 3;
const DEBOUT = 156; // une statue debout ; la tablette passe juste sous ses pieds

export default function Vitrine() {
  const marges = useSafeAreaInsets();
  const nuit = useNuit();
  const { moi } = useEtat();
  const { avancees, gagnees } = useEquipe();
  const gagnee = (cle: string) => gagnees.some((g) => g.cle === cle);
  const combien = STATUES.filter((s) => gagnee(s.cle)).length;
  const tablettes = Array.from({ length: Math.ceil(STATUES.length / PAR_TABLETTE) }, (_, i) => STATUES.slice(i * PAR_TABLETTE, (i + 1) * PAR_TABLETTE));

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={{ paddingTop: 24, paddingBottom: marges.bottom + 24 }} showsVerticalScrollIndicator={false}>
        <Text accessibilityRole="header" style={[styleTitre(52), styles.titre]}>{'Ta\nvitrine'}</Text>
        <Text style={[styleTexte(16, true), styles.sous]}>
          {combien === STATUES.length ? 'Toutes tes statues sont là.' : `${combien} statue${combien > 1 ? 's' : ''} sur ${STATUES.length}. Les autres se remplissent à chaque séance.`}
        </Text>
        {tablettes.map((rangee, t) => (
          <View key={rangee[0].cle} style={styles.tablette}>
            <View style={styles.planche}>
              <LinearGradient colors={nuit ? ['#3A3F48', '#262A31'] : ['#FFFFFF', '#F7F8FA']} style={StyleSheet.absoluteFill} />
            </View>
            {rangee.map((s, i) => {
              const eue = gagnee(s.cle);
              const n = avancees[s.cle];
              const etat = eue ? 'Gagnée' : resteEnClair(s, n);
              return (
                <Animated.View key={s.cle} entering={arrivee(t * PAR_TABLETTE + i)} style={{ flex: 1 }}>
                  <Touchable libelle={`${s.nom}. ${etat}. Ouvrir`} onPress={() => router.push({ pathname: '/statue/[cle]', params: { cle: s.cle } })}>
                    <View style={styles.niche}>
                      <View style={styles.ombre} />
                      <Statue cle={s.cle} sexe={moi?.sexe ?? 'homme'} part={eue ? 1 : n / s.but} hauteur={DEBOUT} />
                    </View>
                    <Text style={[styleTexte(15, true), styles.nom]} numberOfLines={1} adjustsFontSizeToFit>{s.nom}</Text>
                    <Text style={[styleTexte(13), styles.etat]} numberOfLines={3}>{etat}</Text>
                  </Touchable>
                </Animated.View>
              );
            })}
          </View>
        ))}
      </ScrollView>
      <View style={styles.croix}><Fermer onPress={() => (router.canGoBack() ? router.back() : router.replace('/equipe'))} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond },
  croix: { position: 'absolute', top: 16, right: 16 },
  titre: { color: THEME.texte, paddingHorizontal: 20 },
  sous: { color: THEME.texteDoux, paddingHorizontal: 20, marginTop: 10, marginBottom: 24 },
  tablette: { flexDirection: 'row', paddingHorizontal: 12, marginBottom: 26 },
  planche: { position: 'absolute', left: 0, right: 0, top: DEBOUT + 4, height: 12, overflow: 'visible', boxShadow: '0px 14px 22px rgba(12, 13, 16, 0.14)' },
  niche: { height: DEBOUT + 8, alignItems: 'center', justifyContent: 'flex-end', marginBottom: 20 },
  ombre: { position: 'absolute', bottom: 2, width: '46%', height: 0, boxShadow: '0px 0px 9px 4px rgba(12, 13, 16, 0.22)' },
  nom: { color: THEME.texte, textAlign: 'center', paddingHorizontal: 4 },
  etat: { color: THEME.texteDoux, textAlign: 'center', paddingHorizontal: 6, marginTop: 1 },
});
