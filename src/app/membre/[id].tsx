// Quelqu'un de l'équipe, en grand (maquette validée le 23/12) : son nom, sa dernière séance, sa semaine et ses statues ;
// lui envoyer un bravo ou lui écrire. Ouvert depuis l'onglet Équipe. Sur sa propre page : aller à sa vitrine.
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tenueDe } from '../../apparence/images';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useEquipe } from '../../donnees/equipe';
import { useEtat } from '../../donnees/etat';
import { aSaluer, dernierFait, pointsDe } from '../../regles/equipe';
import { statueDe } from '../../regles/statues';
import { jourLocal } from '../../regles/validation';
import { EquipeEnGrand } from '../../ui/EquipeEnGrand';
import { Fermer } from '../../ui/Fermer';
import { Icone } from '../../ui/Icone';
import { dire } from '../../ui/MotBref';
import { Points } from '../../ui/Points';
import { Statue } from '../../ui/Statue';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const PANNEAU = 292; // la phrase, les points, les statues et les boutons

export default function EcranMembre() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const marges = useSafeAreaInsets();
  const [hauteur, setHauteur] = useState(0);
  const { compte } = useEtat();
  const { equipe, messages, gagnees, encourager } = useEquipe();
  const membre = equipe?.membres.find((m) => m.id === id);
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/equipe'));

  if (!membre || !compte) {
    // `key` : le navigateur ne mesure une vue qu'à sa création ; sans elle, l'écran suivant reste vide.
    return (
      <View key="attente" style={[styles.page, styles.absent]}>
        <Text style={[styleTexte(16), { color: THEME.texte }]}>Cette personne n’est plus dans ton équipe.</Text>
        <Fermer onPress={fermer} />
      </View>
    );
  }

  const moi = membre.id === compte;
  const maintenant = new Date();
  const aujourdhui = jourLocal(maintenant);
  const salut = aSaluer(membre, messages, compte, aujourdhui);
  // Les miennes viennent de l'iPhone : une statue gagnée à l'instant y est déjà.
  const statues = (moi ? gagnees : membre.statues).map((s) => statueDe(s.cle)).filter((s) => s !== undefined);
  const bravo = async () => {
    if (!(await encourager('Bravo', [membre.id]))) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    dire(`Bravo envoyé à ${membre.prenom}`);
  };

  return (
    <View style={styles.page} onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}>
      {hauteur > 0 && (
        <EquipeEnGrand personnes={[{ id: membre.id, tenue: tenueDe(membre), libelle: membre.prenom }]} nom={membre.prenom} haut={78} bas={hauteur - marges.bottom - PANNEAU} />
      )}
      <View style={styles.croix}><Fermer onPress={fermer} /></View>

      <View style={[styles.panneau, { bottom: marges.bottom + 8 }]}>
        <Text style={[styleTitre(26), { color: THEME.texte }]} numberOfLines={2}>{dernierFait(membre, maintenant)}</Text>
        <Points jours={pointsDe(membre, aujourdhui)} />
        <View style={styles.statues}>
          {statues.length === 0 ? (
            <Text style={[styleTexte(15), { color: THEME.texteDoux }]}>{moi ? 'Ta première statue arrive avec ta première séance.' : 'Pas encore de statue.'}</Text>
          ) : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {statues.map((s) => (
                  <Touchable key={s.cle} libelle={`${s.nom}. Ouvrir`} onPress={() => router.push({ pathname: '/statue/[cle]', params: { cle: s.cle, de: membre.id } })}>
                    <Statue cle={s.cle} sexe={membre.sexe} hauteur={100} />
                  </Touchable>
                ))}
              </ScrollView>
              <Text style={[styleTexte(14, true), { color: THEME.texteDoux }]}>{statues.length} statue{statues.length > 1 ? 's' : ''}</Text>
            </>
          )}
        </View>
        <View style={styles.boutons}>
          {moi ? (
            <Bouton texte="Voir ta vitrine" onPress={() => router.push('/vitrine')} />
          ) : (
            <>
              {salut === 'non' ? (
                <Bouton texte={`Écrire à ${membre.prenom}`} onPress={() => router.push({ pathname: '/ecrire', params: { pour: membre.id } })} />
              ) : (
                <Bouton texte={salut === 'fait' ? 'Bravo envoyé' : 'Envoyer un bravo'} desactive={salut === 'fait'} onPress={() => void bravo()} />
              )}
              {salut !== 'non' && (
                <Touchable libelle={`Écrire à ${membre.prenom}`} onPress={() => router.push({ pathname: '/ecrire', params: { pour: membre.id } })}>
                  <Verre rayon={29} style={styles.rond}><Icone nom="message-circle" couleur={THEME.texte} taille={23} /></Verre>
                </Touchable>
              )}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

function Bouton({ texte, desactive, onPress }: { texte: string; desactive?: boolean; onPress: () => void }) {
  return (
    <Touchable libelle={texte} desactive={desactive} onPress={onPress} style={[styles.bouton, desactive && { opacity: 0.35 }]}>
      <Text style={[styleTexte(17, true), { color: THEME.surAccent }]}>{texte}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: THEME.fond, overflow: 'hidden' },
  absent: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  croix: { position: 'absolute', top: 16, right: 16 },
  panneau: { position: 'absolute', left: 16, right: 16, height: PANNEAU - 24, justifyContent: 'flex-end' },
  statues: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, minHeight: 100, marginTop: 14, marginBottom: 16 },
  rail: { alignItems: 'flex-end', gap: 12 },
  boutons: { flexDirection: 'row', gap: 10 },
  bouton: { flex: 1, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.accent },
  rond: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
});
