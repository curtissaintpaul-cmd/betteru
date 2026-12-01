-- BetterU · marche 3 : prévenir l'autre sur son iPhone (retour de Curtis du 01/12 : « sans notif, on
-- l'oublie vite »).
--
-- Choix de Curtis (01/12) :
--   - c'est le CASIER qui envoie la notification, pas l'iPhone de l'expéditeur : l'adresse de
--     notification de chaque iPhone reste privée, personne ne lit celle de l'autre ;
--   - deux occasions : un encouragement reçu, et une séance faite par l'autre ;
--   - l'écran verrouillé montre le prénom et le message, comme Messages.
--
-- Comment ça marche : chaque iPhone donne au casier son adresse de notification (un « jeton » fourni
-- par Expo). Quand une ligne arrive dans `encouragements` ou dans la vitrine `duo`, un déclencheur
-- confie un envoi au service de notifications d'Expo (https://exp.host), par l'extension pg_net de
-- Supabase. L'envoi part APRÈS l'enregistrement et ne le retarde pas ; s'il échoue, le message reste
-- enregistré et apparaît dans l'app comme avant. Seuls le prénom, le texte de l'encouragement ou le
-- type de séance quittent le casier, jamais la forme, le ressenti ni les problèmes.

create extension if not exists pg_net with schema extensions;

-- ───────────────────────── Adresses de notification (privé) ─────────────────────────
-- Une adresse = un iPhone. Si l'iPhone change de profil, son adresse suit le nouveau profil.
create table prive.adresses_notification (
  jeton   text primary key check (jeton ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$'),
  profil  uuid not null references public.profils (id) on delete cascade,
  maj_le  timestamptz not null default now()
);
create index adresses_notification_profil on prive.adresses_notification (profil);
alter table prive.adresses_notification enable row level security; -- aucune règle : personne via l'API
revoke all on prive.adresses_notification from public, anon, authenticated;

-- Seul chemin depuis l'app : « voici l'adresse de CET iPhone, pour MOI ». On ne peut ni lire les
-- adresses, ni en inscrire une au nom de l'autre.
create function public.enregistrer_adresse_notification(jeton text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select prive.est_membre()) then
    raise exception 'BetterU : réservé aux membres' using errcode = '42501';
  end if;
  insert into prive.adresses_notification (jeton, profil)
    values (jeton, (select auth.uid()))
  on conflict on constraint adresses_notification_pkey
    do update set profil = excluded.profil, maj_le = now();
end;
$$;
revoke all on function public.enregistrer_adresse_notification(text) from public, anon;
grant execute on function public.enregistrer_adresse_notification(text) to authenticated;

-- ───────────────────────── Envoi ─────────────────────────
-- Confie à Expo une notification pour chaque iPhone du profil `pour`. `lien` = l'écran ouvert quand
-- on touche la notification. Ne lève jamais d'erreur : une notification ratée ne doit pas faire
-- refuser l'encouragement ou la séance qui l'a déclenchée.
create function prive.notifier(pour uuid, titre text, corps text, lien text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  messages jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', a.jeton, 'title', titre, 'body', corps, 'sound', 'default', 'data', jsonb_build_object('lien', lien)))
    into messages
    from prive.adresses_notification a
   where a.profil = pour;
  if messages is null then return; end if; -- aucun iPhone inscrit
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := messages,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
exception when others then
  raise warning 'BetterU : notification non confiée à Expo (%)', sqlerrm;
end;
$$;
revoke all on function prive.notifier(uuid, text, text, text) from public, anon, authenticated;

-- Un encouragement arrive : « Curtis » / « Bien joué pour ce matin ».
create function prive.notifier_encouragement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform prive.notifier(
    new.pour,
    (select p.prenom from public.profils p where p.id = new.de),
    new.texte,
    '/duo'
  );
  return null;
end;
$$;
revoke all on function prive.notifier_encouragement() from public, anon, authenticated;

create trigger betteru_notifier_encouragement
  after insert on public.encouragements
  for each row execute function prive.notifier_encouragement();

-- Une séance faite arrive dans la vitrine : l'autre est prévenu. Jamais pour une séance pas faite
-- (choix du 30/11), ni pour une séance notée après coup plus d'un jour plus tard (la notification
-- n'aurait plus de sens).
create function prive.notifier_seance_faite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prenom text;
  autre uuid;
begin
  if not new.faite or new.jour < (now() at time zone 'Europe/Paris')::date - 1 then
    return null;
  end if;
  select p.prenom into prenom from public.profils p where p.id = new.proprietaire;
  for autre in select p.id from public.profils p where p.id <> new.proprietaire loop
    perform prive.notifier(
      autre,
      prenom,
      -- « Open gym fait. … » ; sans type connu : « Séance faite. … »
      coalesce(new.type || ' fait', 'Séance faite') || '. Un mot pour l’encourager ?',
      '/duo'
    );
  end loop;
  return null;
end;
$$;
revoke all on function prive.notifier_seance_faite() from public, anon, authenticated;

create trigger betteru_notifier_seance_faite
  after insert on public.duo
  for each row execute function prive.notifier_seance_faite();
