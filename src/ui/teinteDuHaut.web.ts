// La couleur derrière l'heure et la batterie, dans l'app installée depuis un navigateur (23/12).
// Depuis iOS 26, l'iPhone floute le haut de ces apps, titres compris, sauf si un bandeau de couleur unie s'y trouve
// (#bandeau, dans public/index.html ; sa hauteur vient de Marges.web.tsx). Chaque page lui donne sa couleur ; une photo donne celle de son bord haut.
// Sur Android, la même couleur va à la barre de l'heure.
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import type { ColorValue, ImageSourcePropType } from 'react-native';

import { teindreLeHaut } from '../apparence/double.web';

// La couleur moyenne du haut d'une image. Téléphone en clair : l'heure est écrite en noir, donc jamais trop sombre.
const MILIEU = 122;
const telephoneSombre = window.matchMedia('(prefers-color-scheme: dark)');
const connues = new Map<string, Promise<number[] | null>>();
function hautDe(adresse: string): Promise<number[] | null> {
  let c = connues.get(adresse);
  if (!c) {
    c = (async () => {
      const image = new Image();
      image.src = adresse;
      await image.decode();
      const toile = document.createElement('canvas');
      toile.width = toile.height = 1;
      const d = toile.getContext('2d');
      if (!d) return null;
      d.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight * 0.08, 0, 0, 1, 1);
      return [...d.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    })().catch(() => null);
    connues.set(adresse, c);
  }
  return c;
}

function lisible(brute: number[], voile: number): string {
  const rvb = brute.map((v) => v * voile);
  const ecart = MILIEU - (rvb[0] + rvb[1] + rvb[2]) / 3;
  const ajout = telephoneSombre.matches ? Math.min(0, ecart) : Math.max(0, ecart);
  return `rgb(${rvb.map((v) => Math.round(Math.max(0, Math.min(255, v + ajout)))).join(',')})`;
}

// Sans couleur : le fond de l'app. `voile` : ce qui reste de clarté sous le voile sombre posé sur la photo (scènes : 60 %).
export function useTeinteDuHaut(couleur?: ColorValue | null, image?: ImageSourcePropType, voile = 0.6): void {
  const devant = useIsFocused();
  const adresse = (image as { uri?: string } | undefined)?.uri;
  const teinte = couleur ? String(couleur) : null;
  useEffect(() => {
    if (!devant) return;
    let actif = true;
    if (adresse) void hautDe(adresse).then((c) => actif && teindreLeHaut(c && lisible(c, voile)));
    else teindreLeHaut(teinte);
    return () => {
      actif = false;
    };
  }, [devant, adresse, teinte, voile]);
}

// Une feuille assombrit ce qu'elle recouvre, le haut compris.
let feuilles = 0;
export function voiler(n: 1 | -1): void {
  feuilles += n;
  document.documentElement.toggleAttribute('data-feuille', feuilles > 0);
}
