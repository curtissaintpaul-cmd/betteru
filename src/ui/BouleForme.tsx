// La boule de la forme du jour : une sphère de verre liquide dessinée par la puce graphique (Skia), qui bouge
// doucement et change de couleur avec les réponses. Le web n'a pas Skia : il montre une bille fixe (BouleForme.web.tsx).
import { Canvas, Fill, Shader, Skia, useClock } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';

import { Bille } from './Bille';
import { useMouvementReduit } from './Defilement';

// t : le temps, c : la couleur, r : la taille en pixels. Des ondes déforment la surface, puis viennent le bord
// plus clair, le reflet du haut et une ombre douce ; hors du disque, transparent.
const LIQUIDE = Skia.RuntimeEffect.Make(`uniform float t; uniform float3 c; uniform float r;
half4 main(float2 q) {
  float2 p = (q * 2. - r) / r * 1.03; p.y = -p.y;
  float d = length(p); float z = sqrt(max(0., 1. - d * d));
  float2 u = p * (.55 + .55 * z) * 1.5;
  for (int i = 1; i < 5; i++) { float f = float(i); u.x += .5 / f * sin(f * 1.6 * u.y + t * .6 + f * 1.3); u.y += .5 / f * cos(f * 1.4 * u.x + t * .45 + f); }
  float v = .5 + .5 * sin(u.x * 1.8 + u.y * 1.3); float w = .5 + .5 * sin(u.y * 2.2 - u.x + t * .3);
  float3 k = mix(c, mix(c, float3(1.), .78), smoothstep(.25, .95, v));
  k = mix(k, c * float3(.92, .72, .78), smoothstep(.55, 1., w) * .55);
  float b = pow(1. - z, 2.6); k = mix(k, float3(1.), b * (.28 + .55 * smoothstep(-.2, 1., p.y)));
  k += float3(1.) * (.85 * (1. - smoothstep(0., .34, length((p - float2(-.36, .56)) * float2(1., 1.9)))));
  float a = 1. - smoothstep(.975, 1., d);
  return half4(half3(min(k, 1.) * a), a);
}`);

const rvb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function BouleForme({ couleur, taille }: { couleur: string; taille: number }) {
  const reduit = useMouvementReduit();
  const horloge = useClock();
  const teinte = useSharedValue(rvb(couleur));
  useEffect(() => {
    teinte.set(withTiming(rvb(couleur), { duration: 600 }));
  }, [couleur, teinte]);
  const reglages = useDerivedValue(() => ({ t: 3 + (reduit ? 0 : horloge.get() / 1000), c: teinte.get(), r: taille }));

  if (!LIQUIDE) return <Bille couleur={couleur} taille={taille} />;
  return (
    <Canvas style={{ width: taille, height: taille }}>
      <Fill>
        <Shader source={LIQUIDE} uniforms={reglages} />
      </Fill>
    </Canvas>
  );
}
