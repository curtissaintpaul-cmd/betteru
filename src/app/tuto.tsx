// Le tuto des nouveaux (maquette validée par Curtis le 24/12). Un petit téléphone, au milieu, montre l'app ; on y fait le
// vrai geste, un seul à la fois, et la suite arrive. Rien ne bloque : « Suivant » et « Plus tard » marchent toujours.
// À la fin, le petit téléphone grandit et devient l'app.
//
// Les étapes et leurs textes : regles/tuto.ts. Ce que le petit téléphone montre : ui/tuto/Ecrans.tsx.
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { double } from '../apparence/double';
import { tenueDe, visageDe } from '../apparence/images';
import { styleTexte, styleTitre } from '../apparence/polices';
import { encre, THEME, VERT } from '../apparence/themes';
import { useEtat } from '../donnees/etat';
import { rangerReglage } from '../donnees/poche';
import { avancer, consigne, ETAPES, gesteAttendu, ouvrirEtape, type EtatTuto, type Geste } from '../regles/tuto';
import { useMouvementReduit } from '../ui/Defilement';
import { Icone } from '../ui/Icone';
import { Bulle, dire, RESTE } from '../ui/MotBref';
import { useTeinteDuHaut } from '../ui/teinteDuHaut';
import { Touchable } from '../ui/Touchable';
import { EcranTuto, HAUT, heureSombre, monte, type Moi } from '../ui/tuto/Ecrans';
import { Doigt, EcranDuTuto, LARGEUR } from '../ui/tuto/repere';

const COQUE = 7; // l'épaisseur du petit téléphone
const MARGES = { top: HAUT, bottom: 34, left: 0, right: 0 };
const COURBE = Easing.bezier(0.32, 0.72, 0, 1);
const RIEN = { libre: null, montre: null, refus: 0 };

export default function Tuto() {
  const { pret, moi, compte } = useEtat();
  if (pret && !compte) return <Redirect href="/" />;
  if (!moi || !compte) return null; // sa fiche arrive
  return <Page compte={compte} moi={{ prenom: moi.prenom, sexe: moi.sexe, visage: visageDe(moi), tenue: tenueDe(moi) }} />;
}

function Page({ compte, moi }: { compte: string; moi: Moi }) {
  const marges = useSafeAreaInsets();
  const ecran = useWindowDimensions();
  const reduit = useMouvementReduit();
  useTeinteDuHaut();
  const [t, setT] = useState(() => ouvrirEtape(0));
  const [refus, setRefus] = useState(0);
  const [pretes, setPretes] = useState(''); // l'étape et le geste qu'on peut déjà montrer
  const [ecrit, setEcrit] = useState(false); // le message d'exemple est écrit en entier
  const [tient, setTient] = useState(false); // un doigt est posé : inutile d'en montrer un autre
  const onEcrit = useCallback(() => setEcrit(true), []);
  const [fin, setFin] = useState(false);
  const [place, setPlace] = useState(0);

  const attendu = fin ? null : gesteAttendu(t);
  const cle = `${t.etape}-${t.geste}`;
  const montre = pretes === cle && !(attendu === 'envoyer' && !ecrit) ? attendu : null;
  // Demain vu, l'écran revient à aujourd'hui avant qu'on puisse le monter. Un défilement coupé en route resterait figé.
  const libre = t.etape > 0 || fin ? null : t.geste > 1 || montre === 'monter' ? 'haut' : 'cote';
  const guide = useMemo(() => ({ libre, montre, refus }) as const, [libre, montre, refus]);

  // On laisse voir ce que le geste a fait avant de montrer le suivant.
  useEffect(() => {
    const attente = t.etape === 0 && t.geste === 1 ? 1500 : reduit ? 0 : t.geste === 0 ? 350 : 460;
    const montrer = setTimeout(() => setPretes(cle), attente);
    return () => clearTimeout(montrer);
  }, [cle, t.etape, t.geste, reduit]);

  const dit = consigne(t);
  useEffect(() => AccessibilityInfo.announceForAccessibility?.(dit), [dit]); // absent du web, qui lit la consigne lui-même

  const faire = (geste: Geste, valeur?: string | number) => {
    const suite = avancer(t, geste, valeur);
    if (suite === t) return setRefus((n) => n + 1);
    if (Platform.OS !== 'web') void (gesteAttendu(suite) ? Haptics.selectionAsync() : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    setT(suite);
  };
  const aller = (etape: number) => {
    setEcrit(false);
    setT(ouvrirEtape(etape, t));
  };

  const lacher = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(lacher.current), []);
  const poser = () => {
    clearTimeout(lacher.current);
    setTient(true);
  };
  const relacher = () => {
    clearTimeout(lacher.current);
    lacher.current = setTimeout(() => setTient(false), 900);
  };

  // ───────────── Le petit téléphone devient l'app ─────────────

  const k = Math.min(0.8, Math.max(0, place - 2 * COQUE) / 664, (ecran.width - 40 - 2 * COQUE) / LARGEUR);
  const h = k > 0 ? Math.min(760, (place - 2 * COQUE) / k) : 0;
  const telephone = useRef<ComponentRef<typeof View>>(null);
  const [grandi] = useState(() => new Animated.Value(0));
  const [versLeCentre, setVersLeCentre] = useState(0);
  const finir = () => {
    if (fin) return;
    setFin(true);
    void rangerReglage(`tuto|${compte}`, '1').catch(() => undefined); // au pire, il se montre une fois de plus
    const entrer = () => {
      router.dismissTo('/aujourdhui');
      dire('Le tuto reste dans ton profil');
    };
    if (reduit) return entrer();
    // « Plus tard » : c'est toujours Aujourd'hui qui grandit, comme l'app qui s'ouvre.
    const pasEncoreLa = t.etape < ETAPES.length - 1 || gesteAttendu(t) !== null;
    if (pasEncoreLa) setT(ouvrirEtape(0, t));
    telephone.current?.measureInWindow((_x, y, _l, haut) => {
      setVersLeCentre(ecran.height / 2 - (y + haut / 2));
      Animated.timing(grandi, { toValue: 1, duration: 620, delay: pasEncoreLa ? 260 : 0, easing: COURBE, useNativeDriver: true }).start(entrer);
    });
  };
  const plein = k > 0 ? Math.max(ecran.width / (LARGEUR * k), ecran.height / (h * k)) : 1;
  const efface = { opacity: grandi.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 0, 0] }) };

  const dernier = t.etape === ETAPES.length - 1;
  const fini = gesteAttendu(t) === null;
  return (
    <GestureHandlerRootView style={[styles.page, { paddingTop: marges.top + 14, paddingBottom: Math.max(20, marges.bottom) }]}>
      <Animated.View style={[styles.entete, efface]} pointerEvents={fin ? 'none' : 'auto'}>
        <View style={styles.cote}>
          {t.etape > 0 && (
            <Touchable libelle="Étape d’avant" onPress={() => aller(t.etape - 1)} style={styles.rond}>
              <View style={{ transform: [{ rotate: '180deg' }] }}><Icone nom="chevron-right" couleur={THEME.texte} taille={22} epaisseur={2.2} /></View>
            </Touchable>
          )}
        </View>
        <View style={styles.points} accessible accessibilityLabel={`Étape ${t.etape + 1} sur ${ETAPES.length}`}>
          {ETAPES.map((e, i) => <View key={e.titre} style={[styles.point, { backgroundColor: i < t.etape || (i === t.etape && fini) ? VERT : i === t.etape ? THEME.texte : encre(0.12) }]} />)}
        </View>
        <View style={[styles.cote, { alignItems: 'flex-end' }]}>
          {!(dernier && fini) && (
            <Touchable libelle="Voir le tuto plus tard" onPress={finir} style={styles.plusTard}>
              <Text allowFontScaling={false} style={[styleTexte(15, true), { color: THEME.texteDoux }]}>Plus tard</Text>
            </Touchable>
          )}
        </View>
      </Animated.View>
      <Animated.View style={efface}>
        <Arrivee cle={String(t.etape)} reduit={reduit}><Text accessibilityRole="header" style={[styleTitre(34), { color: THEME.texte, marginTop: 10 }]}>{ETAPES[t.etape].titre}</Text></Arrivee>
        <Arrivee cle={dit} reduit={reduit}><Text accessibilityLiveRegion="polite" style={[styleTexte(17), styles.dit]}>{dit}</Text></Arrivee>
      </Animated.View>

      <View style={[styles.place, fin && { zIndex: 1 }]} onLayout={(e) => setPlace(e.nativeEvent.layout.height)}>
        {h > 0 && (
          <Animated.View
            ref={telephone}
            style={[
              styles.coque,
              { width: LARGEUR * k + 2 * COQUE, height: h * k + 2 * COQUE, borderRadius: 58 * k + COQUE },
              { transform: [{ translateY: grandi.interpolate({ inputRange: [0, 1], outputRange: [0, versLeCentre] }) }, { scale: grandi.interpolate({ inputRange: [0, 1], outputRange: [1, plein] }) }] },
            ]}
            onTouchStart={poser}
            onTouchEnd={relacher}
            onTouchCancel={relacher}
          >
            <View style={[styles.verre, { borderRadius: 58 * k }]} pointerEvents={fin ? 'none' : 'auto'}>
              <SafeAreaInsetsContext.Provider value={MARGES}>
                <View style={{ width: LARGEUR, height: h, backgroundColor: THEME.fond, transform: [{ scale: k }], transformOrigin: 'top left' }}>
                  <Pile page={t.page} etat={t.etat} avant={t.avant} reduit={reduit}>
                    {(e, devant) => (
                      <EcranDuTuto.Provider value={devant ? guide : RIEN}>
                        <EcranTuto e={e} etape={t.etape} attendu={attendu} montre={devant && !tient ? montre : null} h={h} k={k} moi={moi} faire={faire} rate={() => setRefus((n) => n + 1)} onEcrit={onEcrit} />
                      </EcranDuTuto.Provider>
                    )}
                  </Pile>
                  {montre === 'jour' && !tient && <Doigt x={300} y={h * 0.44} dx={-210} />}
                  {montre === 'monter' && !tient && <Doigt x={LARGEUR / 2} y={h - 150} dy={-300} />}
                  <Etat sombre={heureSombre(t)} />
                  {t.bulle && !fin && <BulleBreve key={cle} texte={t.bulle} />}
                </View>
              </SafeAreaInsetsContext.Provider>
            </View>
            {/* Le bord du téléphone, repassé par-dessus : l'arrondi laisserait voir un trait clair */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.bord, { borderRadius: 58 * k + COQUE }]} />
          </Animated.View>
        )}
      </View>

      <Animated.View style={efface} pointerEvents={fin ? 'none' : 'auto'}>
        <Touchable libelle={dernier ? 'C’est parti' : 'Suivant'} onPress={() => (dernier ? finir() : aller(t.etape + 1))} style={[styles.suivant, fini && { backgroundColor: THEME.accent }]}>
          <Text style={[styleTexte(17, true), { color: fini ? THEME.surAccent : THEME.texteDoux }]}>{dernier ? 'C’est parti' : 'Suivant'}</Text>
        </Touchable>
      </Animated.View>
    </GestureHandlerRootView>
  );
}

// Un texte qui change arrive en montant un peu.
function Arrivee({ cle, reduit, children }: { cle: string; reduit: boolean; children: ReactNode }) {
  const [vie] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduit) return;
    vie.setValue(0);
    Animated.timing(vie, { toValue: 1, duration: 320, easing: COURBE, useNativeDriver: true }).start();
  }, [cle, reduit, vie]);
  return <Animated.View style={{ opacity: vie, transform: [{ translateY: vie.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>{children}</Animated.View>;
}

// L'écran qui arrive passe par-dessus celui d'avant, qui reste dessous le temps du mouvement.
type PropsPile = { page: number; etat: EtatTuto; avant: EtatTuto | null; reduit: boolean; children: (e: EtatTuto, devant: boolean) => ReactNode };
function Pile({ page, etat, avant, reduit, children }: PropsPile) {
  const [posee, setPosee] = useState(page);
  const dessous = avant && posee !== page ? [{ page: page - 1, etat: avant }] : [];
  return [...dessous, { page, etat }].map((c) => (
    <Couche key={c.page} genre={c.page === 0 || reduit ? null : monte(c.etat) ? 'monte' : 'fondu'} onPosee={() => setPosee(c.page)}>
      {children(c.etat, c.page === page)}
    </Couche>
  ));
}

function Couche({ genre, onPosee, children }: { genre: 'monte' | 'fondu' | null; onPosee: () => void; children: ReactNode }) {
  const [vie] = useState(() => new Animated.Value(genre ? 0 : 1));
  const [haut, setHaut] = useState(0);
  const posee = useRef(onPosee);
  useEffect(() => {
    if (!haut) return;
    if (!genre) return posee.current();
    Animated.timing(vie, { toValue: 1, duration: genre === 'monte' ? 420 : 200, easing: COURBE, useNativeDriver: true }).start(() => posee.current());
  }, [haut, genre, vie]);
  const depart = genre === 'monte' ? haut * 0.4 : 0;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: vie, transform: [{ translateY: vie.interpolate({ inputRange: [0, 1], outputRange: [depart, 0] }) }] }]} onLayout={(e) => setHaut(e.nativeEvent.layout.height)}>
      {children}
    </Animated.View>
  );
}

// L'heure, l'îlot et la batterie du petit téléphone.
function Etat({ sombre }: { sombre: boolean }) {
  const couleur = sombre ? THEME.texte : '#FFFFFF';
  return (
    <View style={styles.etat} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text allowFontScaling={false} style={[styleTexte(17, true), { color: couleur, width: 90, textAlign: 'center' }]}>9:41</Text>
      <View style={styles.ilot} />
      <View style={{ width: 90, alignItems: 'center' }}><View style={[styles.batterie, { borderColor: couleur }]}><View style={{ flex: 1, borderRadius: 2, backgroundColor: couleur }} /></View></View>
    </View>
  );
}

// Le mot bref de l'app (« Bravo envoyé à Léa »), qui sort de l'îlot du petit téléphone.
function BulleBreve({ texte }: { texte: string }) {
  const [la, setLa] = useState(true);
  useEffect(() => {
    const fin = setTimeout(() => setLa(false), RESTE + 420);
    return () => clearTimeout(fin);
  }, []);
  return la && <Bulle texte={texte} ilot />;
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 20, backgroundColor: THEME.fond, overflow: 'hidden' },
  entete: { height: 44, flexDirection: 'row', alignItems: 'center' },
  cote: { width: 84 },
  rond: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: encre(0.065) },
  points: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  point: { width: 22, height: 5, borderRadius: 3 },
  plusTard: { height: 44, justifyContent: 'center' },
  dit: { color: THEME.texte, marginTop: 8, minHeight: 48 },
  place: { flex: 1, marginVertical: 14, alignItems: 'center' },
  coque: { padding: COQUE, backgroundColor: double('#0C0D10', '#3A3F49'), boxShadow: '0px 26px 50px rgba(12, 13, 16, 0.22)' },
  verre: { flex: 1, overflow: 'hidden' },
  bord: { borderWidth: COQUE + 1, borderColor: double('#0C0D10', '#3A3F49') },
  suivant: { height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: encre(0.065) },
  etat: { position: 'absolute', left: 14, right: 14, top: 11, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ilot: { width: 110, height: 34, borderRadius: 17, backgroundColor: '#000000' },
  batterie: { width: 27, height: 13, borderRadius: 4, borderWidth: 1, padding: 1.5 },
});
