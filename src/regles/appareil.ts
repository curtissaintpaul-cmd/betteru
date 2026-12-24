// « cet iPhone » → « ce téléphone », avec le petit mot qui va devant.
const MOTS: readonly (readonly [RegExp, string])[] = [
  [/\bcet iPhone/g, 'ce téléphone'],
  [/\bde l’iPhone/g, 'du téléphone'],
  [/\bl’iPhone/g, 'le téléphone'],
  [/\bd’iPhone/g, 'de téléphone'],
  [/\biPhone/g, 'téléphone'],
];

export const enTelephone = (texte: string): string => MOTS.reduce((t, [mot, autre]) => t.replace(mot, autre), texte);

// Version d'iOS lue dans l'en-tête du navigateur (version web). « Version/ » d'abord : depuis iOS 26, Safari fige « OS 18_6 » ou « 18_7 ».
// Sans « Version/ » (app ouverte depuis l'icône), la vraie version est inconnue : on le dit.
export function versionIos(navigateur: string): string {
  if (!/iPhone|iPad|iPod|Macintosh/.test(navigateur)) return 'web';
  const exacte = /Version\/(\d+(?:\.\d+)*)/.exec(navigateur);
  if (exacte) return exacte[1];
  const os = /OS (\d+(?:_\d+)*) like Mac/.exec(navigateur)?.[1].replace(/_/g, '.');
  if (!os) return 'web';
  return /^18\.[67](\.|$)/.test(os) ? `${os} ou plus récent` : os;
}
