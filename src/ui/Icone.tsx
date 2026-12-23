// Affiche une icône Tabler (trait fin, couleur au choix).
import type { ComponentType } from 'react';
import type { ColorValue } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

import { ICONES, type ElementIcone, type NomIcone } from './icones-tabler';

type AttributsSvg = { readonly [attribut: string]: string | number };

const COMPOSANTS: Record<ElementIcone[0], ComponentType<AttributsSvg>> = {
  path: Path as unknown as ComponentType<AttributsSvg>,
  circle: Circle as unknown as ComponentType<AttributsSvg>,
  rect: Rect as unknown as ComponentType<AttributsSvg>,
  line: Line as unknown as ComponentType<AttributsSvg>,
  polyline: Polyline as unknown as ComponentType<AttributsSvg>,
};

type Props = {
  nom: NomIcone;
  couleur: ColorValue;
  taille?: number;
  epaisseur?: number;
};

export function Icone({ nom, couleur, taille = 22, epaisseur = 1.8 }: Props) {
  return (
    <Svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke={couleur}
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      // Sur le web, une couche floue « positionnée » se peindrait par-dessus une icône qui ne l'est
      // pas (vu au banc le 28/11). Sur l'iPhone, c'est déjà la valeur par défaut.
      style={{ position: 'relative' }}
    >
      {ICONES[nom].map(([balise, attributs], index) => {
        const Element = COMPOSANTS[balise];
        return <Element key={index} {...attributs} />;
      })}
    </Svg>
  );
}
