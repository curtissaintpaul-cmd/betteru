// Onglet Équipe (#42, maquette validée par Curtis le 23/12) : de 2 à 10 personnes, à la place du Duo.
//
// En haut, toute l'équipe devant son nom, qui se remplit de menthe avec l'objectif commun de la semaine ; des phrases à
// envoyer à tous d'un geste. En descendant : chacun et sa semaine, les dernières statues, le défi du moment, les semaines
// gagnées, les mots, et ce que l'équipe voit de toi. Rien de privé n'arrive jusqu'ici (casier, mon_equipe), et rien ne
// compare les gens entre eux.
import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tenueDe, visageDe } from '../../apparence/images';
import { styleTexte, styleTitre } from '../../apparence/polices';
import { encre, MENTHE, SUR_MENTHE, THEME, VERT } from '../../apparence/themes';
import { useEquipe } from '../../donnees/equipe';
import { useEtat } from '../../donnees/etat';
import { aSaluer, dernierFait, faitesCetteSemaine, memeJour, motsDe, PHRASES_A_TOUS, PHRASES_APRES_SEANCE, PLACES, pointsDe, quandEnClair, SEMAINES_STATUE, tempsRestant, type Membre } from '../../regles/equipe';
import { jourEnClair } from '../../regles/programme';
import { statueDe, STATUES } from '../../regles/statues';
import { jourLocal } from '../../regles/validation';
import { hautDeLaBarre, useRemontee } from '../../ui/BarreOnglets';
import { Carte } from '../../ui/Carte';
import { EquipeEnGrand } from '../../ui/EquipeEnGrand';
import { Icone } from '../../ui/Icone';
import type { NomIcone } from '../../ui/icones-tabler';
import { dire } from '../../ui/MotBref';
import { Points } from '../../ui/Points';
import { Statue } from '../../ui/Statue';
import { useTeinteDuHaut } from '../../ui/teinteDuHaut';
import { Touchable } from '../../ui/Touchable';
import { Verre } from '../../ui/Verre';

const DEPASSE = 20; // la suite se laisse voir sous le premier écran : on comprend qu'on peut descendre
const PIED = 178; // l'objectif de la semaine et les phrases
const MOTS_MAX = 10;
const STATUES_MAX = 8;

export default function OngletEquipe() {
  const marges = useSafeAreaInsets();
  useTeinteDuHaut();
  const { height } = useWindowDimensions();
  const { pret, compte } = useEtat();
  const { statut, equipe, autres, messages, actualiser, encourager } = useEquipe();
  const [actualisation, setActualisation] = useState(false);
  const defilement = useRef<ScrollViewInstance>(null);
  useRemontee('equipe', () => defilement.current?.scrollTo({ y: 0, animated: true }));
  const maintenant = new Date();
  const aujourdhui = jourLocal(maintenant);

  if (!compte) return pret ? <Redirect href="/" /> : null;

  const rafraichir = async () => {
    setActualisation(true);
    await actualiser();
    setActualisation(false);
  };
  const tirer = <RefreshControl refreshing={actualisation} onRefresh={rafraichir} tintColor={THEME.texteDoux} progressViewOffset={marges.top} />;

  if (!equipe) {
    return (
      <ScrollView contentContainerStyle={[styles.vide, { paddingTop: marges.top + 180 }]} refreshControl={tirer}>
        <Text style={[styleTitre(28), { color: THEME.texte, textAlign: 'center' }]}>{statut === 'chargement' ? 'Ton équipe arrive…' : statut === 'hors-ligne' ? 'Pas de réseau' : 'Pas encore d’équipe'}</Text>
        {statut !== 'chargement' && (
          <Text style={[styleTexte(16), { color: THEME.texteDoux, textAlign: 'center' }]}>
            {statut === 'hors-ligne' ? 'Ton équipe s’affichera au retour du réseau. Tire vers le bas pour réessayer.' : 'Demande une invitation à quelqu’un qui a déjà la sienne.'}
          </Text>
        )}
      </ScrollView>
    );
  }

  const ecran = height - hautDeLaBarre(marges) - DEPASSE;
  const { membres, nom, but, suite, record } = equipe;
  const faites = faitesCetteSemaine(membres, aujourdhui);
  const gagne = faites >= but;
  const aTous = autres.length === 1 ? autres[0].prenom : 'toute l’équipe';
  const statueGagnee = record >= SEMAINES_STATUE;
  const defi = memeJour(membres, aujourdhui);
  const mots = motsDe(messages, compte).slice(0, MOTS_MAX);
  const qui = (id: string) => (id === compte ? 'Toi' : (membres.find((m) => m.id === id)?.prenom ?? 'Quelqu’un'));
  const dernieres = membres
    .flatMap((m) => m.statues.map((s) => ({ m, s, regle: statueDe(s.cle) })))
    .filter((x) => x.regle !== undefined)
    .sort((a, b) => b.s.le.localeCompare(a.s.le) || STATUES.indexOf(b.regle!) - STATUES.indexOf(a.regle!))
    .slice(0, STATUES_MAX);

  const envoyer = async (texte: string, pour: readonly string[], aQui: string) => {
    if (!(await encourager(texte, pour))) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    dire(`Envoyé à ${aQui}`);
  };

  return (
    <ScrollView ref={defilement} contentContainerStyle={{ paddingBottom: marges.bottom + 110 }} showsVerticalScrollIndicator={false} refreshControl={tirer}>
      <View style={{ height: ecran }}>
        <EquipeEnGrand
          personnes={membres.map((m) => ({ id: m.id, tenue: tenueDe(m), libelle: `${qui(m.id)} : ${dernierFait(m, maintenant)}. Ouvrir` }))}
          nom={nom}
          plein={faites / but}
          haut={marges.top + 58}
          bas={ecran - PIED}
          onPersonne={(id) => router.push({ pathname: '/membre/[id]', params: { id } })}
        />
        <View style={[styles.haut, { top: marges.top + 2 }]} pointerEvents="box-none">
          {statut === 'hors-ligne' ? (
            <Verre rayon={22} style={styles.puce}>
              <Icone nom="cloud-off" couleur={THEME.texte} taille={18} />
              <Text style={[styleTexte(15, true), { color: THEME.texte }]}>Pas de réseau</Text>
            </Verre>
          ) : (
            <Puce icone="users" texte={`${membres.length} sur ${PLACES}`} libelle={`${membres.length} personnes sur ${PLACES}. Ouvrir ton équipe`} onPress={() => router.push('/inviter')} />
          )}
          {equipe.invite && (
            <Touchable libelle="Inviter quelqu’un" onPress={() => router.push('/inviter')}>
              <Verre rayon={22} style={styles.rond}>
                <Icone nom="user-plus" couleur={THEME.texte} taille={21} />
              </Verre>
            </Touchable>
          )}
        </View>

        <View style={styles.pied} pointerEvents="box-none">
          <View style={{ paddingHorizontal: 16 }} accessible accessibilityLabel={`Cette semaine, à vous tous : ${faites} séances sur ${but}. ${gagne ? 'Gagné' : tempsRestant(aujourdhui)}`}>
            <View style={styles.but}>
              <Text style={[styleTitre(26), { color: THEME.texte, flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit>{faites} séance{faites > 1 ? 's' : ''} sur {but}</Text>
              <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{gagne ? 'Gagné !' : tempsRestant(aujourdhui)}</Text>
            </View>
            <Jauge plein={faites} sur={but} />
            <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 8, paddingHorizontal: 4 }]}>L’objectif de la semaine, à vous tous.</Text>
          </View>
          {autres.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.phrases}>
              {(autres.length > 1 ? PHRASES_A_TOUS : PHRASES_APRES_SEANCE).map((p) => (
                <Puce key={p} texte={p} libelle={`Envoyer « ${p} » à ${aTous}`} onPress={() => void envoyer(p, autres.map((m) => m.id), aTous)} />
              ))}
              <Puce icone="message-circle" texte="Écrire" libelle={`Écrire un mot à ${aTous}`} onPress={() => router.push('/ecrire')} />
            </ScrollView>
          )}
        </View>
      </View>

      <View style={styles.suite}>
        <Partie titre="Cette semaine">
          <Carte style={styles.liste}>
            {membres.map((m, i) => (
              <Ligne
                key={m.id}
                membre={m}
                nom={qui(m.id)}
                detail={dernierFait(m, maintenant)}
                aujourdhui={aujourdhui}
                trait={i > 0}
                salut={aSaluer(m, messages, compte, aujourdhui)}
                moi={m.id === compte}
                onBravo={() => void envoyer('Bravo', [m.id], m.prenom)}
              />
            ))}
          </Carte>
        </Partie>

        <Partie titre="Dernières statues" lien={{ texte: 'Ta vitrine', onPress: () => router.push('/vitrine') }}>
          {dernieres.length === 0 ? (
            <Carte style={styles.bloc}>
              <Text style={[styleTexte(16, true), { color: THEME.texte }]}>La première arrive avec ta première séance.</Text>
            </Carte>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.deborde} contentContainerStyle={styles.pieces}>
              {dernieres.map(({ m, s, regle }) => (
                <Touchable
                  key={`${m.id}-${s.cle}`}
                  libelle={`${regle!.nom} : ${qui(m.id)}, ${quandEnClair(s.le, maintenant)}. Ouvrir`}
                  onPress={() => router.push({ pathname: '/statue/[cle]', params: { cle: s.cle, de: m.id } })}
                >
                  <Carte style={styles.piece}>
                    <View style={styles.pieceStatue}><Statue cle={regle!.cle} sexe={m.sexe} hauteur={112} /></View>
                    <Text style={[styleTexte(15, true), { color: THEME.texte }]} numberOfLines={1}>{regle!.nom}</Text>
                    <Text style={[styleTexte(13), { color: THEME.texteDoux }]} numberOfLines={1}>{qui(m.id)}, {quandEnClair(s.le, maintenant)}</Text>
                  </Carte>
                </Touchable>
              ))}
            </ScrollView>
          )}
        </Partie>

        {autres.length > 0 && (
          <Partie titre="Le défi du moment">
            <Carte style={styles.bloc}>
              <Text style={[styleTexte(17, true), { color: THEME.texte }]}>Tout le monde bouge le même jour</Text>
              <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>
                {defi.combien === membres.length ? `Relevé ${jourEnClair(defi.jour!, aujourdhui).toLowerCase()}. Belle équipe.` : defi.jour ? `Votre meilleur jour : ${jourEnClair(defi.jour, aujourdhui).toLowerCase()}.` : 'La semaine commence, tout est possible.'}
              </Text>
              <View style={styles.defi}>
                <View style={{ flex: 1 }}><Jauge plein={defi.combien} sur={membres.length} colle /></View>
                <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{defi.combien} sur {membres.length}</Text>
              </View>
            </Carte>
          </Partie>
        )}

        <Partie titre="À vous tous">
          <Carte style={[styles.bloc, styles.serie]}>
            {suite > 0 && <Text style={[styleTitre(60), { color: THEME.texte }]}>{suite}</Text>}
            <View style={{ flex: 1 }}>
              <Text style={[styleTexte(17, true), { color: THEME.texte }]}>{suite > 0 ? `semaine${suite > 1 ? 's' : ''} gagnée${suite > 1 ? 's' : ''} d’affilée` : 'La statue de l’équipe'}</Text>
              <Text style={[styleTexte(14), { color: THEME.texteDoux, marginTop: 2 }]}>
                {statueGagnee
                  ? `Votre record : ${record}. La statue de l’équipe est à vous.`
                  : suite > 0
                    ? `Encore ${SEMAINES_STATUE - suite === 1 ? 'une' : SEMAINES_STATUE - suite}, et l’équipe gagne sa statue.`
                    : `Gagnez ${SEMAINES_STATUE} semaines d’affilée : elle se remplit à chaque semaine gagnée.`}
              </Text>
            </View>
            <View style={styles.paire}>
              {(['femme', 'homme'] as const).map((s) => <Statue key={s} cle="solide" sexe={s} part={statueGagnee ? 1 : suite / SEMAINES_STATUE} hauteur={92} />)}
            </View>
          </Carte>
        </Partie>

        {mots.length > 0 && (
          <Partie titre="Vos mots">
            {mots.map((m) => {
              const mien = m.de === compte;
              const source = mien ? `Toi, à ${m.aTous ? 'tous' : qui(m.pour)}` : qui(m.de);
              return (
                <View key={m.id} style={[styles.mot, { alignSelf: mien ? 'flex-end' : 'flex-start', alignItems: mien ? 'flex-end' : 'flex-start' }]} accessible accessibilityLabel={`${source} : ${m.texte}`}>
                  <View style={[styles.motBulle, { backgroundColor: mien ? MENTHE : THEME.carte }]}>
                    <Text style={[styleTexte(16, true), { color: mien ? SUR_MENTHE : THEME.texte }]}>{m.texte}</Text>
                  </View>
                  <Text style={[styleTexte(12), { color: THEME.texteDoux, marginHorizontal: 12 }]}>{source} · {m.enAttente ? 'part dès que le réseau revient' : quandEnClair(m.envoyeLe, maintenant)}</Text>
                </View>
              );
            })}
          </Partie>
        )}

        <Partie titre="Ce que l’équipe voit de toi">
          <Carte style={styles.liste}>
            <Point icone="eye" titre="Tes séances faites et tes statues" detail="Le jour et le type de séance. Tes cours réservés aussi." />
            <View style={styles.trait}>
              <Point icone="lock" titre="Jamais le reste" detail="Ni ta forme, ta santé, tes poids, tes temps, tes notes, ni une séance manquée." />
            </View>
          </Carte>
        </Partie>
      </View>
    </ScrollView>
  );
}

function Partie({ titre, lien, children }: { titre: string; lien?: { texte: string; onPress: () => void }; children: React.ReactNode }) {
  return (
    <View>
      <View style={styles.titre}>
        <Text accessibilityRole="header" style={[styleTitre(26), { color: THEME.texte }]}>{titre}</Text>
        {lien && (
          <Touchable libelle={lien.texte} onPress={lien.onPress}>
            <Text style={[styleTexte(15, true), { color: THEME.texteDoux }]}>{lien.texte}</Text>
          </Touchable>
        )}
      </View>
      {children}
    </View>
  );
}

// Quelqu'un et sa semaine. « Bravo » n'apparaît que s'il y a une séance récente à saluer : sinon, on peut lui écrire.
function Ligne({ membre, nom, detail, aujourdhui, trait, salut, moi, onBravo }: { membre: Membre; nom: string; detail: string; aujourdhui: string; trait: boolean; salut: 'oui' | 'fait' | 'non'; moi: boolean; onBravo: () => void }) {
  return (
    <View style={[styles.membre, trait && styles.trait]}>
      <Touchable libelle={`${nom}. ${detail}. Ouvrir`} onPress={() => router.push({ pathname: '/membre/[id]', params: { id: membre.id } })} style={styles.membreGauche}>
        <Image source={visageDe(membre)} style={styles.visage} />
        <View style={{ flex: 1 }}>
          <Text style={[styleTexte(16, true), { color: THEME.texte }]} numberOfLines={1}>{nom}</Text>
          <Text style={[styleTexte(14), { color: THEME.texteDoux }]} numberOfLines={1}>{detail}</Text>
          <Points jours={pointsDe(membre, aujourdhui)} taille={9} />
        </View>
      </Touchable>
      {!moi &&
        (salut === 'non' ? (
          <Touchable libelle={`Écrire à ${nom}`} onPress={() => router.push({ pathname: '/ecrire', params: { pour: membre.id } })} style={[styles.bravo, styles.ecrire]}>
            <Icone nom="message-circle" couleur={THEME.texte} taille={20} />
          </Touchable>
        ) : (
          <Touchable libelle={salut === 'fait' ? `Bravo envoyé à ${nom}` : `Envoyer un bravo à ${nom}`} desactive={salut === 'fait'} onPress={onBravo} style={[styles.bravo, salut === 'fait' && { backgroundColor: MENTHE }]}>
            <Text style={[styleTexte(14, true), { color: salut === 'fait' ? SUR_MENTHE : THEME.texte }]}>{salut === 'fait' ? 'Envoyé' : 'Bravo'}</Text>
          </Touchable>
        ))}
    </View>
  );
}

// Une case par séance. Au-delà de 30, les cases seraient des miettes : une seule barre.
function Jauge({ plein, sur, colle = false }: { plein: number; sur: number; colle?: boolean }) {
  return (
    <View style={[styles.jauge, colle && { marginTop: 0 }]}>
      {sur > 30 ? (
        <View style={[styles.case, { flexDirection: 'row' }]}><View style={{ borderRadius: 6, backgroundColor: VERT, width: `${Math.min(100, (100 * plein) / sur)}%` }} /></View>
      ) : (
        Array.from({ length: sur }, (_, i) => <View key={i} style={[styles.case, i < plein && { backgroundColor: VERT }]} />)
      )}
    </View>
  );
}

function Puce({ texte, icone, libelle, onPress }: { texte: string; icone?: NomIcone; libelle: string; onPress: () => void }) {
  return (
    <Touchable libelle={libelle} onPress={onPress}>
      <Verre rayon={22} style={styles.puce}>
        {icone && <Icone nom={icone} couleur={THEME.texte} taille={20} />}
        <Text style={[styleTexte(15, true), { color: THEME.texte }]}>{texte}</Text>
      </Verre>
    </Touchable>
  );
}

function Point({ icone, titre, detail }: { icone: NomIcone; titre: string; detail: string }) {
  return (
    <View style={styles.point}>
      <Icone nom={icone} couleur={THEME.texte} taille={22} />
      <View style={{ flex: 1 }}>
        <Text style={[styleTexte(16, true), { color: THEME.texte }]}>{titre}</Text>
        <Text style={[styleTexte(14), { color: THEME.texteDoux }]}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  vide: { paddingHorizontal: 40, gap: 10 },
  haut: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  puce: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 17 },
  pied: { position: 'absolute', left: 0, right: 0, bottom: 0, height: PIED },
  but: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4 },
  jauge: { flexDirection: 'row', gap: 4, marginTop: 9 },
  case: { flex: 1, height: 12, borderRadius: 6, backgroundColor: encre(0.1), overflow: 'hidden' },
  rail: { position: 'absolute', left: 0, right: 0, bottom: 20, flexGrow: 0, overflow: 'visible' },
  phrases: { gap: 8, paddingHorizontal: 16 },
  suite: { paddingHorizontal: 16, gap: 28, paddingTop: 6 },
  titre: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 4 },
  bloc: { padding: 20 },
  liste: { paddingHorizontal: 16, paddingVertical: 6 },
  trait: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: encre(0.14) },
  membre: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  membreGauche: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13 },
  visage: { width: 48, height: 48, borderRadius: 24 },
  bravo: { height: 40, paddingHorizontal: 15, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: encre(0.065) },
  ecrire: { width: 40, paddingHorizontal: 0 },
  deborde: { marginHorizontal: -16, overflow: 'visible' },
  pieces: { gap: 10, paddingHorizontal: 16 },
  piece: { width: 134, height: 190, borderRadius: 26, paddingHorizontal: 14, paddingBottom: 13, justifyContent: 'flex-end' },
  pieceStatue: { position: 'absolute', left: 0, right: 0, top: 14, height: 112, alignItems: 'center', justifyContent: 'flex-end' },
  defi: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  serie: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  paire: { flexDirection: 'row', gap: 4 },
  mot: { maxWidth: '82%', gap: 4, marginBottom: 10 },
  motBulle: { borderRadius: 24, paddingHorizontal: 18, paddingVertical: 11 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
});
