// Onglet Duo (PRD, section 9 ; choix de Curtis, 30/11).
//
// De haut en bas : la semaine des deux (fait ou rien, jamais « pas fait »), encourager l'autre
// (phrases prêtes qui remplissent le champ, ou texte libre), les messages, le fil des séances faites,
// et ce que l'autre voit de toi. Aucune donnée privée n'arrive jusqu'ici : la vitrine ne contient
// que faite, type, durée, bien passée.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Image, type ImageSourcePropType, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { imageDuo, type Profil } from '../../apparence/images';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { THEME } from '../../apparence/themes';
import { useDuo } from '../../donnees/duo';
import { useEtat } from '../../donnees/etat';
import { faitsEnsemble } from '../../regles/ensemble';
import { detailActivite, PHRASES_PRETES, quandEnClair, semaineDe, type JourDuo } from '../../regles/duo';
import { jourEnClair } from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { FondFlou } from '../../ui/FondFlou';
import { Icone } from '../../ui/Icone';
import { ARRIVEE_TARDIVE, arrivee, RESSORT } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const BORDURE = 'rgba(12,13,16,0.14)';
const FIL_MAX = 20;

export default function OngletDuo() {
  const marges = useSafeAreaInsets();
  const { pret, profil, moi, compte } = useEtat();
  const duo = useDuo();
  const [actualisation, setActualisation] = useState(false);
  const maintenant = new Date();
  const aujourdhui = jourLocal(maintenant);

  if (!profil || !compte) return pret ? <Redirect href="/" /> : null;
  const autre = duo.autre;
  const prenomAutre = autre?.prenom ?? '…';
  const ecrire = (texte?: string) => router.push(texte ? { pathname: '/ecrire', params: { texte } } : '/ecrire');

  const rafraichir = async () => {
    setActualisation(true);
    await duo.actualiser();
    setActualisation(false);
  };

  const nomDe = (id: string): Profil | 'Toi' => (id === compte || !autre ? 'Toi' : autre.prenom);
  const imageMoi = imageDuo(profil, moi?.portrait);
  const imageAutre = autre ? imageDuo(autre.prenom, autre.portrait) : imageMoi;
  const avatarDe = (id: string) => (id === compte ? imageMoi : imageAutre);

  const semaineMoi = semaineDe(duo.fil, compte, aujourdhui);
  const semaineAutre = autre?.id ? semaineDe(duo.fil, autre.id, aujourdhui) : null;
  // Compteur « faits ensemble » (P13) : jamais de « raté », seulement ce qui a été fait à plusieurs.
  const ensemble = faitsEnsemble(duo.fil, compte);

  const petit = (fort = false) => [styleTexte(13, fort), { color: THEME.texteDoux }];
  const corps = (fort = false) => [styleTexte(16, fort), { color: THEME.texte }];

  return (
    <View style={styles.page}>
      <FondFlou />
        <ScrollView
          contentContainerStyle={{ paddingTop: marges.top + 12, paddingBottom: marges.bottom + 100, paddingHorizontal: 20, gap: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={actualisation} onRefresh={rafraichir} tintColor={THEME.texteDoux} />}
        >
          <Animated.View entering={arrivee(0)} style={styles.entete}>
            <Text style={[styleTitre(34), { color: THEME.texte, flex: 1 }]}>Duo</Text>
            <View style={styles.avatars}>
              <Image source={imageMoi} style={[styles.avatar, { borderColor: THEME.bordure }]} />
              {autre && <Image source={imageAutre} style={[styles.avatar, styles.avatarDecale, { borderColor: THEME.bordure }]} />}
            </View>
          </Animated.View>

          {duo.statut === 'hors-ligne' && (
            <View style={[styles.ligne, { paddingHorizontal: 4 }]}>
              <Icone nom="cloud-off" couleur={THEME.texteDoux} taille={16} />
              <Text style={[petit(), { flex: 1 }]}>Pas de réseau : voici ce que l’iPhone avait gardé.</Text>
            </View>
          )}

          {/* La semaine des deux : fait ou rien */}
          <Animated.View entering={arrivee(1)}>
            <Verre theme={THEME} rayon={24} relief style={styles.carte}>
              <Text style={[petit(true), styles.capitale]}>Cette semaine</Text>
              <LigneSemaine lettres avatar={imageMoi} nom="Toi" jours={semaineMoi.jours} faites={semaineMoi.faites} />
              {autre && semaineAutre && <LigneSemaine avatar={imageAutre} nom={autre.prenom} jours={semaineAutre.jours} faites={semaineAutre.faites} />}
              <Text style={[petit(), { marginTop: 12 }]}>Seulement les séances faites et validées dans l’app.</Text>
              <View style={[styles.ligne, styles.ensemble, { borderColor: BORDURE }]}>
                <Icone nom="users" couleur={THEME.texte} taille={20} />
                <Text style={[corps(true), { flex: 1 }]}>Faits ensemble</Text>
                <Text style={[styleTitre(22), { color: THEME.texte }]}>{ensemble}</Text>
              </View>
              <Text style={[petit(), { marginTop: 4 }]}>
                {ensemble === 0 ? 'Proposez-vous l’open gym ensemble depuis Aujourd’hui.' : 'Open gym faits à plusieurs, depuis le début.'}
              </Text>
            </Verre>
          </Animated.View>

          {/* Encourager */}
          <Animated.View entering={arrivee(2)}>
            <Verre theme={THEME} rayon={24} relief style={styles.carte}>
              <View style={styles.ligne}>
                <Icone nom="heart" couleur={THEME.texte} taille={20} />
                <Text style={[corps(true), { flex: 1 }]}>Encourager {prenomAutre}</Text>
              </View>
              {/* Le champ ouvre la page d'écriture (retour du 01/12 : ici, le clavier cachait le texte). */}
              <View style={styles.phrases}>
                {PHRASES_PRETES.map((phrase) => (
                  <Touchable key={phrase} libelle={`Écrire « ${phrase} » à ${prenomAutre}`} onPress={() => ecrire(phrase)}>
                    <View style={[styles.phrase, { borderColor: BORDURE }]}>
                      <Text style={[styleTexte(14), { color: THEME.texte }]}>{phrase}</Text>
                    </View>
                  </Touchable>
                ))}
              </View>
              <Touchable libelle={`Écrire un mot à ${prenomAutre}`} onPress={() => ecrire()}>
                <View style={[styles.champ, { borderColor: BORDURE }]}>
                  <Text style={[styleTexte(16), styles.saisie, { color: THEME.texteDoux }]}>Ou écris le tien</Text>
                  <View style={[styles.envoyer, { backgroundColor: THEME.accent }]}>
                    <Icone nom="pencil" couleur={THEME.surAccent} taille={18} />
                  </View>
                </View>
              </Touchable>
            </Verre>
          </Animated.View>

          {/* Messages */}
          {duo.messages.length > 0 && (
            <Animated.View entering={ARRIVEE_TARDIVE}>
              <Verre theme={THEME} rayon={24} relief style={styles.carte}>
                <Text style={[petit(true), styles.capitale, { marginBottom: 4 }]}>Messages</Text>
                {duo.messages.slice(0, 10).map((m) => {
                  const recu = m.de !== compte;
                  return (
                    <View key={m.id} style={styles.message}>
                      <Image source={avatarDe(m.de)} style={styles.petitAvatar} />
                      <View style={{ flex: 1 }}>
                        <Text style={corps(recu)}>{m.texte}</Text>
                        <Text style={petit()}>
                          {recu ? `De ${prenomAutre}` : `Pour ${prenomAutre}`} · {m.enAttente ? 'envoi dès que le réseau revient' : quandEnClair(m.envoyeLe, maintenant)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </Verre>
            </Animated.View>
          )}

          {/* Le fil des séances faites */}
          <Animated.View entering={arrivee(4)}>
            <Verre theme={THEME} rayon={24} relief style={styles.carte}>
              <Text style={[petit(true), styles.capitale, { marginBottom: 4 }]}>Séances faites</Text>
              {duo.fil.length === 0 ? (
                <Text style={[corps(), { marginTop: 6 }]}>
                  {duo.statut === 'chargement' ? 'Ouverture…' : 'Rien pour l’instant. Vos séances validées apparaîtront ici.'}
                </Text>
              ) : (
                duo.fil.slice(0, FIL_MAX).map((a) => (
                  <View key={a.id} style={styles.message}>
                    <Image source={avatarDe(a.proprietaire)} style={styles.petitAvatar} />
                    <View style={{ flex: 1 }}>
                      <Text style={corps(true)}>
                        {nomDe(a.proprietaire)} · {jourEnClair(a.jour, aujourdhui)}
                      </Text>
                      <Text style={petit()}>{detailActivite(a)}</Text>
                    </View>
                  </View>
                ))
              )}
            </Verre>
          </Animated.View>

          {/* Ce que l'autre voit */}
          <Animated.View entering={arrivee(5)}>
            <Verre theme={THEME} rayon={24} relief style={styles.carte}>
              <Text style={[petit(true), styles.capitale]}>Ce que {prenomAutre} voit de toi</Text>
              <View style={[styles.ligne, { marginTop: 12, alignItems: 'flex-start' }]}>
                <Icone nom="eye" couleur={THEME.texte} taille={18} />
                <Text style={[corps(), { flex: 1 }]}>Tes séances faites : le jour, le type, la durée, et si elle s’est bien passée.</Text>
              </View>
              <View style={[styles.ligne, { marginTop: 10, alignItems: 'flex-start' }]}>
                <Icone nom="lock" couleur={THEME.texte} taille={18} />
                <Text style={[corps(), { flex: 1 }]}>
                  Jamais : ta forme du jour, ta santé et tes gênes, tes charges, ton ressenti, ton programme, ni pourquoi une séance n’a pas été faite.
                </Text>
              </View>
              <Text style={[petit(), { marginTop: 12 }]}>
                La préparation du dimanche, sur le Mac de Curtis, lit les données des deux pour préparer vos programmes (accord du 28/11).
              </Text>
            </Verre>
          </Animated.View>
        </ScrollView>
    </View>
  );
}

type PropsSemaine = { avatar: ImageSourcePropType; nom: string; jours: JourDuo[]; faites: number; lettres?: boolean };

function LigneSemaine({ avatar, nom, jours, faites, lettres = false }: PropsSemaine) {
  return (
    <View style={{ marginTop: 14 }}>
      <View style={styles.ligne}>
        <Image source={avatar} style={styles.petitAvatar} />
        <Text style={[styleTexte(16, true), { color: THEME.texte, flex: 1 }]}>{nom}</Text>
        <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>
          {faites === 0 ? 'rien pour l’instant' : `${faites} ${faites > 1 ? 'séances faites' : 'séance faite'}`}
        </Text>
      </View>
      <View style={styles.semaine}>
        {jours.map((jour) => (
          <View key={jour.date} style={styles.jour}>
            {lettres && <Text style={[styleTexte(12, jour.aujourdhui), { color: jour.aujourdhui ? THEME.texte : THEME.texteDoux }]}>{jour.lettre}</Text>}
            <View style={[styles.rond, { borderWidth: jour.aujourdhui ? 2 : 1, borderColor: jour.aujourdhui ? THEME.accent : BORDURE }]}>
              {jour.faite && (
                <Animated.View
                  entering={ZoomIn.springify().duration(RESSORT.vif.duration).dampingRatio(RESSORT.vif.dampingRatio)}
                  style={[styles.rondPlein, { backgroundColor: THEME.accent }]}
                >
                  <Icone nom="check" couleur={THEME.surAccent} taille={14} epaisseur={2.4} />
                </Animated.View>
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ensemble: { marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  page: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center' },
  avatars: { flexDirection: 'row' },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5 },
  avatarDecale: { marginLeft: -12 },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  carte: { padding: 20 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  semaine: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingLeft: 2 },
  jour: { alignItems: 'center', gap: 6 },
  rond: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rondPlein: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  phrase: { height: 36, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  champ: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 14, borderWidth: 1.5, borderRadius: 22, paddingLeft: 14, padding: 4 },
  saisie: { flex: 1, minHeight: 36, maxHeight: 110, paddingVertical: 8 },
  envoyer: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  message: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  petitAvatar: { width: 30, height: 30, borderRadius: 15 },
});
