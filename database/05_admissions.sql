-- Migracja kart pobytu. Uruchomic po 04_beds.sql na bazie zszs.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path TO zszs, public;

-- Jedno lozko i jeden pacjent moga miec tylko jeden aktywny pobyt.
-- Zakonczone pobyty pozostaja w historii.
ALTER TABLE karta_pobytu DROP CONSTRAINT IF EXISTS karta_pobytu_lozko_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_karta_aktywne_lozko
    ON karta_pobytu (lozko_id) WHERE data_wypisu IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_karta_aktywny_pacjent
    ON karta_pobytu (pacjent_id) WHERE data_wypisu IS NULL;

ALTER TABLE karta_pobytu ADD COLUMN IF NOT EXISTS wypis_oczekuje boolean NOT NULL DEFAULT false;

COMMIT;
