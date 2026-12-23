// La même chose pour un navigateur (23/12) : Safari ne l'applique pas aux sites, mais il la donne. La police
// « -apple-system-body » mesure 17 au réglage normal, 14 au plus petit. Sans ça, les textes du site sont plus gros que ceux
// de l'app, et passent à la ligne. Ailleurs (Android, ordinateur), le navigateur s'en charge.
function mesurer(): number {
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent) || !CSS.supports('font', '-apple-system-body')) return 1;
  const essai = document.createElement('span');
  essai.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden';
  document.body.append(essai);
  const taille = parseFloat(getComputedStyle(essai).fontSize);
  essai.remove();
  return taille > 0 ? Math.min(1.4, taille / 17) : 1;
}
export const ECHELLE = mesurer();
