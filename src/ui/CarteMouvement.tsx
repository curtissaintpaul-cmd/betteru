// Les charges d'un mouvement (page Progrès, choix de Curtis, 04/12).
// - CarteMouvement : la grande carte de la page d'un mouvement, avec sa courbe et ses deux records.
// - MiniCourbe : la petite courbe de la ligne de liste, sans texte.
// Courbe : le tour le plus lourd de chaque séance. Point plein : toutes les reps ; point creux : pas toutes.
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { Carte } from './Carte';

import { styleTexte } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { detailMouvement, jourCourt, kgEnClair, serieCompleteEnClair, type Mouvement, type PointCharge } from '../regles/progres';

const BORDURE = 'rgba(12,13,16,0.14)';
const HAUTEUR_COURBE = 92;

const petit = (fort = false) => [styleTexte(13, fort), { color: THEME.texteDoux }];
const corps = (fort = false) => [styleTexte(16, fort), { color: THEME.texte }];

type PointPese = PointCharge & { plusLourd: number };

function pointsPeses(m: Pick<Mouvement, 'points'>): PointPese[] {
  return m.points.filter((p): p is PointPese => p.plusLourd !== null);
}

// Les points placés dans un cadre largeur × hauteur, avec une marge pour ne pas couper les ronds.
function placer(points: readonly PointPese[], largeur: number, hauteur: number, marge: number) {
  const valeurs = points.map((p) => p.plusLourd);
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  const x = (i: number) => (points.length === 1 ? largeur / 2 : marge + (i * (largeur - 2 * marge)) / (points.length - 1));
  const y = (kg: number) => (max === min ? hauteur / 2 : marge + ((max - kg) * (hauteur - 2 * marge)) / (max - min));
  return points.map((p, i) => ({ x: x(i), y: y(p.plusLourd), toutFait: p.toutFait }));
}

function Trace({ points, largeur, hauteur, rayon, epaisseur }: { points: readonly PointPese[]; largeur: number; hauteur: number; rayon: number; epaisseur: number }) {
  const xy = placer(points, largeur, hauteur, rayon + epaisseur);
  return (
    <Svg width={largeur} height={hauteur}>
      {xy.length > 1 && (
        <Polyline
          points={xy.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke={THEME.accent}
          strokeWidth={epaisseur}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {xy.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={rayon} fill={p.toutFait ? THEME.accent : '#FFFFFF'} stroke={THEME.accent} strokeWidth={epaisseur} />
      ))}
    </Svg>
  );
}

export function MiniCourbe({ mouvement, largeur = 64, hauteur = 28 }: { mouvement: Pick<Mouvement, 'points'>; largeur?: number; hauteur?: number }) {
  const points = pointsPeses(mouvement);
  if (points.length === 0) return <View style={{ width: largeur, height: hauteur }} />;
  return <Trace points={points} largeur={largeur} hauteur={hauteur} rayon={2.5} epaisseur={1.5} />;
}

function Courbe({ mouvement }: { mouvement: Mouvement }) {
  const [largeur, setLargeur] = useState(0);
  const points = pointsPeses(mouvement);
  if (points.length === 0) return null;
  const mesurer = (e: LayoutChangeEvent) => setLargeur(e.nativeEvent.layout.width);
  return (
    <View style={{ marginTop: 14 }}>
      <View style={styles.axe}>
        {/* La charge du premier et du dernier point, comme les dates sous la courbe */}
        <Text style={petit()}>{kgEnClair(points[0].plusLourd)}</Text>
        {points.length > 1 && <Text style={petit()}>{kgEnClair(points[points.length - 1].plusLourd)}</Text>}
      </View>
      <View onLayout={mesurer} style={{ height: HAUTEUR_COURBE }}>
        {largeur > 0 && <Trace points={points} largeur={largeur} hauteur={HAUTEUR_COURBE} rayon={4.5} epaisseur={2} />}
      </View>
      <View style={styles.axe}>
        <Text style={petit()}>{jourCourt(points[0].jour)}</Text>
        {points.length > 1 && <Text style={petit()}>{jourCourt(points[points.length - 1].jour)}</Text>}
      </View>
      <Text style={[petit(), { marginTop: 6 }]}>
        {points.length === 1 ? 'La courbe se dessine dès la 2ᵉ séance. ' : ''}● toutes les reps · ○ pas toutes
      </Text>
    </View>
  );
}

export function CarteMouvement({ mouvement: m }: { mouvement: Mouvement }) {
  return (
    <Carte style={styles.carte}>
      <Text style={corps(true)}>{m.nom}</Text>
      <Text style={[petit(), { marginTop: 2 }]}>{detailMouvement(m)}</Text>
      {!m.poidsDuCorps && (
        <>
          <Courbe mouvement={m} />
          <View style={[styles.records, { borderColor: BORDURE }]}>
            <View style={{ flex: 1 }}>
              <Text style={petit()}>Le plus lourd</Text>
              <Text style={[corps(true), { marginTop: 2 }]}>{m.plusLourd ? `${kgEnClair(m.plusLourd.kg)} · ${jourCourt(m.plusLourd.jour)}` : '–'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={petit()}>Série complète</Text>
              <Text style={[m.serieComplete ? corps(true) : petit(), { marginTop: 2 }]}>{serieCompleteEnClair(m)}</Text>
            </View>
          </View>
        </>
      )}
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: { padding: 20 },
  records: { flexDirection: 'row', gap: 12, marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  axe: { flexDirection: 'row', justifyContent: 'space-between' },
});
