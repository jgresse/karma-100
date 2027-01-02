-- Pompes sur les genoux : une information par série.
-- Rejouable sans risque. Les séries déjà saisies restent classiques.
alter table public.series add column if not exists knees boolean not null default false;

-- « knees » n'est transmis que lorsqu'il est vrai.
create or replace function public.days_of(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(date, jsonb_build_object('series', series, 'mode', mode)), '{}')
  from (
    select s.date,
           jsonb_agg(
             jsonb_strip_nulls(jsonb_build_object('id', s.id, 'reps', s.reps, 'at', s.at, 'knees', case when s.knees then true end))
             order by s.at) as series,
           (select m.mode from public.day_modes m where m.user_id = uid and m.date = s.date) as mode
    from public.series s where s.user_id = uid and not s.deleted group by s.date
  ) d
$$;

-- Que l'API voie la nouvelle colonne tout de suite.
notify pgrst, 'reload schema';
