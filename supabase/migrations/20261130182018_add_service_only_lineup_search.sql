-- Public Data API wrapper is callable only by service_role.
-- Anonymous clients use the bounded Edge endpoint, never the tables or helper.
create or replace function simbar_private.lineup_search_key(value text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.translate(
    pg_catalog.normalize(value, 'NFKC'),
    U&'\1100\1101\1102\1103\1104\1105\1106\1107\1108\1109\110A\110B\110C\110D\110E\110F\1110\1111\1112',
    U&'\3131\3132\3134\3137\3138\3139\3141\3142\3143\3145\3146\3147\3148\3149\314A\314B\314C\314D\314E'
  )), '[^[:alnum:]]', '', 'g')
$$;

create or replace function simbar_private.search_lineup_artists(p_query text, p_genre text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text;
  one_char boolean;
  q_initial boolean;
begin
  if pg_catalog.current_setting('role', true) is distinct from 'service_role' then
    raise insufficient_privilege using message = 'Service role required';
  end if;
  if (p_genre is not null and p_genre not in ('metal', 'electronic'))
    or pg_catalog.char_length(coalesce(p_query,'')) > 128 then
    return '[]'::jsonb;
  end if;
  q := simbar_private.lineup_search_key(coalesce(p_query,''));
  if pg_catalog.char_length(q) > 128 or (q = '' and p_genre is null) then
    return '[]'::jsonb;
  end if;
  one_char := pg_catalog.char_length(q) = 1;
  q_initial := q ~ U&'^[\3131-\314E]+$';
  return (
    with active as (
      select s.source_sha256
      from simbar_private.lineup_catalog_snapshots as s
      where s.row_count > 0
      order by s.imported_at desc nulls last, s.source_sha256 desc
      limit 1
    ),
    -- Genre labels are explicit. A missing label is unknown, not "other."
    -- Rank plus normalized name guard curated metadata across workbook updates.
    curated (r, n, g, k, a) as (values
      (18, U&'\D0A4\B77C\B77C', 'electronic', null, null),
      (395, U&'\D06C\B799\BCA0\B9AC', 'metal', null, null),
      (439, U&'\BA54\C368\B4DC', 'metal', null, null),
      (1006, U&'\BBF8\C5ED\C218\C5FC', 'metal', null, null),
      (1458, U&'\D06C\B798\C26C', 'metal', null, null),
      (5172, U&'\D06C\B799\C2E4\BC84', 'metal', null, null),
      (323, U&'\D3F4\B9AC\C544\BAA8\B9AC', null, 'polyamory', 'POLYAMORY'),
      (620, U&'\D504\B9AC\C70C', null, 'freewill', 'Freewill'),
      (623, U&'\C904\B77C\C774\C6D0\CE20\BAA8\C5B4', null, 'julywantsmore', 'JULYWANTSMORE'),
      (1465, U&'\B354\D53D\C2A4', null, 'the-fix', 'THE FIX'),
      (3229, U&'\D601\C624', null, 'hyukoh', 'HYUKOH'),
      (4926, U&'\C2E4\B9AC\CE74\AC94', null, 'silica-gel', 'Silica Gel'),
      (4944, U&'\B354\BC1C\B8EC\D2F0\C5B4\C2A4', null, 'the-volunteers', 'The Volunteers'),
      (5841, U&'\C0C8\C18C\B144', null, 'se-so-neon', 'SE SO NEON'),
      (6590, U&'\AC80\C815\CE58\B9C8', null, 'the-black-skirts', 'The Black Skirts')
    ),
    -- One Latin letter/digit or Hangul initial takes the existing bucket indexes.
    -- Other script initials use the verified normalized-name path.
    candidates as (
      select c.source_rank, c.display_name, c.alternate_name, c.name_key,
        c.alternate_key, c.initials_key, c.alternate_initials_key
      from active s
      join simbar_private.lineup_artist_catalog c on c.source_sha256=s.source_sha256
      where ((not one_char or q !~ '^[a-z0-9]$' and not q_initial)
        or c.first_bucket=pg_catalog.upper(q)
        or c.alternate_bucket=pg_catalog.upper(q)
        or c.source_rank in (select r from curated where a is not null))
      and (p_genre is null or c.source_rank in (select r from curated where g=p_genre))
    ),
    keys as (
      select c.source_rank as id, c.display_name as name,
        coalesce(nullif(c.alternate_name,''), m.a) as alias, m.g as genre, m.k as showcase_key,
        name_norm.val as nm, simbar_private.lineup_search_key(coalesce(nullif(c.alternate_key,''),m.a,'')) as al,
        case when q_initial then simbar_private.lineup_search_key(c.initials_key) else '' end as ni,
        case when q_initial then simbar_private.lineup_search_key(c.alternate_initials_key) else '' end as ai
      from candidates c
      cross join lateral (select simbar_private.lineup_search_key(c.name_key) as val) name_norm
      left join curated m on m.r=c.source_rank and m.n=name_norm.val
      where p_genre is null or m.g=p_genre
    ),
    ranked as (
      select id,name,alias,genre,showcase_key,
        case
          when q = '' then 0
          when nm=q or al=q then 0
          when pg_catalog.starts_with(nm,q) or pg_catalog.starts_with(al,q) then 1
          when q_initial and (ni=q or ai=q) then 0
          when q_initial and (pg_catalog.starts_with(ni,q) or pg_catalog.starts_with(ai,q)) then 1
          when not one_char and (pg_catalog.strpos(nm,q)>0 or pg_catalog.strpos(al,q)>0
            or (q_initial and (pg_catalog.strpos(ni,q)>0 or pg_catalog.strpos(ai,q)>0))) then 2
          else null
        end as relevance
      from keys
    )
    select coalesce(pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object('id',id,'name',name,'alias',alias,'genre',genre,'showcase_key',showcase_key)
      order by relevance, (case when relevance=0 and showcase_key is not null then 0 else 1 end), id), '[]'::jsonb)
    from (
      select * from ranked where relevance is not null
      order by relevance, (case when relevance=0 and showcase_key is not null then 0 else 1 end), id limit 20
    ) matches
  );
end;
$$;

revoke all on function simbar_private.lineup_search_key(text) from public, anon, authenticated, service_role;
revoke all on function simbar_private.search_lineup_artists(text,text) from public, anon, authenticated, service_role;
grant usage on schema simbar_private to service_role;
grant execute on function simbar_private.search_lineup_artists(text,text) to service_role;

create or replace function public.search_lineup_artists(p_query text, p_genre text default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select simbar_private.search_lineup_artists(p_query,p_genre)
$$;
revoke all on function public.search_lineup_artists(text,text) from public, anon, authenticated, service_role;
grant execute on function public.search_lineup_artists(text,text) to service_role;
notify pgrst, 'reload schema';
