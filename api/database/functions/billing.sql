-- Funkcije domena billing. Trenutna verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

-- billing_status je paket koji korisnik sada ima i koliko ga troši. Paket je najbolji (najveći
-- rank) iz važećih pretplata; pretplate smeju da se preklapaju (kupljena na vebu i u
-- prodavnici aplikacija, probni period uz plaćenu). Bez važeće pretplate važi podrazumevani
-- paket. Od dve pretplate na isti paket važi ona koja duže traje. Pretplata važi u svom
-- periodu, osim kad je izvor javio da je istekla ili da je novac vraćen. U potrošnju ulaze
-- samo parcele pod nadzorom; pauzirana parcela ne troši paket. source i status su od važeće
-- pretplate; za podrazumevani paket su null. radar i monitoring_interval_days kažu šta paket
-- meri i koliko često.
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

-- billing_fit_monitoring usklađuje nadzor korisnika sa paketom: prate se parcele koje staju u
-- paket, prvo one koje se već prate, pa najstarije. Prateća parcela koja ne staje pauzira se
-- (monitoring_paused_by = 'plan'), a parcela koju je pauzirao paket nastavlja se kad stane.
-- Parcele koje je pauzirao korisnik se ne diraju. Vraća parcele kojima je promenjen nadzor.
-- Pozivalac prvo zaključava red korisnika (billing.Lock), kao i upis parcele.
create or replace function billing_fit_monitoring(user_id bigint)
returns table (parcel_id bigint, parcel_name text, new_status text)
language plpgsql
as $$
declare
    s record;
    p record;
    used_parcels integer := 0;
    used_area numeric := 0;
begin
    select * into s from billing_status(billing_fit_monitoring.user_id);
    for p in
        select x.id, x.name, x.area_ha, x.monitoring_status
        from parcels x
        where x.user_id = billing_fit_monitoring.user_id
          and (x.monitoring_status = 'active' or x.monitoring_paused_by = 'plan')
        order by x.monitoring_status = 'active' desc, x.created_at, x.id
    loop
        if (s.max_parcels is null or used_parcels < s.max_parcels)
           and (s.max_area_ha is null or used_area + p.area_ha <= s.max_area_ha) then
            used_parcels := used_parcels + 1;
            used_area := used_area + p.area_ha;
            if p.monitoring_status = 'paused' then
                update parcels set monitoring_status = 'active', monitoring_paused_by = null, updated_at = now()
                where id = p.id;
                parcel_id := p.id; parcel_name := p.name; new_status := 'active';
                return next;
            end if;
        elsif p.monitoring_status = 'active' then
            update parcels set monitoring_status = 'paused', monitoring_paused_by = 'plan', updated_at = now()
            where id = p.id;
            parcel_id := p.id; parcel_name := p.name; new_status := 'paused';
            return next;
        end if;
    end loop;
end
$$;
