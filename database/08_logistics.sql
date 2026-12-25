-- Migracja zlecen logistycznych. Uruchomic na bazie zszs po 07_medical_records.sql.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path TO zszs, public;

-- Transport pacjenta i mycie nie wymagaja zlecenia badania.
ALTER TABLE zlecenie_logistyczne ADD COLUMN IF NOT EXISTS karta_pobytu_id bigint REFERENCES karta_pobytu(id) ON DELETE RESTRICT;
UPDATE zlecenie_logistyczne z
SET karta_pobytu_id = b.karta_pobytu_id
FROM zlecenie_badania b
WHERE z.zlecenie_badania_id = b.id AND z.karta_pobytu_id IS NULL;
ALTER TABLE zlecenie_logistyczne ALTER COLUMN karta_pobytu_id SET NOT NULL;
ALTER TABLE zlecenie_logistyczne ALTER COLUMN zlecenie_badania_id DROP NOT NULL;
ALTER TABLE zlecenie_logistyczne ADD COLUMN IF NOT EXISTS data_realizacji timestamp;

COMMIT;
