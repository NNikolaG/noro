-- Potesi i vrhovi u pretrazi mesta: šuma se često zove po njima, a ne po selu.
alter table places
    drop constraint places_kind_check,
    add constraint places_kind_check check (kind in ('city', 'town', 'suburb', 'village', 'hamlet', 'locality', 'peak'));
