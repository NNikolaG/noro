-- Šta paket meri i koliko često (odluka docs/odluke/0012-paketi-kao-podaci.md): besplatan samo
-- optiku jednom nedeljno, a plaćeni (i probni period) i radar, na 3 dana. Svako merenje troši
-- zahtev iz mesečne kvote izvora.
alter table plans
    add column radar boolean not null default false,
    add column monitoring_interval_days smallint not null default 7 check (monitoring_interval_days between 1 and 31);

update plans set radar = true, monitoring_interval_days = 3, updated_at = now() where code in ('cuvar', 'imanje');

-- Povratne kolone funkcije se menjaju, pa create or replace nije dovoljan.
drop function billing_status(bigint);

create or replace function billing_status(user_id bigint)
returns table (
    plan_code text,
    plan_name text,
    max_parcels integer,
    max_area_ha numeric,
    radar boolean,
    monitoring_interval_days smallint,
    ends_at timestamptz,
    source text,
    status text,
    parcels bigint,
    area_ha numeric
)
language sql
stable
as $$
    with current_plan as (
        select p.code, p.name, p.max_parcels, p.max_area_ha, p.radar, p.monitoring_interval_days, p.rank,
            s.ends_at, s.source, s.status
        from subscriptions s
        join plans p on p.id = s.plan_id
        where s.user_id = billing_status.user_id
          and s.status in ('active', 'grace_period', 'canceled')
          and s.starts_at <= now()
          and (s.ends_at is null or s.ends_at > now())
        union all
        select p.code, p.name, p.max_parcels, p.max_area_ha, p.radar, p.monitoring_interval_days, p.rank,
            null, null, null
        from plans p
        where p.is_default
        order by rank desc, ends_at desc nulls first
        limit 1
    )
    select c.code, c.name, c.max_parcels, c.max_area_ha, c.radar, c.monitoring_interval_days,
        c.ends_at, c.source, c.status, u.parcels, u.area_ha
    from current_plan c
    cross join (
        select count(*) as parcels, coalesce(sum(p.area_ha), 0) as area_ha
        from parcels p
        where p.user_id = billing_status.user_id and p.monitoring_status = 'active'
    ) u
$$;
