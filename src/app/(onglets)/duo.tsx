// Onglet Duo (PRD, section 9 ; choix de Curtis, 30/11 ; refonte du 22/12, d'après la maquette validée).
//
// En haut, vous deux en grand : le dernier mot de chacun dans une bulle, la semaine en points (fait ou rien, jamais
// « pas fait »), et des phrases prêtes qui partent d'un geste. En descendant : les open gym faits ensemble, les mots,
// les séances faites, et ce que l'autre voit de toi. Aucune donnée privée n'arrive jusqu'ici : la vitrine ne contient
// que faite, type, durée, bien passée.
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { imageDuo, tenueDe, type Profil } from '../../apparence/images';
import { MUSCLES_EXERCICE } from '../../apparence/muscles';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { MENTHE, THEME, VERT } from '../../apparence/themes';
import { useDuo } from '../../donnees/duo';
import { useEtat } from '../../donnees/etat';
import { useProgramme } from '../../donnees/programme';
import { dernieresBulles, dernierFait, detailActivite, PHRASES_PRETES, quandEnClair, semaineDe, type Encouragement, type JourDuo } from '../../regles/duo';
import { faitsEnsemble } from '../../regles/ensemble';
import { jourEnClair, seancesDuJour, type SeancePrevue } from '../../regles/programme';
import { jourLocal } from '../../regles/validation';
import { afficheDeSeance } from '../../regles/zones';
import { hautDeLaBarre, useRemontee } from '../../ui/BarreOnglets';
import { Carte } from '../../ui/Carte';
import { DuoEnGrand } from '../../ui/DuoEnGrand';
import { Icone } from '../../ui/Icone';
import type { NomIcone } from '../../ui/icones-tabler';
import { SURGIT } from '../../ui/mouvement';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const FIL_MAX = 20;
const DEPASSE = 20; // la carte suivante se laisse voir sous le premier écran : on comprend qu'on peut descendre
const PIED = 172; // les prénoms, les points et les phrases

// « Épaules et dos », « Course », « Cours » : assez court pour tenir sous le prénom.
function ceQuiAttend(s: SeancePrevue): string {
  if (s.nature === 'course') return 'Course';
  if (s.nature === 'cours') return 'Cours';
  const zones = afficheDeSeance(s.blocs, MUSCLES_EXERCICE).zones.join(' et ');
  return zones ? zones.charAt(0) + zones.slice(1).toLowerCase() : 'Séance';
}

export default function OngletDuo() {
  const marges = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { pret, profil, moi, compte } = useEtat();
  const { programme } = useProgramme();
  const duo = useDuo();
  const [actualisation, setActualisation] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const defilement = useRef<ScrollViewInstance>(null);
  useRemontee('duo', () => defilement.current?.scrollTo({ y: 0, animated: true }));
  const maintenant = new Date();
  const aujourdhui = jourLocal(maintenant);

  if (!profil || !compte || !duo.autre) return pret ? <Redirect href="/" /> : null;
  const autre = duo.autre;
  const ecran = height - hautDeLaBarre(marges) - DEPASSE;

  const rafraichir = async () => {
    setActualisation(true);
    await duo.actualiser();
    setActualisation(false);
  };
  const envoyer = async (texte: string) => {
    if (envoi) return;
    setEnvoi(true);
    if (await duo.encourager(texte)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEnvoi(false);
  };

  const nomDe = (id: string): Profil | 'Toi' => (id === compte ? 'Toi' : autre.prenom);
  const imageDe = (id: string) => (id === compte ? imageDuo(profil, moi?.portrait) : imageDuo(autre.prenom, autre.portrait));
  const { recu, envoye } = dernieresBulles(duo.messages, compte);
  const semaineMoi = semaineDe(duo.fil, compte, aujourdhui);
  const semaineAutre = semaineDe(duo.fil, autre.id, aujourdhui);
  const faitAujourdhui = semaineMoi.jours.some((j) => j.aujourdhui && j.faite);
  const prevue = faitAujourdhui ? undefined : seancesDuJour(programme, aujourdhui)[0];
  // Compteur « faits ensemble » (P13) : jamais de « raté », seulement ce qui a été fait à plusieurs.
  const ensemble = faitsEnsemble(duo.fil, compte);

  return (
    <ScrollView
      ref={defilement}
      contentContainerStyle={{ paddingBottom: marges.bottom + 110 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={actualisation} onRefresh={rafraichir} tintColor={THEME.texteDoux} progressViewOffset={marges.top} />}
    >
      <View style={{ height: ecran }}>
        <DuoEnGrand toi={tenueDe(profil, moi?.portrait)} autre={tenueDe(autre.prenom, autre.portrait)} haut={marges.top + 89} bas={ecran - PIED} />

        <View style={[styles.bulles, { top: marges.top + 22 }]} pointerEvents="box-none">
          {duo.statut === 'hors-ligne' && (
            <Verre theme={THEME} rayon={18} style={styles.horsLigne}>
              <Icone nom="cloud-off" couleur={THEME.texte} taille={16} />
              <Text style={[styleTexte(13, true), { color: THEME.texte }]}>Pas de réseau</Text>
            </Verre>
          )}
          {/* Côte à côte, chacun au-dessus de sa tête : l'une sous l'autre, la mienne cachait mon visage */}
          <View style={styles.dialogue} pointerEvents="box-none">
            {envoye && (
              <Animated.View key={envoye.id} entering={SURGIT} style={[styles.bulle, styles.mienne, recu && styles.moitie]}>
                <Text style={[styleTexte(16, true), { color: THEME.texte }]} numberOfLines={3}>{envoye.texte}</Text>
                <Text style={[styleTexte(12), { color: THEME.texteDoux }]}>{envoye.enAttente ? 'part dès que le réseau revient' : quandEnClair(envoye.envoyeLe, maintenant)}</Text>
              </Animated.View>
            )}
            {recu && (
              <Animated.View key={recu.id} entering={SURGIT} style={[styles.recu, envoye && styles.moitie]}>
                <Recu message={recu} prenom={autre.prenom} quand={quandEnClair(recu.envoyeLe, maintenant)} />
              </Animated.View>
            )}
          </View>
        </View>

        <View style={styles.pied}>
          <View style={styles.colonnes}>
            <Colonne nom="Toi" detail={prevue ? `${ceQuiAttend(prevue)} à faire` : dernierFait(duo.fil, compte, maintenant)} semaine={semaineMoi} />
            <Colonne nom={autre.prenom} detail={dernierFait(duo.fil, autre.id, maintenant)} semaine={semaineAutre} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.phrases}>
            <Puce texte="Écrire" icone="message-circle" libelle={`Écrire un mot à ${autre.prenom}`} onPress={() => router.push('/ecrire')} />
            {PHRASES_PRETES.map((p) => <Puce key={p} texte={p} libelle={`Envoyer « ${p} » à ${autre.prenom}`} onPress={() => void envoyer(p)} />)}
          </ScrollView>
        </View>
      </View>

      <View style={styles.suite}>
        <Carte style={styles.ensemble}>
          <Text style={[styleTitre(64), { color: THEME.texte, lineHeight: 68 }]}>{ensemble}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styleTexte(17, true), { color: THEME.texte }]}>open gym fait{ensemble > 1 ? 's' : ''} ensemble</Text>
            <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>
              {ensemble === 0 ? 'Proposez-vous le prochain depuis Aujourd’hui.' : 'Depuis le début du programme.'}
            </Text>
          </View>
        </Carte>

        {duo.messages.length > 0 && (
          <View>
            <Text accessibilityRole="header" style={[styleTitre(26), styles.titre]}>Vos mots</Text>
            {duo.messages.slice(0, 10).map((m) => {
              const mien = m.de === compte;
              return (
                <View key={m.id} style={[styles.mot, { alignSelf: mien ? 'flex-start' : 'flex-end', alignItems: mien ? 'flex-start' : 'flex-end' }]} accessible accessibilityLabel={`${nomDe(m.de)} : ${m.texte}`}>
                  <View style={[styles.motBulle, { backgroundColor: mien ? MENTHE : '#FFFFFF' }]}>
                    <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{m.texte}</Text>
                  </View>
                  <Text style={[styleTexte(12), { color: THEME.texteDoux, marginHorizontal: 12 }]}>
                    {nomDe(m.de)} · {m.enAttente ? 'part dès que le réseau revient' : quandEnClair(m.envoyeLe, maintenant)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <View>
          <Text accessibilityRole="header" style={[styleTitre(26), styles.titre]}>Vos séances</Text>
          <Carte style={styles.liste}>
            {duo.fil.length === 0 && (
              <Text style={[styleTexte(16), { color: THEME.texte, paddingVertical: 12 }]}>
                {duo.statut === 'chargement' ? 'Ouverture…' : 'Rien pour l’instant. Vos séances validées apparaîtront ici.'}
              </Text>
            )}
            {duo.fil.slice(0, FIL_MAX).map((a, i) => (
              <View key={a.id} style={[styles.seance, i > 0 && styles.trait]}>
                <Image source={imageDe(a.proprietaire)} style={styles.avatar} />
                <View style={{ flex: 1 }}>
                  <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{nomDe(a.proprietaire)} · {jourEnClair(a.jour, aujourdhui)}</Text>
                  <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{detailActivite(a)}</Text>
                </View>
              </View>
            ))}
          </Carte>
        </View>

        <View>
          <Text accessibilityRole="header" style={[styleTitre(26), styles.titre]}>Ce que {autre.prenom} voit de toi</Text>
          <Carte style={styles.liste}>
            <Point icone="eye" titre="Tes séances faites" detail="Le jour, le type, la durée, et si elle s’est bien passée." />
            <View style={styles.trait}>
              <Point icone="lock" titre="Jamais le reste" detail="Ni ta forme du jour, ta santé et tes gênes, tes charges, ton ressenti ou ton programme, ni pourquoi une séance n’a pas été faite." />
            </View>
          </Carte>
          <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 12, paddingHorizontal: 4 }]}>
            La préparation du dimanche, sur le Mac de Curtis, lit les données des deux pour préparer vos programmes (accord du 28/11).
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

// Le dernier mot de l'autre, au-dessus de sa tête : le toucher, c'est lui répondre.
function Recu({ message, prenom, quand }: { message: Encouragement; prenom: string; quand: string }) {
  return (
    <Touchable libelle={`${prenom}, ${quand} : ${message.texte}. Répondre`} onPress={() => router.push('/ecrire')}>
      <Verre theme={THEME} rayon={26} style={styles.bulle}>
        <Text style={[styleTexte(16, true), { color: THEME.texte }]} numberOfLines={3}>{message.texte}</Text>
        <Text style={[styleTexte(12), { color: THEME.texteDoux }]}>{quand}</Text>
      </Verre>
    </Touchable>
  );
}

// Un prénom, sa dernière séance, et sa semaine : un point par jour, plein quand une séance est faite.
function Colonne({ nom, detail, semaine }: { nom: string; detail: string; semaine: { jours: JourDuo[]; faites: number } }) {
  const n = semaine.faites;
  return (
    <View style={{ flex: 1 }} accessible accessibilityLabel={`${nom}. ${detail}. Cette semaine : ${n === 0 ? 'rien pour l’instant' : `${n} séance${n > 1 ? 's' : ''} faite${n > 1 ? 's' : ''}`}`}>
      <Text style={[styleTitre(20), { color: THEME.texte }]} numberOfLines={1}>{nom}</Text>
      <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]} numberOfLines={1}>{detail}</Text>
      <View style={styles.points}>
        {semaine.jours.map((j) => (
          <View key={j.date} style={[styles.point, j.faite ? { backgroundColor: VERT } : j.aujourdhui && styles.pointJour]} />
        ))}
      </View>
    </View>
  );
}

function Puce({ texte, icone, libelle, onPress }: { texte: string; icone?: NomIcone; libelle: string; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress}>
      <Verre theme={THEME} rayon={22} style={styles.puce}>
        {icone && <Icone nom={icone} couleur={THEME.texte} taille={20} />}
        <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{texte}</Text>
      </Verre>
    </Touchable>
  );
}

function Point({ icone, titre, detail }: { icone: NomIcone; titre: string; detail: string }) {
  return (
    <View style={styles.seance}>
      <Icone nom={icone} couleur={THEME.texte} taille={22} />
      <View style={{ flex: 1 }}>
        <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{titre}</Text>
        <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bulles: { position: 'absolute', left: 16, right: 16, gap: 8 },
  horsLigne: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, alignSelf: 'flex-start' },
  dialogue: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  recu: { marginLeft: 'auto', maxWidth: 210 },
  moitie: { maxWidth: '49%', flexShrink: 1 },
  bulle: { paddingHorizontal: 18, paddingVertical: 11, gap: 1 },
  mienne: { maxWidth: 210, borderRadius: 26, backgroundColor: MENTHE, boxShadow: '0px 10px 26px rgba(12, 13, 16, 0.12)' },
  pied: { position: 'absolute', left: 0, right: 0, bottom: 0, height: PIED },
  colonnes: { flexDirection: 'row', gap: 14, paddingHorizontal: 20 },
  points: { flexDirection: 'row', gap: 5, marginTop: 10 },
  point: { width: 12, height: 12, borderRadius: 6, backgroundColor: 'rgba(12,13,16,0.1)' },
  pointJour: { backgroundColor: 'transparent', borderWidth: 2.5, borderColor: THEME.texte },
  rail: { position: 'absolute', left: 0, right: 0, bottom: 22, flexGrow: 0, overflow: 'visible' },
  phrases: { gap: 8, paddingHorizontal: 16 },
  puce: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 18 },
  suite: { paddingHorizontal: 16, gap: 26 },
  ensemble: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 22, paddingVertical: 20 },
  titre: { color: THEME.texte, marginBottom: 10, paddingHorizontal: 4 },
  mot: { maxWidth: '82%', gap: 4, marginBottom: 10 },
  motBulle: { borderRadius: 24, paddingHorizontal: 18, paddingVertical: 11 },
  liste: { paddingHorizontal: 18, paddingVertical: 6 },
  seance: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  trait: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(12,13,16,0.14)' },
  avatar: { width: 40, height: 40, borderRadius: 20 },
});
