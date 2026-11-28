// Le programme des 4 semaines (PRD, section 3.1), en feuille par-dessus Aujourd'hui.
// Jour par jour : open gym (toucher pour l'ouvrir), cours coaché, sortie de course (Curtis), repos.
// La semaine en cours est détaillée ; les trois suivantes peuvent encore changer à la prochaine
// préparation, ce que la feuille dit clairement.
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styleTexte, styleTitre } from '../apparence/polices';
import { THEME } from '../apparence/themes';
import { useProgramme } from '../donnees/programme';
import { jourEnClair, lundiDe, nombreExercices, programmeEpuise, semainesDuProgramme, type SeancePrevue } from '../regles/programme';
import { jourLocal } from '../regles/validation';
import { FondFlou } from '../ui/FondFlou';
import { Icone } from '../ui/Icone';
import type { NomIcone } from '../ui/icones-tabler';
import { Touchable } from '../ui/Touchable';
import { Verre } from '../ui/Verre';

export default function FeuilleProgramme() {
  const marges = useSafeAreaInsets();
  const { statut, programme } = useProgramme();
  const aujourdhui = jourLocal(new Date());
  const lundi = lundiDe(aujourdhui);

  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/aujourdhui'));

  return (
    <View style={styles.page}>
      <FondFlou />
      <ScrollView
        contentContainerStyle={{ paddingTop: marges.top + 8, paddingBottom: marges.bottom + 40, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.barreHaut}>
          <Touchable libelle="Fermer le programme" onPress={fermer}>
            <Verre theme={THEME} rayon={22} liquide style={styles.rond}>
              <Icone nom="x" couleur={THEME.texte} taille={20} />
            </Verre>
          </Touchable>
        </View>

        <Text style={[styleTitre(34), { color: THEME.texte }]}>Mes 4 semaines</Text>

        {!programme ? (
          <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 16 }]}>
            <Text style={[styleTexte(16), { color: THEME.texte }]}>
              {statut === 'chargement'
                ? 'Ouverture du programme…'
                : statut === 'indisponible'
                  ? 'Le programme n’est pas encore sur cet iPhone. Il arrive à la première ouverture avec du réseau.'
                  : 'Pas encore de programme. Il arrive avec la prochaine préparation du dimanche.'}
            </Text>
          </Verre>
        ) : (
          <>
            <Text style={[styleTexte(15), { color: THEME.texteDoux, marginTop: 6 }]}>
              Préparé le {jourEnClair(programme.prepare_le.slice(0, 10), null)} · du {jourEnClair(programme.du, null)} au {jourEnClair(programme.au, null)}
            </Text>
            {programmeEpuise(programme, aujourdhui) && (
              <Text style={[styleTexte(15, true), { color: THEME.texte, marginTop: 10 }]}>
                Ce programme est terminé. Le suivant arrive avec la prochaine préparation.
              </Text>
            )}

            <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 16 }]}>
              <Text style={[styleTexte(13, true), styles.capitale, { color: THEME.texteDoux, marginBottom: 6 }]}>Ce qui change</Text>
              <Text style={[styleTexte(16), { color: THEME.texte }]}>{programme.resume}</Text>
            </Verre>

            {semainesDuProgramme(programme).map((semaine, index) => {
              const passee = semaine.du < lundi;
              const enCours = semaine.du === lundi;
              if (passee) return null;
              return (
                <View key={semaine.du} style={{ marginTop: 22 }}>
                  <Text style={[styleTexte(13, true), styles.capitale, { color: enCours ? THEME.texte : THEME.texteDoux }]}>
                    {enCours ? 'Cette semaine' : `Semaine ${index + 1} · du ${jourEnClair(semaine.du, aujourdhui)}`}
                  </Text>
                  {!enCours && (
                    <Text style={[styleTexte(13), { color: THEME.texteDoux, marginTop: 2 }]}>Peut encore changer à la prochaine préparation.</Text>
                  )}
                  <Verre theme={THEME} rayon={24} relief style={[styles.carte, { marginTop: 8, paddingVertical: 6 }]}>
                    {semaine.jours.map(({ jour, seances }, i) => (
                      <View key={jour} style={[styles.jour, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: THEME.bordure }]}>
                        <Text
                          style={[
                            styleTexte(14, jour === aujourdhui),
                            { color: jour < aujourdhui ? THEME.texteDoux : THEME.texte, width: 92, paddingTop: 14 },
                          ]}
                        >
                          {jourEnClair(jour, aujourdhui).replace(/ (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)$/, '')}
                        </Text>
                        <View style={{ flex: 1 }}>
                          {seances.length === 0 ? (
                            <Ligne icone="moon" titre="Repos" passe={jour < aujourdhui} />
                          ) : (
                            seances.map((s) => <LigneSeance key={s.id} seance={s} passe={jour < aujourdhui} />)
                          )}
                        </View>
                      </View>
                    ))}
                  </Verre>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function LigneSeance({ seance, passe }: { seance: SeancePrevue; passe: boolean }) {
  if (seance.nature === 'cours') return <Ligne icone="users" titre="Cours coaché" passe={passe} />;
  if (seance.nature === 'course') return <Ligne icone="run" titre={seance.titre} detail="Course · plan RunCoach" passe={passe} />;
  const detail = [seance.duree_min ? `${seance.duree_min} min` : undefined, `${nombreExercices(seance)} exercices`].filter(Boolean).join(' · ');
  return (
    <Touchable libelle={`Ouvrir ${seance.titre}`} onPress={() => router.push(`/seance/${seance.id}`)}>
      <Ligne icone="barbell" titre={seance.titre} detail={`Open gym · ${detail}`} passe={passe} fort chevron />
    </Touchable>
  );
}

type PropsLigne = { icone: NomIcone; titre: string; detail?: string; passe: boolean; fort?: boolean; chevron?: boolean };

function Ligne({ icone, titre, detail, passe, fort = false, chevron = false }: PropsLigne) {
  return (
    <View style={[styles.ligne, { opacity: passe ? 0.5 : 1 }]}>
      <Icone nom={icone} couleur={fort ? THEME.texte : THEME.texteDoux} taille={20} />
      <View style={{ flex: 1 }}>
        <Text style={[styleTexte(16, fort), { color: THEME.texte }]}>{titre}</Text>
        {detail ? <Text style={[styleTexte(13), { color: THEME.texteDoux }]}>{detail}</Text> : null}
      </View>
      {chevron && <Icone nom="chevron-right" couleur={THEME.texteDoux} taille={18} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  barreHaut: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  capitale: { textTransform: 'uppercase', letterSpacing: 0.8 },
  carte: { padding: 20 },
  jour: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
});
