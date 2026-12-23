// Un bug ou une idée, envoyé au casier (table « signalements », écriture seule). L'identifiant vient de la page :
// renvoyer après une coupure ne crée pas de doublon.
import { supabase } from './supabase';

export type Genre = 'bug' | 'idee';

const DEJA_RECU = '23505'; // même identifiant : le premier envoi était bien arrivé

export async function envoyerSignalement(s: { id: string; genre: Genre; texte: string; contexte: Record<string, string | number> }): Promise<void> {
  const { error } = await supabase.from('signalements').insert(s);
  if (error && error.code !== DEJA_RECU) throw new Error(error.message);
}
