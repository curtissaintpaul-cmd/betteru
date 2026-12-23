// Dans un navigateur (23/12), les photos arrivent par Internet : on demande celles de l'accueil dès le choix du profil, pour
// que la première page ne s'ouvre pas sur un fond vide.
import { useEffect } from 'react';
import type { ImageSourcePropType } from 'react-native';

import { decorDeCourse, decorDeSalle, SCENES } from '../apparence/affiches';
import type { Sport } from '../regles/onboarding';

const gardees: HTMLImageElement[] = []; // sans ça, le navigateur peut les oublier avant de s'en servir

export function useScenesDavance(sexe?: 'homme' | 'femme', sport?: Sport): void {
  useEffect(() => {
    if (!sexe) return;
    for (const decor of [decorDeSalle(sport), 'repos', decorDeCourse(sport)] as const) {
      const { decor: fond, devant } = SCENES[decor][sexe];
      for (const source of [fond, devant] as ImageSourcePropType[]) {
        const adresse = (source as { uri?: string }).uri;
        if (!adresse || gardees.some((g) => g.dataset.adresse === adresse)) continue;
        const image = new Image();
        image.dataset.adresse = adresse;
        image.src = adresse;
        image.decode().catch(() => undefined);
        gardees.push(image);
      }
    }
  }, [sexe, sport]);
}
