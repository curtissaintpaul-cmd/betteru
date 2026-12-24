// Le tuto des nouveaux (maquette validée par Curtis le 24/12) : six écrans, un geste à la fois, sur un petit téléphone.
// Fonctions pures, testées. Tout est inventé : la semaine, l'équipe, le message. Rien n'est lu ni envoyé.

export type Geste =
  | 'jour' | 'monter'
  | 'fait' | 'autre' | 'facile' | 'info'
  | 'lever' | 'poser'
  | 'reserver' | 'mot' | 'ajouter'
  | 'bravo'
  | 'profil' | 'signaler' | 'envoyer';
export type EcranTuto = 'aujourdhui' | 'encours' | 'mouvement' | 'semaine' | 'cours' | 'equipe' | 'profil' | 'signaler';

type Etape = { titre: string; ecran: EcranTuto; gestes: readonly (readonly [Geste, string])[]; fini: string };

export const ETAPES: readonly Etape[] = [
  {
    titre: 'Ta journée',
    ecran: 'aujourdhui',
    gestes: [
      ['jour', 'Ta séance du jour t’attend ici. Glisse vers la gauche pour voir demain.'],
      ['monter', 'Et vers le haut, c’est tout le détail de ta journée.'],
    ],
    fini: 'Le moment venu, « Commencer » lance ta séance.',
  },
  {
    titre: 'Pendant la séance',
    ecran: 'encours',
    gestes: [
      ['fait', 'Série finie ? Touche « Fait ». Tu la sautes ? « Passer ».'],
      ['autre', 'Trop dur, ou ça tire ? Touche les deux flèches.'],
      ['facile', 'Choisis « Plus facile ».'],
      ['info', 'Un doute sur le mouvement ? Touche le i.'],
    ],
    fini: 'Le mouvement est expliqué pas à pas. Si ça fait vraiment mal, tu arrêtes.',
  },
  {
    titre: 'Ta semaine',
    ecran: 'semaine',
    gestes: [
      ['lever', 'Pas libre ce jour-là ? Garde le doigt appuyé sur la séance.'],
      ['poser', 'Maintenant, glisse-la sur un jour vert.'],
    ],
    fini: 'C’est déplacé. Tu peux changer d’avis quand tu veux.',
  },
  {
    titre: 'Un cours réservé ?',
    ecran: 'semaine',
    gestes: [
      ['reserver', 'Un CrossFit, un Hyrox, un cours à ta salle ? Touche le +.'],
      ['mot', 'Complète la phrase, un mot à la fois.'],
      ['ajouter', 'Ta phrase est prête. Touche « Ajouter ».'],
    ],
    fini: 'C’est noté : ton programme se refait autour, et ton équipe peut venir avec toi.',
  },
  {
    titre: 'Ton équipe',
    ecran: 'equipe',
    gestes: [['bravo', 'Léa a fini sa séance. Envoie-lui un bravo.']],
    fini: 'Elle le reçoit. L’équipe voit tes séances faites, jamais ta santé ni tes poids.',
  },
  {
    titre: 'Un bug, une idée ?',
    ecran: 'aujourdhui',
    gestes: [
      ['profil', 'Touche ta photo, en haut à droite.'],
      ['signaler', 'Puis « Signaler un bug ou une idée ».'],
      ['envoyer', 'Dis où tu étais, ce que tu as touché, ce qui s’est passé. Puis envoie.'],
    ],
    fini: 'C’est arrivé chez nous, on s’en occupe. À toi de jouer.',
  },
];
export const EXEMPLE = 'Page Semaine : j’ai touché vendredi, et rien ne s’est ouvert.';

// Jamais un guillemet, un « ? » ou un « : » seul en début ou en bout de ligne.
export const colle = (t: string) => t.replace(/« /g, '«\u00a0').replace(/ ([»?:!])/g, '\u00a0$1');

// ───────────── La semaine d'exemple ─────────────

export type JourTuto = {
  nom: string; // « Mardi »
  n: number;
  sorte: 'gym' | 'course' | 'cours' | 'repos';
  titre: string;
  detail: string | null;
  mot: string; // le mot géant de la scène
  decor: 'salle' | 'piste' | 'hyrox' | 'trail' | null;
};
type Contenu = Omit<JourTuto, 'nom' | 'n'>;
const REPOS: Contenu = { sorte: 'repos', titre: 'Repos', detail: null, mot: 'REPOS', decor: null };
const SEMAINE: readonly JourTuto[] = [
  { nom: 'Lundi', n: 28, sorte: 'gym', titre: 'Corps entier', detail: '45 min · 8 exercices', mot: 'FORCE', decor: 'salle' },
  { nom: 'Mardi', n: 29, sorte: 'course', titre: 'Course facile', detail: '5 km, sans forcer', mot: '5 KM', decor: 'piste' },
  { nom: 'Mercredi', n: 30, ...REPOS },
  { nom: 'Jeudi', n: 31, ...REPOS },
  { nom: 'Vendredi', n: 1, sorte: 'gym', titre: 'Jambes', detail: '40 min · 7 exercices', mot: 'JAMBES', decor: 'hyrox' },
  { nom: 'Samedi', n: 2, ...REPOS },
  { nom: 'Dimanche', n: 3, sorte: 'course', titre: 'Sortie longue', detail: '8 km, tranquille', mot: '8 KM', decor: 'trail' },
];
const avec = (jours: readonly JourTuto[], i: number, contenu: Contenu) => jours.map((j, k) => (k === i ? { ...contenu, nom: j.nom, n: j.n } : j));

// Pourquoi une séance portée ne peut pas aller ce jour-là ; null : elle peut.
export const refusDe = (j: JourTuto): string | null => ({ repos: null, gym: 'Déjà une séance', course: 'Course ce jour-là', cours: 'Cours ce jour-là' })[j.sorte];

// ───────────── La phrase à trous ─────────────

export const QUESTIONS = ['Quel cours ?', 'Quel jour ?', 'À quelle heure ?', 'Il revient toutes les semaines ?'];
export const nomDuJour = (j: JourTuto, i: number) => (i === 0 ? 'aujourd’hui' : `${j.nom.toLowerCase()} ${j.n}`);
export const optionsDe = (e: EtatTuto): string[] =>
  [
    ['CrossFit', 'Haltérophilie', 'Gymnastique', 'Hyrox', 'Mobilité', 'Autre'],
    e.jours.map(nomDuJour),
    ['7 h', '12 h', '18 h', '19 h', '20 h'],
    ['Juste cette fois', 'Chaque semaine'],
  ][e.ouvert];

// ───────────── Où en est le tuto ─────────────

export type EtatTuto = {
  ecran: EcranTuto;
  exo: number;
  facile: boolean;
  choix: boolean; // la feuille « Une autre version ? » est ouverte
  jours: readonly JourTuto[];
  levee: number | null; // le jour dont on porte la séance
  mots: readonly (string | undefined)[];
  ouvert: number; // le trou qu'on remplit
  bravo: boolean;
};
export type Tuto = {
  etape: number;
  geste: number;
  page: number; // change à chaque écran : le petit téléphone fait alors arriver le nouveau par-dessus celui d'avant
  etat: EtatTuto;
  avant: EtatTuto | null;
  bulle: string | null; // le mot bref qui sort de l'îlot
};

export function ouvrirEtape(etape: number, t?: Tuto): Tuto {
  const etat: EtatTuto = { ecran: ETAPES[etape].ecran, exo: 0, facile: false, choix: false, jours: SEMAINE, levee: null, mots: [], ouvert: 0, bravo: false };
  return { etape, geste: 0, page: t ? t.page + 1 : 0, etat, avant: t?.etat ?? null, bulle: null };
}

export const gesteAttendu = (t: Tuto): Geste | null => ETAPES[t.etape].gestes[t.geste]?.[0] ?? null;
export const consigne = (t: Tuto) => colle(ETAPES[t.etape].gestes[t.geste]?.[1] ?? ETAPES[t.etape].fini);

// Le geste attendu fait avancer ; tout autre geste ne change rien (on rend le même tuto).
export function avancer(t: Tuto, geste: Geste, valeur?: string | number): Tuto {
  if (gesteAttendu(t) !== geste) return t;
  const e = t.etat;
  const suite = (change: Partial<EtatTuto>, bulle: string | null = null): Tuto => ({ ...t, geste: t.geste + 1, etat: { ...e, ...change }, bulle });
  const page = (change: Partial<EtatTuto>, bulle: string | null = null): Tuto => ({ ...suite(change, bulle), page: t.page + 1, avant: e });
  switch (geste) {
    case 'jour':
    case 'monter':
      return suite({});
    case 'fait':
      return page({ exo: 1 });
    case 'autre':
      return suite({ choix: true });
    case 'facile':
      return page({ facile: true, choix: false });
    case 'info':
      return page({ ecran: 'mouvement' });
    case 'lever':
      return suite({ levee: 0 });
    case 'poser': {
      const vers = Number(valeur);
      if (e.levee === null || !e.jours[vers] || vers === e.levee || refusDe(e.jours[vers])) return t;
      return suite({ jours: avec(avec(e.jours, vers, e.jours[e.levee]), e.levee, REPOS), levee: null }, `Séance posée ${e.jours[vers].nom.toLowerCase()}`);
    }
    case 'reserver':
      return page({ ecran: 'cours' });
    case 'mot': {
      const mots = [0, 1, 2, 3].map((k) => (k === e.ouvert ? String(valeur) : e.mots[k]));
      const vide = mots.indexOf(undefined);
      return vide < 0 ? suite({ mots }) : { ...t, etat: { ...e, mots, ouvert: vide } };
    }
    case 'ajouter': {
      const [type, jour, heure, chaque] = e.mots as string[];
      const i = e.jours.map(nomDuJour).indexOf(jour);
      // Le cours prend un des jours d'entraînement : s'il tombe un jour de repos, la dernière séance de salle s'efface.
      const enMoins = e.jours[i].sorte === 'repos' ? e.jours.findLastIndex((j) => j.sorte === 'gym') : -1;
      const titre = type === 'Autre' ? 'Cours' : type;
      const cours: Contenu = { sorte: 'cours', titre, detail: `Réservé · ${heure}${chaque === 'Chaque semaine' ? ' · chaque semaine' : ''}`, mot: 'COURS', decor: null };
      return page({ ecran: 'semaine', jours: avec(enMoins < 0 ? e.jours : avec(e.jours, enMoins, REPOS), i, cours) }, `${titre} ${jour}, c’est noté`);
    }
    case 'bravo':
      return suite({ bravo: true }, 'Bravo envoyé à Léa');
    case 'profil':
      return page({ ecran: 'profil' });
    case 'signaler':
      return page({ ecran: 'signaler' });
    case 'envoyer':
      return page({ ecran: 'aujourdhui' }, 'Bien reçu, merci');
  }
}
