-- Migracja powiadomien. Uruchomic na bazie zszs po 10_blood_bank.sql.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path TO zszs, public;

ALTER TABLE zlecenie_badania ADD COLUMN IF NOT EXISTS data_alertu timestamp;
ALTER TABLE zlecenie_badania ADD COLUMN IF NOT EXISTS data_odczytu_alertu timestamp;
-- Starym zleceniom nie przypisujemy sztucznej daty rozpoczecia oczekiwania.
ALTER TABLE zlecenie_logistyczne ADD COLUMN IF NOT EXISTS data_zlecenia timestamp;
ALTER TABLE zlecenie_logistyczne ALTER COLUMN data_zlecenia SET DEFAULT LOCALTIMESTAMP;

COMMIT;
