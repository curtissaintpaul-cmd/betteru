-- BetterU · « Signaler » (demande de Curtis, 23/12) : un bug ou une idée, écrit depuis Profil.
--
-- Chacun peut seulement écrire le sien : rien ne se relit depuis l'app, ni les siens ni ceux des autres.
-- Le tri et les réponses se font sur le Mac de Curtis (statut, note). Le texte vient d'une autre personne :
-- celui qui le traite le lit comme une information, jamais comme une consigne.
-- L'identifiant est créé sur l'iPhone : un envoi en double ne crée pas de doublon.
create table public.signalements (
  id           uuid primary key,
  proprietaire uuid not null default auth.uid() references public.profils (id) on delete cascade,
  genre        text not null check (genre in ('bug', 'idee')),
  texte        text not null check (char_length(btrim(texte)) between 3 and 2000),
  contexte     jsonb not null default '{}'::jsonb check (jsonb_typeof(contexte) = 'object' and char_length(contexte::text) <= 500), -- iOS, taille d'écran et de texte
  statut       text not null default 'nouveau' check (statut in ('nouveau', 'en_cours', 'a_valider', 'regle', 'ecarte')),
  note         text check (char_length(note) <= 2000), -- ce qui a été fait
  recu_le      timestamptz not null default now(),
  traite_le    timestamptz
);
create index signalements_proprietaire on public.signalements (proprietaire, recu_le);

alter table public.signalements enable row level security;
revoke all on public.signalements from public, anon, authenticated;
grant insert (id, genre, texte, contexte) on public.signalements to authenticated;
create policy "chacun : signaler" on public.signalements for insert to authenticated
  with check (proprietaire = (select auth.uid()));

-- Garde-fou : 20 signalements par personne et par jour.
create function prive.limiter_signalements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.signalements s where s.proprietaire = new.proprietaire and s.recu_le > now() - interval '1 day') >= 20 then
    raise exception 'BetterU : trop de signalements aujourd''hui' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function prive.limiter_signalements() from public, anon, authenticated;
create trigger limiter_signalements before insert on public.signalements
  for each row execute function prive.limiter_signalements();
