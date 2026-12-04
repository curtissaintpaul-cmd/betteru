// La carte d'un objectif de course, façon billet (choix de Curtis, 01/12, d'après deux inspirations :
// une carte « plan semi-marathon » et un billet d'événement). En haut, l'anneau de la préparation
// et la distance ; au milieu, le nom en très grand et le lieu ; après le pointillé, le talon : la
// date et le compte à rebours. Surface opaque et sombre : c'est un objet, pas un panneau de verre.
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { styleTexte, styleTitre } from '../apparence/polices';
import { avancement, compteARebours, datesEnClair, distanceEnClair, joursAvant, type ObjectifCourse } from '../regles/course';
import { Icone } from './Icone';

const ENCRE = '#0C0D10';
const BLANC = '#FFFFFF';
const BLANC_DOUX = 'rgba(255,255,255,0.62)';
const TRAIT = 'rgba(255,255,255,0.22)';

function Anneau({ part }: { part: number }) {
  const taille = 44;
  const epaisseur = 4;
  const rayon = (taille - epaisseur) / 2;
  const tour = 2 * Math.PI * rayon;
  return (
    <View style={{ width: taille, height: taille, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={taille} height={taille} style={StyleSheet.absoluteFill}>
        <Circle cx={taille / 2} cy={taille / 2} r={rayon} stroke={TRAIT} strokeWidth={epaisseur} fill="none" />
        <Circle
          cx={taille / 2}
          cy={taille / 2}
          r={rayon}
          stroke={BLANC}
          strokeWidth={epaisseur}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${tour * part} ${tour}`}
          transform={`rotate(-90 ${taille / 2} ${taille / 2})`}
        />
      </Svg>
      <Text style={[styleTexte(11, true), { color: BLANC }]}>{Math.round(part * 100)} %</Text>
    </View>
  );
}

export function CarteObjectif({ objectif, aujourdhui }: { objectif: ObjectifCourse; aujourdhui: string }) {
  const part = avancement(objectif, aujourdhui);
  const jours = joursAvant(objectif, aujourdhui);
  const rebours = compteARebours(objectif, aujourdhui);
  const nom = objectif.nom.toUpperCase();
  // Le nom remplit la carte : plus il est long, plus il est petit.
  const taille = nom.length <= 10 ? 46 : nom.length <= 16 ? 36 : 28;
  const resume = [objectif.nom, objectif.lieu, datesEnClair(objectif), objectif.distance_km ? distanceEnClair(objectif.distance_km) : null, rebours, objectif.but]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={styles.carte} accessible accessibilityLabel={`Objectif : ${resume}`}>
      <View style={styles.haut}>
        {part !== null ? <Anneau part={part} /> : <Icone nom="flag" couleur={BLANC} taille={22} />}
        <Text style={[styleTexte(13, true), styles.capitale, { color: BLANC_DOUX, flex: 1, textAlign: 'center' }]}>Objectif</Text>
        <Text style={[styleTexte(15, true), { color: BLANC }]}>{objectif.distance_km ? distanceEnClair(objectif.distance_km) : 'Distance à préciser'}</Text>
      </View>

      <Text style={[styleTitre(taille), { color: BLANC, textAlign: 'center', marginTop: 18 }]} numberOfLines={2} adjustsFontSizeToFit>
        {nom}
      </Text>
      {objectif.lieu && (
        <View style={styles.lieu}>
          <Icone nom="map-pin" couleur={BLANC_DOUX} taille={15} />
          <Text style={[styleTexte(14, true), { color: BLANC_DOUX }]}>{objectif.lieu}</Text>
        </View>
      )}
      {objectif.but && (
        <View style={styles.but}>
          <Text style={[styleTexte(14, true), { color: BLANC, textAlign: 'center' }]}>{objectif.but}</Text>
        </View>
      )}

      {/* Le pointillé du billet, puis le talon */}
      <View style={styles.pointilles} />
      {/* Talon : les étiquettes sur une ligne, les valeurs alignées en bas sur la suivante */}
      <View style={[styles.talon, { marginTop: 14 }]}>
        <Text style={[styleTexte(12, true), styles.capitale, { color: BLANC_DOUX }]}>{objectif.du === objectif.au ? 'Date' : 'Dates'}</Text>
        {jours > 1 && <Text style={[styleTexte(12, true), styles.capitale, { color: BLANC_DOUX }]}>Dans</Text>}
      </View>
      <View style={[styles.talon, { alignItems: 'flex-end', marginTop: 2 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styleTexte(16, true), { color: BLANC }]}>{datesEnClair(objectif)}</Text>
          {objectif.du !== objectif.au && <Text style={[styleTexte(12), { color: BLANC_DOUX }]}>Jour à préciser</Text>}
        </View>
        <Text style={[styleTitre(jours > 1 ? 30 : 20), { color: BLANC }]}>{jours > 1 ? `${jours} j` : rebours}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { backgroundColor: ENCRE, borderRadius: 28, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18, overflow: 'hidden' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  haut: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  lieu: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 6 },
  but: { alignSelf: 'center', marginTop: 14, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: 'rgba(255,255,255,0.12)' },
  pointilles: { marginTop: 20, marginHorizontal: -4, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: TRAIT },
  talon: { flexDirection: 'row', justifyContent: 'space-between' },
});
