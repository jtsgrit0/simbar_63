-- Bounded artist directory pages. Only the Edge service can call this function.
create or replace function simbar_private.browse_lineup_artists(p_after integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if pg_catalog.current_setting('role', true) is distinct from 'service_role' then
    raise insufficient_privilege using message = 'Service role required';
  end if;
  if p_after is null or p_after < 0 or p_after > 10000000 then
    return '[]'::jsonb;
  end if;
  return (
    with active as (
      select s.source_sha256
      from simbar_private.lineup_catalog_snapshots as s
      where s.row_count > 0
      order by s.imported_at desc nulls last, s.source_sha256 desc
      limit 1
    ),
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
    shortlist as (
      select c.source_rank, c.name_key, c.display_name, c.alternate_name
      from active s
      join simbar_private.lineup_artist_catalog c on c.source_sha256=s.source_sha256
      where c.source_rank > p_after
      order by c.source_rank
      limit 20
    )
    select coalesce(pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object('id',c.source_rank,'name',c.display_name,
        'alias',coalesce(nullif(c.alternate_name,''),m.a),'genre',m.g,'showcase_key',m.k)
        order by c.source_rank), '[]'::jsonb)
    from shortlist c
    left join curated m on m.r=c.source_rank and m.n=simbar_private.lineup_search_key(c.name_key)
  );
end;
$$;
revoke all on function simbar_private.browse_lineup_artists(integer) from public, anon, authenticated, service_role;
grant execute on function simbar_private.browse_lineup_artists(integer) to service_role;

create or replace function public.browse_lineup_artists(p_after integer)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select simbar_private.browse_lineup_artists(p_after)
$$;
revoke all on function public.browse_lineup_artists(integer) from public, anon, authenticated, service_role;
grant execute on function public.browse_lineup_artists(integer) to service_role;
notify pgrst, 'reload schema';
