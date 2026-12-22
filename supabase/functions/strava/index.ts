// Fonction Supabase « strava » (Deno). C'est le seul endroit qui voit le secret de l'app Strava et
// les jetons d'une personne (plan validé par Curtis le 18/12, betteru-vision/STRAVA-PLAN.md).
//
//   GET  …/strava/debut?passage=<ticket>   l'app y ouvre le navigateur ; renvoie vers la page Strava
//                                          « Autoriser » (https://www.strava.com/oauth/authorize).
//   GET  …/strava/retour?code&state&scope  Strava y revient ; on échange le code contre les jetons,
//                                          on les range au casier et on renvoie dans l'app avec
//                                          ?strava=ok | refuse | portee | deja | erreur.
//   POST …/strava/deconnecter              (session BetterU) efface le lien, puis le révoque chez Strava.
//
// Aucune sortie Strava ne passe ici à l'étape 1, et rien n'est écrit dans les journaux.
// Déployée avec --no-verify-jwt : Strava appelle « retour » sans session BetterU ; « deconnecter »
// vérifie la sienne auprès de Supabase Auth.
// Secrets à poser dans Supabase (Edge Functions › Secrets) : STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET.

declare const Deno: {
  env: { get(nom: string): string | undefined };
  serve(f: (r: Request) => Promise<Response>): void;
};

const STRAVA = 'https://www.strava.com';
// read : profil de base ; activity:read_all : les courses, y compris celles en « Moi uniquement ».
export const PORTEE = 'read,activity:read_all';
const TICKET = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// L'app ne sert à rien sans ses courses : sans l'une de ces portées, on n'enregistre pas le lien.
export function porteeSuffisante(portee: string | null): boolean {
  return (portee ?? '').split(/[\s,]+/).some((p) => p === 'activity:read' || p === 'activity:read_all');
}

// Le retour dans l'app, avec le résultat (le retour a déjà été vérifié par le casier).
export function versApp(retour: string, resultat: string): string {
  const u = new URL(retour);
  u.searchParams.set('strava', resultat);
  return u.toString();
}

export function lienAutorisation(clientId: string, adresseFonction: string, ticket: string): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${adresseFonction}/retour`,
    response_type: 'code',
    approval_prompt: 'auto',
    scope: PORTEE,
    state: ticket,
  });
  return `${STRAVA}/oauth/authorize?${q}`;
}

// ───────────────────────── à l'exécution (Deno seulement) ─────────────────────────
const env = (nom: string) => Deno.env.get(nom) ?? '';
// Nouvelles clés (dictionnaire JSON « default ») si le projet en a, sinon l'ancienne clé.
const cle = (nouvelles: string, ancienne: string): string => {
  try {
    return JSON.parse(env(nouvelles)).default ?? env(ancienne);
  } catch {
    return env(ancienne);
  }
};
const adresseFonction = () => `${env('SUPABASE_URL')}/functions/v1/strava`;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...CORS, 'Content-Type': 'application/json' } });
const texte = (message: string, statut: number) =>
  new Response(message, { status: statut, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
const redirection = (adresse: string) => new Response(null, { status: 302, headers: { Location: adresse } });

// Appel d'une fonction du casier réservée à « strava » (rôle service_role).
async function casier(nom: string, args: Record<string, unknown>): Promise<unknown> {
  const secret = cle('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
  const entetes: Record<string, string> = { apikey: secret, 'Content-Type': 'application/json' };
  if (!secret.startsWith('sb_')) entetes.Authorization = `Bearer ${secret}`; // ancienne clé (JWT)
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${nom}`, { method: 'POST', headers: entetes, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`casier ${nom} : ${r.status}`);
  return r.json();
}

function debut(u: URL): Response {
  const ticket = u.searchParams.get('passage') ?? '';
  if (!TICKET.test(ticket)) return texte('Lien incomplet. Retourne dans BetterU et touche « Connect with Strava ».', 400);
  return redirection(lienAutorisation(env('STRAVA_CLIENT_ID'), adresseFonction(), ticket));
}

async function retour(u: URL): Promise<Response> {
  const ticket = u.searchParams.get('state') ?? '';
  const pris = TICKET.test(ticket) ? ((await casier('strava_passage', { p_jeton: ticket })) as { profil: string; retour: string }[])[0] : undefined;
  if (!pris) return texte('Ce lien a expiré. Retourne dans BetterU et touche à nouveau « Connect with Strava ».', 400);
  const aller = (resultat: string) => redirection(versApp(pris.retour, resultat));
  try {
    const code = u.searchParams.get('code');
    if (u.searchParams.get('error') || !code) return aller('refuse');
    if (!porteeSuffisante(u.searchParams.get('scope'))) return aller('portee');
    const r = await fetch(`${STRAVA}/oauth/token`, {
      method: 'POST',
      body: new URLSearchParams({ client_id: env('STRAVA_CLIENT_ID'), client_secret: env('STRAVA_CLIENT_SECRET'), code, grant_type: 'authorization_code' }),
    });
    if (!r.ok) return aller('erreur');
    const t = await r.json();
    if (!t.athlete?.id || !t.access_token || !t.refresh_token) return aller('erreur');
    const lie = await casier('strava_lier', {
      p_profil: pris.profil,
      p_athlete: t.athlete.id,
      p_acces: t.access_token,
      p_renouvellement: t.refresh_token,
      p_expire_a: new Date(t.expires_at * 1000).toISOString(),
      p_portee: t.scope ?? u.searchParams.get('scope'),
    });
    return aller(lie ? 'ok' : 'deja');
  } catch {
    return aller('erreur');
  }
}

async function deconnecter(req: Request): Promise<Response> {
  const moi = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, {
    headers: { apikey: cle('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), Authorization: req.headers.get('Authorization') ?? '' },
  });
  if (!moi.ok) return json({ erreur: 'session' }, 401);
  const { id } = await moi.json();
  // Effacé chez nous d'abord : même si Strava ne répond pas, plus rien n'est gardé.
  const renouvellement = (await casier('strava_retirer', { p_profil: id })) as string | null;
  let revoque = true;
  if (renouvellement) {
    const r = await fetch(`${STRAVA}/oauth/revoke`, {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`${env('STRAVA_CLIENT_ID')}:${env('STRAVA_CLIENT_SECRET')}`)}` },
      body: new URLSearchParams({ token: renouvellement, token_type_hint: 'refresh_token' }),
    }).catch(() => null);
    revoque = r?.ok ?? false;
  }
  return json({ ok: true, revoque });
}

if (typeof Deno !== 'undefined') {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const u = new URL(req.url);
    try {
      if (req.method === 'GET' && u.pathname.endsWith('/debut')) return debut(u);
      if (req.method === 'GET' && u.pathname.endsWith('/retour')) return await retour(u);
      if (req.method === 'POST' && u.pathname.endsWith('/deconnecter')) return await deconnecter(req);
      return texte('Introuvable.', 404);
    } catch {
      return texte('BetterU n’a pas pu joindre le casier. Réessaie dans un instant.', 500);
    }
  });
}
