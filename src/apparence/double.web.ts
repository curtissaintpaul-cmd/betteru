// La même chose pour un navigateur (23/12) : chaque couleur double devient une variable de la page, qui a une valeur de jour
// et une valeur de nuit. Changer `data-nuit` sur la page les change toutes d'un coup, feuilles de style comprises.
import { useSyncExternalStore } from 'react';
import type { ColorValue } from 'react-native';

import type { Apparence } from './double';

const page = document.documentElement;
const regles = document.head.appendChild(document.createElement('style')).sheet;
const connues = new Set<string>();

export function double(jour: string, nuit: string): ColorValue {
  const nom = `--c-${`${jour}_${nuit}`.replace(/[^\w]+/g, '-')}`;
  if (!connues.has(nom)) {
    connues.add(nom);
    regles?.insertRule(`:root{${nom}:${jour}}`, regles.cssRules.length);
    regles?.insertRule(`:root[data-nuit]{${nom}:${nuit}}`, regles.cssRules.length);
  }
  return `var(${nom})`;
}

// « Auto » suit le réglage clair ou sombre du téléphone, même s'il change pendant que l'app est ouverte.
const telephone = window.matchMedia('(prefers-color-scheme: dark)');
const abonnes = new Set<() => void>();
let choix: Apparence = 'auto';
const estNuit = (): boolean => (choix === 'auto' ? telephone.matches : choix === 'dark');

// Le fond de la page et la barre de Safari : public/index.html les règle avant l'arrivée de l'app, sur le téléphone seul.
const FOND = { jour: '#EEF0F3', nuit: '#101216' };

// La couleur du haut de la page ouverte (voir ui/teinteDuHaut.web.ts) ; null : le fond de l'app.
let haut: string | null = null;
export function teindreLeHaut(couleur: string | null, photo = false): void {
  page.style.setProperty('--fondu-haut', photo ? '1' : '0'); // le bandeau se fond dans la photo
  if (couleur === haut) return;
  haut = couleur;
  peindre();
}

function peindre(): void {
  const fond = FOND[estNuit() ? 'nuit' : 'jour'];
  page.toggleAttribute('data-nuit', estNuit());
  page.style.colorScheme = estNuit() ? 'dark' : 'light'; // le clavier et les petits éléments de Safari suivent
  page.style.backgroundColor = fond;
  document.body.style.backgroundColor = fond;
  page.style.setProperty('--bandeau', haut ?? fond);
  // Android colore la barre de l'heure avec cette balise, qui ne connaît pas les variables.
  const simple = haut && !haut.startsWith('var(') ? haut : fond;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => { m.content = simple; });
  abonnes.forEach((prevenir) => prevenir());
}
telephone.addEventListener('change', peindre);
peindre();

export function appliquerApparence(a: Apparence): void {
  choix = a;
  peindre();
}

const suivre = (prevenir: () => void): (() => void) => {
  abonnes.add(prevenir);
  return () => abonnes.delete(prevenir);
};
export const useNuit = (): boolean => useSyncExternalStore(suivre, estNuit);
