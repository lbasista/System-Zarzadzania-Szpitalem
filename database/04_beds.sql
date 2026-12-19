-- Migracja modulu lozek. Uruchomic na bazie zszs po 01_init.sql.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path TO zszs, public;

ALTER TABLE lozko ADD COLUMN IF NOT EXISTS dezynfekcja_zakonczona boolean NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'zszs.lozko'::regclass
          AND conname = 'ck_lozko_dezynfekcja'
    ) THEN
        ALTER TABLE lozko ADD CONSTRAINT ck_lozko_dezynfekcja
            CHECK (NOT dezynfekcja_zakonczona OR status = 'Do_Dezynfekcji');
    END IF;
END $$;
COMMIT;
