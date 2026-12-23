// Revenir à l'écran d'avant. Sur le web, une page rechargée ou ouverte par un lien direct n'a rien derrière
// elle : on va alors à l'écran de secours, sinon la croix ne ferait rien. Sur l'iPhone, c'est le retour habituel.
import { router, type Href } from 'expo-router';

export const revenir = (secours: Href): void => (router.canGoBack() ? router.back() : router.replace(secours));
