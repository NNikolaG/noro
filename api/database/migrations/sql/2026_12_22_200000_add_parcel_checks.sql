-- Pregled parcele (odluka 0018, ugovor: ParcelCheck). Red nastaje kad detektor prvi put pregleda
-- parcelu (created_at), a svaki sledeći pregled ga osvežava (updated_at). Dok reda nema, parcela
-- još nije pregledana, pa klijent ne sme da kaže da na njoj nema promena.
create table parcel_checks (
    parcel_id bigint primary key references parcels (id) on delete cascade,
    images integer not null check (images >= 0),
    first_image date,
    last_image date,
    -- Prvi snimak koji je imao sa čim da se poredi; null dok ih nema dovoljno za pravilo detektora.
    compared_from date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check ((images = 0) = (first_image is null)),
    check ((images = 0) = (last_image is null)),
    check (first_image <= last_image),
    check (compared_from between first_image and last_image)
);

-- earlier: promena potvrđena pre nego što je parcela dodata. Pokazuje se uz pregled parcele kao
-- pitanje vlasniku; nije upozorenje, pa nema obaveštenja i ne broji se.
alter table alerts
    drop constraint alerts_status_check,
    add constraint alerts_status_check check (status in ('candidate', 'confirmed', 'dismissed', 'earlier'));
