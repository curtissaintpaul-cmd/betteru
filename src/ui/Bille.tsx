// La petite bille de verre de la forme du jour : sa couleur dit comment on va, grise tant qu'on n'a pas répondu.
import { useId } from 'react';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { GRIS_FORME } from '../apparence/themes';

export function Bille({ couleur, taille }: { couleur: string | null; taille: number }) {
  const id = useId().replace(/:/g, ''); // un dégradé par dessin : deux billes ne se volent pas leurs couleurs
  return (
    <Svg width={taille} height={taille} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={`bas${id}`} cx="50%" cy="112%" r="70%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.75} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`eclat${id}`} cx="32%" cy="26%" r="34%">
          <Stop offset="0.2" stopColor="#FFFFFF" stopOpacity={1} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={50} fill={couleur ?? GRIS_FORME} />
      <Circle cx={50} cy={50} r={50} fill={`url(#bas${id})`} />
      <Circle cx={50} cy={50} r={50} fill={`url(#eclat${id})`} />
    </Svg>
  );
}
