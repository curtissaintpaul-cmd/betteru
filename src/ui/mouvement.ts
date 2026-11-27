// Système de mouvement commun (PRD, section 12) : les mêmes durées et les mêmes courbes partout.
//
// - Courbes douces, jamais linéaires ; ressorts sans rebond, sauf quand le geste lui-même
//   avait de l'élan.
// - Rapide : aucune animation ne retarde une action. On anime position, échelle et opacité.
// - « Réduire les animations » de l'iPhone : Reanimated le respecte de lui-même
//   (les animations sautent directement à leur état final).
import { Easing as EasingRN } from 'react-native';
import { Easing, FadeInDown, LinearTransition, ZoomIn } from 'react-native-reanimated';

export const DUREE = {
  rapide: 180, // retour au toucher, case cochée
  normale: 280, // un élément qui change d'état
  lente: 420, // une carte qui se met à jour
} as const;

// Démarre vite et se pose en douceur, comme un objet qu'on lâche.
export const COURBE = Easing.bezier(0.2, 0, 0, 1);
// La même courbe pour les animations de base de React Native (Animated).
export const COURBE_RN = EasingRN.bezier(0.2, 0, 0, 1);

// Ressorts exprimés comme chez Apple : durée de réponse + amortissement (1 = aucun rebond).
export const RESSORT = {
  calme: { duration: 400, dampingRatio: 1 },
  vif: { duration: 300, dampingRatio: 0.8 }, // réservé aux gestes avec de l'élan (case cochée)
} as const;

// Arrivée des éléments d'un écran, l'un après l'autre (décalage court pour ne pas faire attendre).
export function arrivee(rang: number) {
  return FadeInDown.duration(DUREE.normale + 60).delay(rang * 50).easing(COURBE).withInitialValues({
    opacity: 0,
    transform: [{ translateY: 14 }],
  });
}

// Un élément qui apparaît sur place (une case à cocher, un badge).
export const APPARITION = ZoomIn.duration(DUREE.normale).easing(COURBE);

// Quand un élément change de taille, ses voisins glissent au lieu de sauter.
export const GLISSEMENT = LinearTransition.duration(DUREE.normale).easing(COURBE);
