-- Mejl da probni period uskoro ističe ide jednom po pretplati (odluka docs/odluke/0012-paketi-kao-podaci.md).
alter table subscriptions add column ending_notified_at timestamptz;
