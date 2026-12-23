// Le poids d'un tour (PRD, section 7, refonte du 22/12), dans une feuille qui monte par-dessus l'exercice. Un nombre en
// grand, une règle à faire glisser, « toutes les répétitions ? ». Un tour déjà noté se corrige en le touchant.
// Tout est facultatif. « La dernière fois » ne montre que ce qui a vraiment été noté, jamais une charge inventée.
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';

import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useSeanceEnCours } from '../../donnees/seanceEnCours';
import { ecartEnClair, enTemps, lirePoids, lireReel, nomSerie, poidsEnClair, poidsPropose, POIDS_MAX, SERIES_MAX, type Ecart, type Serie } from '../../regles/charges';
import { lireEtape, noteDe, noterTour, oublierNote, type Etape } from '../../regles/deroule';
import { Choix, type Option } from '../../ui/Choix';
import { dire } from '../../ui/MotBref';
import { ReglePoids } from '../../ui/ReglePoids';
import { Touchable } from '../../ui/Touchable';
import { revenir } from '../../ui/revenir';

// « J'en ai fait plus / moins » (#90), « secondes tenues ? » (#89) : comme prévu, moins ou plus.
type Fait = 'comme' | Ecart;
const FAITS: Option<Fait>[] = [
  { valeur: 'moins', libelle: 'Moins' },
  { valeur: 'comme', libelle: 'Oui' },
  { valeur: 'plus', libelle: 'Plus' },
];
const faitDe = (s: Serie | undefined): Fait => (s ? (s.ecart ?? (s.tout_fait ? 'comme' : 'moins')) : 'comme');
const enTexte = (n: number | null | undefined) => (n ? String(n).replace('.', ',') : '');

export default function NoterPoids() {
  const { id, etape: cle } = useLocalSearchParams<{ id: string; etape: string }>();
  const { blocs, brouillon, modifier } = useSeanceEnCours(id);
  const rail = useRef<ScrollViewInstance>(null); // les tours notés : le dernier se voit d'emblée
  const depart = lireEtape(cle ?? null);
  const vu = blocs.flatMap((b) => b.exercices).find((e) => e.exercice.id === depart?.exercice);

  // Le tour qu'on note : celui de l'écran, ou un tour d'avant qu'on corrige.
  const [etape, setEtape] = useState(depart);
  const existant = etape ? noteDe(brouillon, etape) : undefined;
  const series = (vu && brouillon.charges[vu.exercice.id]?.series) ?? [];
  const [poids, setPoids] = useState(() => enTexte(existant ? existant.poids_kg : poidsPropose(series, vu?.derniere)));
  const [fait, setFait] = useState<Fait>(() => faitDe(existant));
  const [reel, setReel] = useState(() => enTexte(existant?.reps ?? existant?.secondes));

  if (!vu || !etape || !depart) {
    return (
      <View style={[styles.feuille, { paddingBottom: 20 }]}>
        <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Exercice introuvable.</Text>
      </View>
    );
  }

  const { exercice, prevu, derniere } = vu;
  const temps = enTemps(exercice.volume);
  const poidsLu = lirePoids(poids);
  const reelLu = fait === 'comme' ? undefined : lireReel(reel);
  const plein = !existant && series.length >= SERIES_MAX;
  const valable = poidsLu !== undefined && reelLu !== null && !plein;

  // Le champ ne s'élargit pas seul quand la règle change le nombre : sa largeur suit les chiffres (0,6 em) et la virgule.
  const taille = poids.length > 4 ? 64 : 86;
  const largeur = Math.ceil([...poids].reduce((n, c) => n + (/\d/.test(c) ? 0.6 : 0.3), 0) * taille) + 10;

  // Les tours notés de cet exercice, et celui qu'on fait, dans l'ordre.
  const tours = [...new Set([...brouillon.notees.map(lireEtape).filter((e) => e?.exercice === exercice.id).map((e) => e!.tour), depart.tour])].sort((a, b) => a - b);

  const choisirTour = (e: Etape) => {
    Keyboard.dismiss();
    const s = noteDe(brouillon, e);
    setEtape(e);
    setPoids(enTexte(s ? s.poids_kg : poidsPropose(series, derniere)));
    setFait(faitDe(s));
    setReel(enTexte(s?.reps ?? s?.secondes));
  };

  const ajuster = (pas: number) => {
    Keyboard.dismiss();
    setPoids(enTexte(Math.min(POIDS_MAX, Math.max(0, Math.round(((lirePoids(poids) ?? 0) + pas) * 100) / 100))));
  };

  const noter = () => {
    if (!valable || poidsLu === undefined || reelLu === null) return;
    const serie: Serie = {
      poids_kg: poidsLu,
      tout_fait: fait !== 'moins',
      ...(fait !== 'comme' && { ecart: fait }),
      ...(reelLu !== undefined && (temps ? { secondes: reelLu } : { reps: reelLu })),
    };
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    modifier((b) => noterTour(b, etape, serie, { numero: exercice.numero, nom: exercice.nom, ...(vu.niveau && { variante: vu.niveau }) }));
    revenir(`/seance/${id}`);
    dire(`${poidsEnClair(poidsLu)}, c’est noté`);
  };

  const effacer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    modifier((b) => oublierNote(b, etape));
    revenir(`/seance/${id}`);
  };

  return (
    <View style={[styles.feuille, { paddingBottom: 20 }]}>
      {/* Toucher le vide ferme le clavier. Derrière le contenu, jamais autour : un bouton parent empêche la règle de glisser. */}
      <Pressable onPress={Keyboard.dismiss} accessible={false} style={StyleSheet.absoluteFill} />
      <Text numberOfLines={2} style={[styleTexte(16, true), styles.nom]}>{exercice.nom}</Text>

      {/* Plusieurs tours notés : on touche celui qu'on veut corriger */}
      {tours.length > 1 && (
        <ScrollView ref={rail} onLayout={() => rail.current?.scrollToEnd({ animated: false })} horizontal showsHorizontalScrollIndicator={false} style={styles.railTours} contentContainerStyle={styles.tours}>
          {tours.map((t) => {
            const e = { exercice: exercice.id, tour: t };
            const s = noteDe(brouillon, e);
            const choisi = t === etape.tour;
            return (
              <Touchable key={t} libelle={`${nomSerie(prevu, t)}${s ? `, ${poidsEnClair(s.poids_kg)}` : ''}`} choisi={choisi} onPress={() => choisirTour(e)} style={[styles.tour, choisi && { backgroundColor: THEME.accent }]}>
                <Text style={[styleTexte(14, true), { color: choisi ? THEME.surAccent : THEME.texte }]}>
                  {nomSerie(prevu, t)}{s && !choisi ? ` · ${[poidsEnClair(s.poids_kg), ecartEnClair(s)].filter(Boolean).join(', ')}` : ''}
                </Text>
              </Touchable>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.poids}>
        <Touchable libelle="Un kilo de moins" onPress={() => ajuster(-1)} style={styles.pas}>
          <Text style={[styleTitre(24), { color: THEME.texte }]}>−</Text>
        </Touchable>
        <View style={styles.saisie}>
          <TextInput
            value={poids}
            onChangeText={setPoids}
            keyboardType="decimal-pad"
            selectTextOnFocus
            placeholder="Sans poids"
            placeholderTextColor={THEME.texte}
            accessibilityLabel="Poids en kilos"
            allowFontScaling={false}
            style={[poids ? { ...styleTitre(taille, true), lineHeight: undefined, width: largeur } : styleTitre(28), styles.champ]}
          />
          {poids !== '' && <Text style={[styleTexte(22, true), { color: THEME.texte, marginBottom: 12 }]}>kg</Text>}
        </View>
        <Touchable libelle="Un kilo de plus" onPress={() => ajuster(1)} style={styles.pas}>
          <Text style={[styleTitre(24), { color: THEME.texte }]}>+</Text>
        </Touchable>
      </View>
      <ReglePoids valeur={poidsLu ?? 0} repere={derniere?.series[Math.min(etape.tour, derniere.series.length) - 1]?.poids_kg} onChange={(k) => setPoids(enTexte(k))} />
      {poidsLu === undefined && <Text style={[styleTexte(14, true), { color: THEME.texte, textAlign: 'center' }]}>Un nombre de kilos, par exemple 12,5.</Text>}

      <Text style={[styleTexte(16, true), { color: THEME.texte, marginTop: 12, marginBottom: 8 }]}>{temps ? 'Tenu tout le temps prévu ?' : 'Toutes les répétitions ?'}</Text>
      <Choix
        question={temps ? 'Tenu tout le temps prévu' : 'Toutes les répétitions'}
        options={FAITS}
        valeur={fait}
        onChoisir={(v) => {
          Keyboard.dismiss();
          setFait(v);
        }}
      />
      {fait !== 'comme' && (
        <View style={styles.ligne}>
          <Text style={[styleTexte(15), { color: THEME.texte, flex: 1 }]}>
            {temps ? 'Combien de secondes ?' : 'Combien de répétitions ?'} <Text style={{ color: THEME.texteDoux }}>facultatif</Text>
          </Text>
          <TextInput
            value={reel}
            onChangeText={setReel}
            keyboardType="number-pad"
            placeholder="—"
            placeholderTextColor={THEME.texteDoux}
            accessibilityLabel={temps ? 'Secondes tenues' : 'Répétitions faites'}
            style={[styleTitre(26), styles.champReel]}
          />
        </View>
      )}
      {reelLu === null && <Text style={[styleTexte(14, true), { color: THEME.texte, marginTop: 6 }]}>Un nombre entier, par exemple 12.</Text>}

      <Touchable libelle={`Noter ${nomSerie(prevu, etape.tour).toLowerCase()}`} desactive={!valable} onPress={noter} style={[styles.bouton, { opacity: valable ? 1 : 0.35 }]}>
        <Text style={[styleTexte(18, true), { color: THEME.surAccent }]}>Noter</Text>
      </Touchable>
      {existant && (
        <Touchable libelle={`Effacer la note de ${nomSerie(prevu, etape.tour).toLowerCase()}`} onPress={effacer} style={styles.lien}>
          <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Effacer cette note</Text>
        </Touchable>
      )}
      {plein && <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 10, textAlign: 'center' }]}>{SERIES_MAX} tours notés, c’est le maximum.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  feuille: { paddingHorizontal: 24, paddingTop: 30, backgroundColor: THEME.fond },
  nom: { color: THEME.texteDoux, textAlign: 'center' },
  railTours: { flexGrow: 0, flexShrink: 0, marginHorizontal: -24, marginTop: 12 },
  tours: { gap: 8, paddingHorizontal: 24, flexGrow: 1, justifyContent: 'center' },
  tour: { height: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: THEME.carte },
  poids: { flexDirection: 'row', alignItems: 'center', height: 104, marginTop: 4 },
  pas: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.carte },
  saisie: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 6 },
  champ: { padding: 0, textAlign: 'center', color: THEME.texte, fontVariant: ['tabular-nums'] },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  champReel: { width: 84, height: 52, borderRadius: 16, textAlign: 'center', color: THEME.texte, backgroundColor: THEME.carte },
  bouton: { height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginTop: 20, backgroundColor: THEME.accent },
  lien: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
