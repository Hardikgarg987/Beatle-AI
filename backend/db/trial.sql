-- Run once as the database owner. Do not grant browser clients access.
begin;
create schema if not exists beatle_private;
revoke all on schema beatle_private from public, anon, authenticated;
create table if not exists beatle_private.starts (
    invitation text primary key,
    visitor text,
    admitted timestamptz not null
);
alter table beatle_private.starts enable row level security;
revoke all on beatle_private.starts from public, anon, authenticated;

create or replace function public.beatle_admit(ticket text, visitor_id text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
    stamp timestamptz;
    retry_at timestamptz;
begin
    if ticket is null or visitor_id is null or ticket !~ '^[a-f0-9]{64}$'
       or visitor_id !~ '^[a-f0-9]{64}$' then
        raise exception 'Invalid digest';
    end if;
    -- Serialize the check and insert across restarts and competing workers.
    lock table beatle_private.starts in exclusive mode;
    stamp := clock_timestamp();
    update beatle_private.starts set visitor = null
      where visitor is not null and admitted <= stamp - interval '24 hours';
    if exists (select from beatle_private.starts where invitation = ticket) then
        return -1;
    end if;
    -- 180s task timeout + 60s provider window + 10s admission margin.
    select greatest(max(admitted) + interval '250 seconds',
        case when count(*) >= 5 then min(admitted) + interval '24 hours' end,
        case when count(*) filter (where visitor = visitor_id) >= 2
             then min(admitted) filter (where visitor = visitor_id) + interval '24 hours' end)
      into retry_at from beatle_private.starts
      where admitted > stamp - interval '24 hours';
    if retry_at > stamp then
        return ceil(extract(epoch from retry_at - stamp))::integer;
    end if;
    insert into beatle_private.starts values (ticket, visitor_id, stamp);
    return 0;
end;
$$;
revoke all on function public.beatle_admit(text,text) from public, anon, authenticated;
grant execute on function public.beatle_admit(text,text) to service_role;
commit;
