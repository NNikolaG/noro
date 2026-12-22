-- Od kog dana optički snimci ponovo mogu da nađu novu promenu na parceli (Settings.WaitFullBaseline
-- u detektoru; ugovor: Alert.optical_paused_until). Upisuje ga obrada. Prazno kad optika nije
-- potvrdila promenu, pa parcelu ocenjuje bez prekida.
alter table alerts
    add column optical_paused_until timestamptz,
    add constraint alerts_optical_pause_check check (optical_paused_until is null or optical);

-- Za ranije upisane promene se prvi sumnjiv snimak ne zna, pa se računa od snimka potvrde.
-- Sledeća obrada parcele upisuje tačan dan.
update alerts set optical_paused_until = observed_to + interval '395 days'
where optical and status in ('confirmed', 'earlier');
