// Le petit programme de Cloudflare, appelé seulement quand on demande une adresse qui ne correspond à aucun fichier.
// Pendant une mise à jour, un téléphone peut réclamer un morceau de l'app déjà parti, ou pas encore arrivé. Sans ce
// programme, Cloudflare répondait par la page d'accueil, et le téléphone la gardait un an à la place du morceau :
// l'app restait bloquée (vu en ligne le 23/12). On répond donc « introuvable, ne retiens rien ».
const FICHIER = /^\/(_expo|assets|icones)\/|\.[a-z0-9]+$/i;

const serveur = {
  async fetch(demande, env) {
    const adresse = new URL(demande.url);
    if (FICHIER.test(adresse.pathname)) return new Response('Introuvable', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    return env.ASSETS.fetch(new Request(new URL('/', adresse), demande)); // un lien direct (/progres) : l'app affiche le bon écran
  },
};

export default serveur;
