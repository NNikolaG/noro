-- Zemlje i regioni koje Noro pokriva (odluka docs/odluke/0019-oblast-kao-podatak.md). Oblast je
-- pravougaonik oko svih uključenih redova: po njemu API prima granice parcela, a klijent ograničava
-- mapu. Nova zemlja je nov red (komanda coverage:set), bez izmene koda.
create table coverage_areas (
    id bigint generated always as identity primary key,
    code text not null unique check (code ~ '^[a-z][a-z0-9_-]{0,39}$'),
    name text not null check (length(name) between 1 and 100),
    west numeric(7, 4) not null check (west >= -180),
    south numeric(7, 4) not null check (south >= -90),
    east numeric(7, 4) not null check (east <= 180),
    north numeric(7, 4) not null check (north <= 90),
    enabled boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (west < east and south < north)
);

-- Okviri zemalja iz OpenStreetMap-a (23. 12. 2026), zaokruženi naviše na 0,1 stepen.
insert into coverage_areas (code, name, west, south, east, north) values
    ('rs', 'Srbija', 18.8, 42.2, 23.1, 46.2),
    ('ba', 'Bosna i Hercegovina', 15.7, 42.5, 19.7, 45.3),
    ('hr', 'Hrvatska', 13.2, 42.1, 19.5, 46.6),
    ('me', 'Crna Gora', 18.4, 41.6, 20.4, 43.6),
    ('mk', 'Severna Makedonija', 20.4, 40.8, 23.1, 42.4),
    ('bg', 'Bugarska', 22.3, 41.2, 28.9, 44.3);
