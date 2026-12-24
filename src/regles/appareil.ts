// « cet iPhone » → « ce téléphone », avec le petit mot qui va devant.
const MOTS: readonly (readonly [RegExp, string])[] = [
  [/\bcet iPhone/g, 'ce téléphone'],
  [/\bde l’iPhone/g, 'du téléphone'],
  [/\bl’iPhone/g, 'le téléphone'],
  [/\bd’iPhone/g, 'de téléphone'],
  [/\biPhone/g, 'téléphone'],
];

export const enTelephone = (texte: string): string => MOTS.reduce((t, [mot, autre]) => t.replace(mot, autre), texte);

// Version d'iOS lue dans l'en-tête du navigateur (version web). « Version/ » d'abord : depuis iOS 26, Safari fige « OS 18_6 ».
export function versionIos(navigateur: string): string {
  if (!/iPhone|iPad|iPod|Macintosh/.test(navigateur)) return 'web';
  const trouve = /Version\/(\d+(?:\.\d+)*)/.exec(navigateur) ?? /OS (\d+(?:_\d+)*) like Mac/.exec(navigateur);
  return trouve ? trouve[1].replace(/_/g, '.') : 'web';
}
