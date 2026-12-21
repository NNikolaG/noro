-- places_fold svodi ime mesta na oblik za pretragu: latinica, mala slova, bez kvačica i znakova.
-- „Ђурђево”, „Đurđevo”, „Djurdjevo” i „durdevo” daju isto.
create or replace function places_fold(value text)
returns text
language sql
immutable strict parallel safe
as $$
    select btrim(regexp_replace(replace(lower(translate(
        replace(replace(replace(replace(replace(replace(value,
            'Љ', 'lj'), 'љ', 'lj'), 'Њ', 'nj'), 'њ', 'nj'), 'Џ', 'dz'), 'џ', 'dz'),
        'АБВГДЂЕЖЗИЈКЛМНОПРСТЋУФХЦЧШабвгдђежзијклмнопрстћуфхцчшČĆŽŠĐčćžšđ',
        'abvgddezzijklmnoprstcufhccsabvgddezzijklmnoprstcufhccsCCZSDcczsd')),
        'dj', 'd'), '[^a-z0-9]+', ' ', 'g'))
$$;

-- Naselja Srbije iz OpenStreetMap-a (ODbL), za pretragu mesta pri crtanju (ugovor: Place).
-- Puni ih komanda places:import; odluka docs/odluke/0011-opstine-iz-osm.md.
create table places (
    id bigint generated always as identity primary key,
    osm_id bigint not null unique,
    name text not null check (length(name) between 1 and 200),
    kind text not null check (kind in ('city', 'town', 'suburb', 'village', 'hamlet')),
    -- Opština u kojoj je naselje; null dok opštine nisu uvezene ili van njihovih granica.
    municipality text,
    center geometry(Point, 4326) not null,
    search text not null generated always as (places_fold(name)) stored,
    municipality_search text generated always as (places_fold(municipality)) stored,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index places_center_idx on places using gist (center);
