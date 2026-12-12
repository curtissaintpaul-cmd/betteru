// Choisir sa variante, plus facile ou plus dure, pour le même temps (#91, Curtis 11/12).
// S'ouvre sous l'exercice. La plus dure engage : un pacte, dans une fenêtre, à signer en glissant jusqu'au bout,
// comme à l'onboarding (« j'accepte et j'assume »), puis on n'en revient plus. Une vraie douleur
// passe avant le pacte : c'est écrit dans le pacte lui-même, et « J'ai mal » reste sous l'exercice.
// Le pacte reste privé : rien n'en part dans le casier, seule la variante faite y est notée.
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Modal,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { styleTexte, styleTitre } from "../apparence/polices";
import { THEME } from "../apparence/themes";
import {
  avecVariante,
  type ExercicePrevu,
  type NiveauVariante,
  type Variante,
} from "../regles/programme";
import { Icone } from "./Icone";
import { Touchable } from "./Touchable";
import { Verre } from "./Verre";

const BORDURE = "rgba(12,13,16,0.14)";
const POUCE = 48; // diamètre du pouce
const MARGE = 4; // entre le pouce et le bord du rail
const SEUIL = 0.92; // part de la course à atteindre pour signer

type Props = {
  exercice: ExercicePrevu; // tel que prévu
  facile: Variante | undefined; // déjà filtrées : permises au profil
  dure: Variante | undefined;
  choix: NiveauVariante | undefined;
  onChoisir: (niveau: NiveauVariante | undefined) => void;
  retrait: number; // aligné sur le nom de l'exercice
};

export function Variantes({
  exercice,
  facile,
  dure,
  choix,
  onChoisir,
  retrait,
}: Props) {
  const [pacte, setPacte] = useState(false);
  const options: {
    niveau: NiveauVariante | undefined;
    titre: string;
    v: Pick<Variante, "nom" | "volume">;
  }[] = [
    ...(facile
      ? [
          {
            niveau: "facile" as const,
            titre: "Plus facile",
            v: avecVariante(exercice, "facile"),
          },
        ]
      : []),
    { niveau: undefined, titre: "Prévue", v: exercice },
    ...(dure
      ? [
          {
            niveau: "dure" as const,
            titre: "Plus dure",
            v: avecVariante(exercice, "dure"),
          },
        ]
      : []),
  ];

  return (
    <View style={[styles.zone, { paddingLeft: retrait }]}>
      {options.map((o) => {
        const choisie = pacte ? o.niveau === "dure" : o.niveau === choix; // le pacte en attente prend la main
        return (
          <Touchable
            key={o.titre}
            libelle={`${o.titre} : ${o.v.nom}`}
            onPress={() => {
              Haptics.selectionAsync();
              if (o.niveau === "dure") setPacte(true);
              else {
                setPacte(false);
                onChoisir(o.niveau);
              }
            }}
            style={[
              styles.option,
              { borderColor: choisie ? THEME.accent : BORDURE },
            ]}
          >
            <Text
              style={[
                styleTexte(12, true),
                styles.capitale,
                { color: THEME.texteDoux },
              ]}
            >
              {o.titre}
            </Text>
            <Text style={[styleTexte(15, true), { color: THEME.texte }]}>
              {o.v.nom}
            </Text>
            {o.v.volume ? (
              <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>
                {o.v.volume}
              </Text>
            ) : null}
          </Touchable>
        );
      })}
      {dure && (
        <Pacte
          visible={pacte}
          variante={avecVariante(exercice, "dure")}
          onFermer={() => setPacte(false)}
          onSigner={() => onChoisir("dure")}
        />
      )}
    </View>
  );
}

// Le pacte s'ouvre dans une fenêtre par-dessus la séance (choix de Curtis, 12/12) : plus de page qui
// défile sous le doigt pendant qu'on glisse, et le moment a sa place à lui.
function Pacte({
  visible,
  variante,
  onFermer,
  onSigner,
}: {
  visible: boolean;
  variante: Variante;
  onFermer: () => void;
  onSigner: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onFermer}
      statusBarTranslucent
    >
      <View style={styles.fondFenetre}>
        <Verre
          theme={THEME}
          rayon={34}
          liquide
          relief
          intensite={80}
          style={styles.fenetre}
        >
          <Text
            style={[
              styleTexte(12, true),
              styles.capitale,
              { color: THEME.texteDoux },
            ]}
          >
            Variante dure
          </Text>
          <Text style={[styleTitre(30), { color: THEME.texte, marginTop: 6 }]}>
            Tu t’apprêtes à devenir meilleur.
          </Text>
          <Text style={[styleTexte(15), { color: THEME.texte, marginTop: 14 }]}>
            Je prends <Text style={styleTexte(15, true)}>{variante.nom}</Text>
            {variante.volume ? `, ${variante.volume}` : ""}. J’accepte et
            j’assume : je vais au bout, fatigué ou pas, sans revenir en arrière.
          </Text>
          <Text
            style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 8 }]}
          >
            Une seule exception : une vraie douleur. Là, j’arrête et je demande
            un avis médical.
          </Text>
          <Glissiere onSigner={onSigner} />
          <Touchable
            libelle="Pas maintenant : garder la variante prévue"
            onPress={onFermer}
            style={styles.plusTard}
          >
            <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>
              Pas maintenant
            </Text>
          </Touchable>
        </Verre>
      </View>
    </Modal>
  );
}

// Léger au début, sec juste avant le bout ; le bout lui-même a sa vibration de réussite.
function forceDuDixieme(dixieme: number): Haptics.ImpactFeedbackStyle {
  if (dixieme <= 3) return Haptics.ImpactFeedbackStyle.Light;
  if (dixieme <= 6) return Haptics.ImpactFeedbackStyle.Medium;
  if (dixieme <= 8) return Haptics.ImpactFeedbackStyle.Heavy;
  return Haptics.ImpactFeedbackStyle.Rigid;
}

// Réglages d'accessibilité qui demandent un geste simple : VoiceOver ou « Réduire les animations ».
// Absents sur le web, d'où la vérification.
function useGesteSimple(): boolean {
  const [lecteur, setLecteur] = useState(false);
  const [reduit, setReduit] = useState(false);
  useEffect(() => {
    const abonnements: { remove: () => void }[] = [];
    // Sur le web, react-native-web répond toujours « lecteur d'écran actif » : on ne l'écoute que sur l'iPhone.
    if (
      Platform.OS !== "web" &&
      typeof AccessibilityInfo.isScreenReaderEnabled === "function"
    ) {
      AccessibilityInfo.isScreenReaderEnabled().then(setLecteur);
      abonnements.push(
        AccessibilityInfo.addEventListener("screenReaderChanged", setLecteur),
      );
    }
    if (typeof AccessibilityInfo.isReduceMotionEnabled === "function") {
      AccessibilityInfo.isReduceMotionEnabled().then(setReduit);
      abonnements.push(
        AccessibilityInfo.addEventListener("reduceMotionChanged", setReduit),
      );
    }
    return () => abonnements.forEach((a) => a.remove());
  }, []);
  return lecteur || reduit;
}

// Glisser pour s'engager (idée prise sur GlassSlideToConfirm de Bilal Gursen, refaite en React Native) :
// le pouce suit le doigt et remplit le rail ; lâché avant le bout, il revient en douceur et rien n'est signé.
function Glissiere({ onSigner }: { onSigner: () => void }) {
  const simple = useGesteSimple();
  const [x] = useState(() => new Animated.Value(0));
  const [course, setCourse] = useState(0); // distance que le pouce peut parcourir
  const [signe, setSigne] = useState(false);

  const signer = () => {
    setSigne(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(onSigner, 350); // le temps de voir la coche avant que la fenêtre se ferme
  };

  const geste = useMemo(
    () => {
      const vibre = { dernier: 0 }; // dernier dixième de la course qui a vibré
      return PanResponder.create({
        onStartShouldSetPanResponder: () => !signe && course > 0,
        onPanResponderTerminationRequest: () => false, // le défilement de la page ne vole pas le geste
        onPanResponderGrant: () => {
          vibre.dernier = 0;
        },
        onPanResponderMove: (_, g) => {
          const position = Math.min(Math.max(g.dx, 0), course);
          x.setValue(position);
          // Une vibration par dixième de course, de plus en plus forte vers le bout (choix de Curtis, 12/12).
          const dixieme = Math.floor((position / course) * 10);
          if (dixieme > vibre.dernier && dixieme < 10)
            Haptics.impactAsync(forceDuDixieme(dixieme));
          vibre.dernier = dixieme;
        },
        onPanResponderRelease: (_, g) => {
          if (g.dx >= course * SEUIL) {
            Animated.timing(x, {
              toValue: course,
              duration: 120,
              useNativeDriver: false,
            }).start();
            signer();
          } else {
            Animated.spring(x, {
              toValue: 0,
              bounciness: 6,
              speed: 14,
              useNativeDriver: false,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(x, {
            toValue: 0,
            bounciness: 6,
            speed: 14,
            useNativeDriver: false,
          }).start();
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- signer ne change que via signe et onSigner
    [course, signe, onSigner, x],
  );

  if (simple) {
    return (
      <Touchable
        libelle="Je m’engage : signer le pacte"
        onPress={signer}
        style={[styles.bouton, { backgroundColor: THEME.accent }]}
      >
        <Icone nom="flame" couleur={THEME.surAccent} taille={18} />
        <Text style={[styleTexte(16, true), { color: THEME.surAccent }]}>
          Je m’engage
        </Text>
      </Touchable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel="Glisse pour t’engager"
      style={styles.rail}
      onLayout={(e) =>
        setCourse(e.nativeEvent.layout.width - POUCE - 2 * MARGE)
      }
    >
      <Animated.View
        style={[
          styles.remplissage,
          { width: Animated.add(x, POUCE + 2 * MARGE) },
        ]}
      />
      <Animated.Text
        style={[
          styleTexte(15, true),
          styles.consigne,
          {
            color: THEME.texte,
            opacity:
              course > 0
                ? x.interpolate({
                    inputRange: [0, course * 0.6],
                    outputRange: [1, 0],
                    extrapolate: "clamp",
                  })
                : 1,
          },
        ]}
      >
        Glisse pour t’engager
      </Animated.Text>
      <Animated.View
        {...geste.panHandlers}
        style={[styles.pouce, { transform: [{ translateX: x }] }]}
      >
        <Icone
          nom={signe ? "check" : "flame"}
          couleur={THEME.texte}
          taille={20}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { gap: 8, paddingBottom: 12 },
  capitale: { textTransform: "uppercase", letterSpacing: 0.8 },
  option: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  // Voile léger : la séance reste visible derrière le verre, qui la réfracte.
  fondFenetre: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(12,13,16,0.2)",
  },
  fenetre: { padding: 22 },
  plusTard: {
    marginTop: 10,
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  rail: {
    marginTop: 16,
    height: POUCE + 2 * MARGE,
    borderRadius: (POUCE + 2 * MARGE) / 2,
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: "rgba(12,13,16,0.10)",
    boxShadow: "inset 0px 1px 3px rgba(12, 13, 16, 0.18)",
  },
  remplissage: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: (POUCE + 2 * MARGE) / 2,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  consigne: { textAlign: "center", paddingLeft: POUCE },
  pouce: {
    position: "absolute",
    left: MARGE,
    width: POUCE,
    height: POUCE,
    borderRadius: POUCE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    boxShadow: "0px 2px 8px rgba(12, 13, 16, 0.22)",
  },
  bouton: {
    marginTop: 14,
    height: 52,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
