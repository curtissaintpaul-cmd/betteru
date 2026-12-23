// Quel chemin montrer pour installer BetterU ? Il change d'un téléphone à l'autre (vérifié le 23/12) :
// - Safari 27 et plus : « Partager » est rangé dans les trois traits, à gauche de l'adresse (filmé sur l'iPhone de Curtis) ;
// - Safari 26 : dans ••• ;
// - Safari plus ancien : le bouton Partager est en bas, au milieu ;
// - iPad et Chrome sur iPhone : il est en haut à droite ;
// - une page ouverte dans Instagram, Messenger… ne sait pas installer : il faut d'abord Safari ;
// - Android : Chrome installe tout seul, avec un bouton. Sinon, un menu, rangé ailleurs dans le navigateur de Samsung.
// Chacun peut aussi déplacer la barre dans les réglages de Safari : d'où CHOIX, quand le bouton annoncé n'est pas là.
export type Depart = 'traits' | 'menu' | 'barre' | 'haut';
export type Chemin = Depart | 'autre' | 'android';
export type Geste = 'traits' | 'menu' | 'barre' | 'haut' | 'partager' | 'plus' | 'liste' | 'ajouter' | 'fini';

const APPLIS = /FBAN|FBAV|Instagram|Messenger|Snapchat|TikTok|musical_ly|Bytedance|LinkedInApp|GSA\/|FxiOS|EdgiOS|OPiOS|DuckDuckGo/;

export function cheminPour(navigateur: string, tactile: boolean): Chemin | null {
  if (/Android/.test(navigateur)) return APPLIS.test(navigateur) || /; wv\)/.test(navigateur) ? 'autre' : 'android'; // wv : page ouverte dans une app
  const ipad = /iPad/.test(navigateur) || (/Macintosh/.test(navigateur) && tactile); // un iPad se présente comme un Mac
  if (!ipad && !/iPhone|iPod/.test(navigateur)) return null; // un ordinateur
  if (APPLIS.test(navigateur)) return 'autre';
  if (/CriOS/.test(navigateur)) return 'haut';
  const version = /Version\/(\d+)/.exec(navigateur)?.[1]; // « iPhone OS 18_6 » reste figé : seul Version/ dit vrai
  if (!version) return 'autre';
  if (ipad) return 'haut';
  if (Number(version) >= 27) return 'traits';
  return Number(version) === 26 ? 'menu' : 'barre';
}

export const CHOIX: readonly { depart: Depart; texte: string }[] = [
  { depart: 'traits', texte: 'Trois traits, à gauche de l’adresse' },
  { depart: 'menu', texte: 'Trois points, à droite de l’adresse' },
  { depart: 'barre', texte: 'Un carré avec une flèche vers le haut' },
];

export const GESTES: Record<Depart, readonly Geste[]> = {
  traits: ['traits', 'partager', 'plus', 'liste', 'ajouter', 'fini'],
  menu: ['menu', 'partager', 'plus', 'liste', 'ajouter', 'fini'],
  barre: ['barre', 'liste', 'ajouter', 'fini'],
  haut: ['haut', 'liste', 'ajouter', 'fini'],
};

export const CONSIGNES: Record<Geste, string> = {
  traits: 'Touche les trois traits, à gauche de l’adresse.',
  menu: 'Touche les trois points, en bas à droite.',
  barre: 'Touche le bouton Partager, en bas au milieu.',
  haut: 'Touche le bouton Partager, en haut à droite.',
  partager: 'Puis « Partager ».',
  plus: 'Touche « En voir plus », le dernier rond.',
  liste: 'Touche « Sur l’écran d’accueil », plus bas dans la liste.',
  ajouter: 'Ne change rien, et touche « Ajouter ».',
  fini: 'Et voilà, BetterU est une app.',
};
