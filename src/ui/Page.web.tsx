// Les pages dans un navigateur (23/12), comme sur l'iPhone : une feuille monte du bas et se referme en la tirant, la page
// d'une séance arrive de la droite, l'accueil disparaît en fondu. Expo Router affiche ces pages d'un coup, en cachant celle
// d'avant (son guide « web modals » conseille cette solution) : ici, celle d'avant reste derrière.
//
// À la fermeture, la vraie page est partie tout de suite : c'est sa copie, sans vie, qui finit le mouvement. La navigation
// n'attend donc jamais une animation.
import { useNavigation } from 'expo-router';
import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { THEME } from '../apparence/themes';
import type { Genre, OptionsPage } from './Page';
import { revenir } from './revenir';
import { voiler } from './teinteDuHaut';

const APPLE = 'cubic-bezier(0.32, 0.72, 0, 1)'; // la courbe des feuilles d'iOS
const TEMPS = { entree: 440, sortie: 340, fondu: 260 };
const CACHEE: Record<Genre, Keyframe> = {
  feuille: { transform: 'translateY(100%)' },
  petite: { transform: 'translateY(100%)' },
  bas: { transform: 'translateY(100%)' },
  cote: { transform: 'translateX(100%)' },
  fondu: { opacity: 0 },
};
const EN_PLACE: Keyframe = { transform: 'none', opacity: 1 };
const estFeuille = (genre: Genre) => genre === 'feuille' || genre === 'petite';
const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type OptionsWeb = OptionsPage & { genreWeb?: Genre };
export const page = (genre: Genre, options: OptionsPage = {}): OptionsWeb => ({
  ...options,
  presentation: 'transparentModal',
  contentStyle: { backgroundColor: 'transparent' },
  genreWeb: genre,
});

type Disposition = NonNullable<ComponentProps<typeof import('expo-router').Stack>['screenLayout']>;
export const disposition = (({ children, options }: { children: ReactNode; options: OptionsWeb }) =>
  options.genreWeb ? <PageWeb genre={options.genreWeb}>{children}</PageWeb> : <>{children}</>) as unknown as Disposition;

let derniereArrivee = 0;

function PageWeb({ genre, children }: { genre: Genre; children: ReactNode }) {
  const marges = useSafeAreaInsets();
  const tout = useRef<ViewInstance>(null);
  const voile = useRef<ViewInstance>(null);
  const corps = useRef<ViewInstance>(null);
  const navigation = useNavigation();
  const feuille = estFeuille(genre);

  useLayoutEffect(() => {
    const [racine, ombre, carte] = [tout, voile, corps].map((r) => r.current as unknown as HTMLElement);
    derniereArrivee = performance.now();
    if (feuille) voiler(1);
    // Ouverte par un lien direct, elle n'arrive de nulle part.
    if (navigation.canGoBack() || genre === 'fondu') {
      const fondu = mouvementReduit() || genre === 'fondu';
      const arrivees = [
        carte.animate([fondu ? CACHEE.fondu : CACHEE[genre], EN_PLACE], { duration: fondu ? TEMPS.fondu : TEMPS.entree, easing: APPLE }),
        ombre?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TEMPS.entree, easing: 'ease-out' }),
      ];
      // Le mouvement attend que la page soit dessinée : sinon elle surgit déjà aux trois quarts (filmé par Curtis, 24/12).
      arrivees.forEach((a) => a?.pause());
      requestAnimationFrame(() => requestAnimationFrame(() => arrivees.forEach((a) => a?.play())));
    }
    const arreter = feuille ? tirer(carte, ombre, () => revenir('/aujourdhui')) : undefined;
    return () => {
      arreter?.();
      if (feuille) voiler(-1);
      partir(racine, genre);
    };
    // Une seule fois : à l'arrivée et au départ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!feuille) {
    return (
      <View ref={tout} style={styles.plein}>
        <View ref={corps} style={[styles.plein, { backgroundColor: THEME.fond }]}>{children}</View>
      </View>
    );
  }
  const petite = genre === 'petite';
  const haut = marges.top > 0 ? marges.top : 28;
  return (
    <View ref={tout} style={styles.plein}>
      <View ref={voile} style={[StyleSheet.absoluteFill, styles.voile]}>
        <Pressable accessibilityLabel="Fermer la feuille" tabIndex={-1} onPress={() => revenir('/aujourdhui')} style={styles.plein} />
      </View>
      <View ref={corps} style={[styles.feuille, petite ? { maxHeight: `calc(100% - ${haut}px)` as `${number}%`, paddingBottom: marges.bottom } : { top: haut }]}>
        {/* La feuille s'arrête sous l'heure : son contenu n'a plus à l'éviter */}
        <SafeAreaInsetsContext.Provider value={{ ...marges, top: 0, bottom: petite ? 0 : marges.bottom }}>{children}</SafeAreaInsetsContext.Provider>
        {petite && <View style={styles.poignee} />}
      </View>
    </View>
  );
}

// La copie d'une page qu'on vient de quitter finit de sortir de l'écran.
function partir(racine: HTMLElement, genre: Genre) {
  const lieu = racine.getBoundingClientRect();
  // Reanimated raccroche à la page suivante les éléments qui s'effaçaient encore ici (`exiting`) : ils y passeraient en
  // fantômes. Déjà dans la copie, ils n'en ont pas besoin. À faire avant qu'il regarde, donc avant toute retouche de la page.
  queueMicrotask(() => {
    racine.querySelectorAll<HTMLElement & { isDummy?: boolean; removedAfterAnimation?: boolean }>('*').forEach((e) => {
      if (e.isDummy) e.removedAfterAnimation = true;
    });
  });
  if (!lieu.width || document.hidden) return;
  const copie = racine.cloneNode(true) as HTMLElement;
  const avant = racine.querySelectorAll<HTMLElement>('*');
  const apres = copie.querySelectorAll<HTMLElement>('*');
  const defiles: [HTMLElement, number, number][] = [];
  avant.forEach((e, i) => {
    if (e.scrollTop || e.scrollLeft) defiles.push([apres[i], e.scrollTop, e.scrollLeft]);
    if (e instanceof HTMLCanvasElement) (apres[i] as HTMLCanvasElement).getContext('2d')?.drawImage(e, 0, 0);
    apres[i].removeAttribute('aria-label');
    apres[i].removeAttribute('id');
  });
  copie.inert = true;
  copie.setAttribute('aria-hidden', 'true');
  copie.style.cssText += ';position:fixed;inset:0;z-index:1;pointer-events:none';
  document.body.append(copie);
  defiles.forEach(([e, y, x]) => e.scrollTo({ top: y, left: x, behavior: 'instant' }));
  // Remplacée par une autre page au même instant : elle s'efface sur place au lieu de redescendre.
  const depart = performance.now();
  queueMicrotask(() => {
    const fondu = genre === 'fondu' || mouvementReduit() || derniereArrivee >= depart;
    const carte = copie.lastElementChild as HTMLElement;
    const options: KeyframeAnimationOptions = { duration: fondu ? TEMPS.fondu : TEMPS.sortie, easing: fondu ? 'ease-out' : APPLE, fill: 'forwards' };
    if (copie.children.length > 1) copie.children[0].animate([{ opacity: 0 }], options);
    carte.animate([fondu ? CACHEE.fondu : CACHEE[genre]], options).finished.then(() => copie.remove(), () => copie.remove());
  });
}

// Tirer la feuille vers le bas la referme, comme sur l'iPhone : seulement si son contenu est tout en haut, et jamais depuis
// ce qui se manipule déjà du doigt (la bille de la forme, une réglette).
function tirer(carte: HTMLElement, ombre: HTMLElement, fermer: () => void): () => void {
  let depart: { x: number; y: number; t: number } | null = null;
  let tire = 0;
  const libre = (cible: EventTarget | null) => {
    for (let e = cible as HTMLElement | null; e && e !== carte; e = e.parentElement) {
      if (e.scrollTop > 0 || /INPUT|TEXTAREA/.test(e.tagName) || getComputedStyle(e).touchAction === 'none') return false;
    }
    return true;
  };
  const poser = (y: number, duree: number) => {
    carte.style.transition = duree ? `transform ${duree}ms ${APPLE}` : 'none';
    carte.style.transform = y ? `translateY(${y}px)` : '';
    ombre.style.transition = duree ? `opacity ${duree}ms` : 'none';
    ombre.style.opacity = String(1 - Math.min(1, y / carte.offsetHeight));
  };
  const debut = (e: TouchEvent) => {
    depart = e.touches.length === 1 && libre(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp } : null;
    tire = 0;
  };
  const suite = (e: TouchEvent) => {
    if (!depart) return;
    const dx = e.touches[0].clientX - depart.x;
    const dy = e.touches[0].clientY - depart.y;
    if (!tire && (dy <= 0 || Math.abs(dx) > dy)) {
      if (Math.abs(dx) + Math.abs(dy) > 6) depart = null; // ce doigt défile ou glisse sur le côté
      return;
    }
    if (!e.cancelable) return;
    e.preventDefault();
    tire = Math.max(1, dy);
    poser(tire, 0);
  };
  const fin = (e: TouchEvent) => {
    if (depart && tire) {
      const vitesse = tire / Math.max(1, e.timeStamp - depart.t);
      if (tire > carte.offsetHeight * 0.28 || (tire > 40 && vitesse > 0.55)) fermer();
      else poser(0, 300);
    }
    depart = null;
    tire = 0;
  };
  carte.addEventListener('touchstart', debut, { passive: true });
  carte.addEventListener('touchmove', suite, { passive: false });
  carte.addEventListener('touchend', fin);
  carte.addEventListener('touchcancel', fin);
  return () => {
    carte.removeEventListener('touchstart', debut);
    carte.removeEventListener('touchmove', suite);
    carte.removeEventListener('touchend', fin);
    carte.removeEventListener('touchcancel', fin);
  };
}

const styles = StyleSheet.create({
  plein: { flex: 1 },
  voile: { backgroundColor: 'rgba(12, 13, 16, 0.32)' },
  feuille: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden', borderTopLeftRadius: 38, borderTopRightRadius: 38, backgroundColor: THEME.fond },
  poignee: { position: 'absolute', top: 8, alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: THEME.texte, opacity: 0.22 },
});
