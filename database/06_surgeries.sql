-- Migracja zabiegow operacyjnych. Uruchomic na bazie zszs po 05_admissions.sql.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path TO zszs, public;

-- Jeden blok operacyjny, jeden zabieg w danym terminie.
CREATE UNIQUE INDEX IF NOT EXISTS uq_zabieg_termin ON zabieg_operacyjny (termin);
ALTER TABLE zabieg_operacyjny ADD COLUMN IF NOT EXISTS sala_r_odrzucona boolean NOT NULL DEFAULT false;

COMMIT;
