// Le bouton « Retour » d'Android, dans la version web : il fait ce qu'on lui demande au lieu de quitter l'écran.
// L'iPhone n'a pas ce bouton, et ni Safari ni l'app iPhone ne connaissent cet outil : là-bas, il ne se passe rien.
import { useEffect, useRef } from 'react';

type Veilleur = { onclose: (() => void) | null; destroy: () => void };

// `etape` change à chaque écran : l'outil ne sert qu'une fois, on en prend un neuf.
export function useRetourAndroid(actif: boolean, etape: number, retour: () => void) {
  const action = useRef(retour);
  useEffect(() => {
    action.current = retour;
  });
  useEffect(() => {
    const Outil = (globalThis as { CloseWatcher?: new () => Veilleur }).CloseWatcher;
    if (!actif || !Outil) return;
    const veilleur = new Outil();
    veilleur.onclose = () => action.current();
    return () => {
      veilleur.onclose = null;
      veilleur.destroy();
    };
  }, [actif, etape]);
}
