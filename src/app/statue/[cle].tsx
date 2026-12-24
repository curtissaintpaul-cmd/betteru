// Une statue en grand (maquette validée le 23/12). Gagnée : la page est menthe, comme « BRAVO », et la statue se remplit
// sous tes yeux quand tu viens de la gagner (fete). Pas encore : où tu en es. Celle de quelqu'un d'autre : de quand elle date.
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { largeurMot } from '../../apparence/capitales';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { encre, JOUR, MENTHE, THEME } from '../../apparence/themes';
import { useEquipe } from '../../donnees/equipe';
import { useEtat } from '../../donnees/etat';
import { quandEnClair } from '../../regles/equipe';
import { resteEnClair, statueDe } from '../../regles/statues';
import { useMouvementReduit } from '../../ui/Defilement';
import { Icone } from '../../ui/Icone';
import { Statue } from '../../ui/Statue';
import { Touchable } from '../../ui/Touchable';

const SECRET: Record<string, string> = {
  'plus-lourd': 'L’équipe voit la statue, jamais ton poids.',
  'au-sommet': 'L’équipe voit la statue, jamais tes poids.',
  ecoute: 'Celle-ci reste pour toi : l’équipe ne la voit pas.',
};

export default function EcranStatue() {
  const { cle, de, fete, autres } = useLocalSearchParams<{ cle: string; de?: string; fete?: string; autres?: string }>();
  const marges = useSafeAreaInsets();
  const { width: w } = useWindowDimensions();
  const reduit = useMouvementReduit();
  const [hauteur, setHauteur] = useState(0);
  const [bas, setBas] = useState(0);
  const { compte, moi } = useEtat();
  const { equipe, avancees, gagnees } = useEquipe();
  const statue = statueDe(cle);
  const membre = de && de !== compte ? equipe?.membres.find((m) => m.id === de) : undefined;
  const gagnee = (membre ? membre.statues : gagnees).find((g) => g.cle === cle);
  const n = statue ? avancees[statue.cle] : 0;
  const part = gagnee ? 1 : statue ? n / statue.but : 0;
  // Fêtée : grise à l'arrivée, puis la menthe monte.
  const [montee, setMontee] = useState(fete !== '1' || reduit);
  useEffect(() => {
    if (montee) return;
    const depart = setTimeout(() => {
      setMontee(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 550);
    return () => clearTimeout(depart);
  }, [montee]);

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/equipe'));
  if (!statue) {
    // `key` : le navigateur ne mesure une vue qu'à sa création ; sans elle, l'écran suivant reste vide.
    return (
      <View key="attente" style={[styles.page, styles.absente]}>
        <Text style={[styleTexte(16), { color: THEME.texte }]}>Cette statue n’existe pas encore.</Text>
        <Bouton texte="Fermer" clair={false} onPress={fermer} />
      </View>
    );
  }

  const clair = gagnee !== undefined; // sur la menthe : toujours les couleurs du jour
  const encreTexte = clair ? JOUR.texte : THEME.texte;
  const lignes = statue.nom.toUpperCase().split(' ');
  const taille = Math.min(112, ...lignes.map((l) => (w - 32) / largeurMot(l, 0.64, -0.025)));
  const quand = gagnee && quandEnClair(gagnee.le, new Date());
  const suite = Number(autres) || 0;
  const detail = membre
    ? `${membre.prenom} l’a gagnée ${quand}.`
    : gagnee
      ? [fete === '1' ? null : `Gagnée ${quand}.`, SECRET[statue.cle] ?? 'L’équipe la voit aussi.', suite > 0 && `${suite} autre${suite > 1 ? 's' : ''} t’attend${suite > 1 ? 'ent' : ''} dans ta vitrine.`].filter(Boolean).join(' ')
      : n > 0 ? `${resteEnClair(statue, n).replace(/^./, (l) => l.toUpperCase())}. La statue se remplit toute seule.` : 'La statue se remplit toute seule.';
  const place = hauteur - bas - 60; // du haut de la page au socle

  return (
    <View style={[styles.page, clair && { backgroundColor: MENTHE }]} onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}>
      {clair && <StatusBar style="dark" />}
      <View style={styles.mot} accessibilityElementsHidden>
        {lignes.map((l) => (
          <Text key={l} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[styleTitre(taille, true), { lineHeight: taille * 1.24, marginBottom: -taille * 0.26, color: clair ? JOUR.texte : encre(0.14) }]}>{l}</Text>
        ))}
      </View>
      {hauteur > 0 && bas > 0 && (
        <View style={[styles.scene, { height: place }]}>
          <View style={[styles.ombre, clair ? styles.ombreMenthe : styles.ombreFond]} />
          <Statue cle={statue.cle} sexe={(membre ?? moi)?.sexe ?? 'homme'} part={montee ? part : 0} hauteur={Math.min(430, place - 40)} />
        </View>
      )}
      <View style={styles.croix}>
        <Touchable libelle="Fermer" onPress={fermer} style={[styles.rond, { backgroundColor: clair ? JOUR.champ : THEME.champ }]}>
          <Icone nom="x" couleur={encreTexte} epaisseur={2.2} />
        </Touchable>
      </View>
      <View style={[styles.bas, { paddingBottom: marges.bottom + 8 }]} onLayout={(e) => setBas(e.nativeEvent.layout.height)}>
        <Text accessibilityRole="header" accessibilityLabel={`${statue.nom} : ${statue.comment}`} style={[styleTitre(28), styles.centre, { color: encreTexte }]}>{statue.comment}</Text>
        <Text style={[styleTexte(16), styles.centre, { color: clair ? JOUR.texte : THEME.texteDoux, marginTop: 6, marginBottom: 18 }]}>{detail}</Text>
        {suite > 0 ? <Bouton texte="Voir ta vitrine" clair={clair} onPress={() => router.replace('/vitrine')} /> : <Bouton texte={fete === '1' ? 'Continuer' : 'Fermer'} clair={clair} onPress={fermer} />}
      </View>
    </View>
  );
}

function Bouton({ texte, clair, onPress }: { texte: string; clair: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={texte} onPress={onPress} style={[styles.bouton, { backgroundColor: clair ? JOUR.accent : THEME.accent }]}>
      <Text style={[styleTexte(17, true), { color: clair ? JOUR.surAccent : THEME.surAccent }]}>{texte}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond, overflow: 'hidden' },
  absente: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  mot: { position: 'absolute', left: 16, right: 16, top: 60, alignItems: 'center' },
  scene: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'flex-end' },
  ombre: { position: 'absolute', bottom: 2, width: 96, height: 0, borderRadius: 48 },
  ombreMenthe: { boxShadow: '0 0 18px 9px rgba(12,60,34,0.24)' },
  ombreFond: { boxShadow: '0 0 18px 9px rgba(12,13,16,0.2)' },
  croix: { position: 'absolute', top: 16, right: 16 },
  rond: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  centre: { textAlign: 'center' },
  bouton: { height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
});
