// Adresse inconnue → accueil. Dans Snack, l'app démarre parfois sur l'adresse de Snack lui-même
// (« Unmatched Route », vu au banc d'essai le 27/11) : on retombe simplement sur l'accueil.
import { Redirect } from 'expo-router';

export default function AdresseInconnue() {
  return <Redirect href="/" />;
}
