-- Mejl „Prvi pregled je gotov” ide jednom po nalogu, i kad se parcela obriše i doda ponovo.
alter table users add column first_check_notified_at timestamptz;
