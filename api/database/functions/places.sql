-- Funkcije za pretragu mesta (naselja iz OpenStreetMap-a, komanda places:import). Trenutna
-- verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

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
