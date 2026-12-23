// « cet iPhone » → « ce téléphone », avec le petit mot qui va devant.
const MOTS: readonly (readonly [RegExp, string])[] = [
  [/\bcet iPhone/g, 'ce téléphone'],
  [/\bde l’iPhone/g, 'du téléphone'],
  [/\bl’iPhone/g, 'le téléphone'],
  [/\bd’iPhone/g, 'de téléphone'],
  [/\biPhone/g, 'téléphone'],
];

export const enTelephone = (texte: string): string => MOTS.reduce((t, [mot, autre]) => t.replace(mot, autre), texte);
