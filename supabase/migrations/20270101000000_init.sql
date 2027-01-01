-- Karma 100 : comptes, séries synchronisées et groupes privés.
-- Toute la sécurité repose sur ces règles : la clé publique de l'appli ne donne accès à rien d'autre.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 30)
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  invite_code text not null unique,
  owner_id uuid not null references public.profiles on delete cascade,
  base_goal int not null default 100 check (base_goal between 1 and 1000),
  days int not null default 90 check (days between 1 and 366),
  penalty int not null default 10 check (penalty between 0 and 500)
);

create table public.members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.challenges (
  user_id uuid primary key references public.profiles on delete cascade,
  start_date date not null,
  tracking_since date not null,
  base_goal int not null check (base_goal between 1 and 1000),
  days int not null check (days between 1 and 366),
  penalty int not null check (penalty between 0 and 500),
  -- Groupe dont les règles s'appliquent.
  group_id uuid references public.groups on delete set null,
  updated_at timestamptz not null default now()
);

create table public.series (
  user_id uuid not null references public.profiles on delete cascade,
  id text not null check (char_length(id) between 1 and 40),
  date date not null,
  reps int not null check (reps between 1 and 1000),
  at timestamptz not null,
  -- Suppression douce : les autres appareils doivent l'apprendre.
  deleted boolean not null default false,
  primary key (user_id, id)
);

create table public.day_modes (
  user_id uuid not null references public.profiles on delete cascade,
  date date not null,
  mode text not null check (mode in ('s', 'd')),
  primary key (user_id, date)
);

-- Réactions et commentaires portent sur la journée d'un membre, à l'intérieur d'un groupe.
create table public.reactions (
  group_id uuid not null,
  target_id uuid not null,
  date date not null,
  author_id uuid not null,
  emoji text not null check (emoji in ('💪', '🔥')),
  primary key (group_id, target_id, date, author_id, emoji),
  foreign key (group_id, target_id) references public.members on delete cascade,
  foreign key (group_id, author_id) references public.members on delete cascade
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  target_id uuid not null,
  date date not null,
  author_id uuid not null,
  body text not null check (char_length(trim(body)) between 1 and 300),
  created_at timestamptz not null default now(),
  foreign key (group_id, target_id) references public.members on delete cascade,
  foreign key (group_id, author_id) references public.members on delete cascade
);

-- security definer : évite la récursion des règles sur "members".
-- Ces fonctions ne répondent jamais que pour la personne connectée.
create function public.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where group_id = gid and user_id = auth.uid())
$$;

create function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members mine join public.members theirs using (group_id)
    where mine.user_id = auth.uid() and theirs.user_id = other
  )
$$;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.challenges enable row level security;
alter table public.series enable row level security;
alter table public.day_modes enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;

create policy read on public.profiles for select to authenticated using (id = auth.uid() or public.shares_group(id));
create policy add on public.profiles for insert to authenticated with check (id = auth.uid());
create policy edit on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy read on public.groups for select to authenticated using (public.is_member(id));
create policy edit on public.groups for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy read on public.members for select to authenticated using (public.is_member(group_id));
create policy leave on public.members for delete to authenticated using (
  user_id = auth.uid() or exists (select 1 from public.groups g where g.id = group_id and g.owner_id = auth.uid())
);

create policy own on public.challenges for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (group_id is null or public.is_member(group_id)));
create policy own on public.series for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.day_modes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy read on public.reactions for select to authenticated using (public.is_member(group_id));
create policy add on public.reactions for insert to authenticated with check (author_id = auth.uid() and public.is_member(group_id));
create policy remove on public.reactions for delete to authenticated using (author_id = auth.uid());

create policy read on public.comments for select to authenticated using (public.is_member(group_id));
create policy add on public.comments for insert to authenticated with check (author_id = auth.uid() and public.is_member(group_id));
create policy remove on public.comments for delete to authenticated using (author_id = auth.uid());

-- Créer ou rejoindre un groupe ne passe que par ces deux fonctions.
create function public.create_group(group_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.groups (name, invite_code, owner_id)
    values (trim(group_name), upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), auth.uid())
    returning id into gid;
  insert into public.members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

create function public.join_group(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into gid from public.groups where invite_code = upper(trim(code));
  if gid is null then raise exception 'unknown code'; end if;
  insert into public.members (group_id, user_id) values (gid, auth.uid()) on conflict do nothing;
  return gid;
end $$;

-- Séries d'une personne, groupées par jour. Interne : non exposée à l'appli.
create function public.days_of(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(date, jsonb_build_object('series', series, 'mode', mode)), '{}')
  from (
    select s.date,
           jsonb_agg(jsonb_build_object('id', s.id, 'reps', s.reps, 'at', s.at) order by s.at) as series,
           (select m.mode from public.day_modes m where m.user_id = uid and m.date = s.date) as mode
    from public.series s where s.user_id = uid and not s.deleted group by s.date
  ) d
$$;

-- Tout ce qu'il faut à un appareil pour se synchroniser, en un seul appel.
create function public.my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', (select name from public.profiles where id = auth.uid()),
    'challenge', (
      select jsonb_build_object(
        'startDate', c.start_date, 'trackingSince', c.tracking_since, 'updatedAt', c.updated_at,
        'groupId', g.id,
        'rules', jsonb_build_object(
          'baseGoal', coalesce(g.base_goal, c.base_goal),
          'days', coalesce(g.days, c.days),
          'penalty', coalesce(g.penalty, c.penalty)))
      from public.challenges c
      left join public.members m on m.group_id = c.group_id and m.user_id = c.user_id
      left join public.groups g on g.id = m.group_id
      where c.user_id = auth.uid()),
    'days', public.days_of(auth.uid()),
    'deleted', (select coalesce(jsonb_agg(id), '[]') from public.series where user_id = auth.uid() and deleted))
$$;

-- Les membres d'un groupe avec leur challenge, réservé aux membres.
create function public.group_board(gid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.is_member(gid) then (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name,
      'startDate', c.start_date, 'trackingSince', c.tracking_since,
      'rules', jsonb_build_object(
        'baseGoal', coalesce(g.base_goal, c.base_goal),
        'days', coalesce(g.days, c.days),
        'penalty', coalesce(g.penalty, c.penalty)),
      'days', public.days_of(p.id)
    ) order by m.joined_at), '[]')
    from public.members m
    join public.profiles p on p.id = m.user_id
    left join public.challenges c on c.user_id = m.user_id
    left join public.members om on om.group_id = c.group_id and om.user_id = c.user_id
    left join public.groups g on g.id = om.group_id
    where m.group_id = gid
  ) end
$$;

-- Hors d'un groupe (départ ou retrait), ses règles ne s'appliquent plus.
create function public.forget_group_rules() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.challenges set group_id = null where user_id = old.user_id and group_id = old.group_id;
  return old;
end $$;
create trigger forget_group_rules after delete on public.members
  for each row execute function public.forget_group_rules();

-- Droits : rien pour les visiteurs anonymes, le strict nécessaire pour les comptes.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.groups to authenticated;
grant update (name, base_goal, days, penalty) on public.groups to authenticated;
grant select, delete on public.members to authenticated;
grant select, insert, update, delete on public.challenges, public.series, public.day_modes to authenticated;
grant select, insert, delete on public.reactions, public.comments to authenticated;
grant execute on function public.is_member(uuid), public.shares_group(uuid), public.create_group(text),
  public.join_group(text), public.my_data(), public.group_board(uuid) to authenticated;
