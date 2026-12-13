-- Migracja modulu logowania. Uruchomic na bazie zszs po 01_init.sql (i opcjonalnym 02_seed.sql).
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path TO zszs, public;

ALTER TABLE pracownik ADD COLUMN IF NOT EXISTS login text;
CREATE UNIQUE INDEX IF NOT EXISTS uq_pracownik_login ON pracownik(login);

-- Automatyczne aliasy tylko dla jednoznacznych lokalnych czesci adresow e-mail.
WITH kandydaci AS (
    SELECT split_part(email, '@', 1) AS alias, min(id) AS id
    FROM pracownik
    WHERE position('@' IN email) > 1
      AND split_part(email, '@', 1) !~ '[[:space:]]'
    GROUP BY split_part(email, '@', 1)
    HAVING count(*) = 1
)
UPDATE pracownik p SET login = k.alias
FROM kandydaci k
WHERE p.id = k.id AND p.login IS NULL
  AND NOT EXISTS (SELECT 1 FROM pracownik x WHERE x.login = k.alias);

CREATE TABLE IF NOT EXISTS sesja (
    id uuid PRIMARY KEY,
    pracownik_id bigint NOT NULL REFERENCES pracownik(id) ON DELETE CASCADE,
    ostatnia_aktywnosc timestamptz NOT NULL DEFAULT statement_timestamp(),
    wygasa timestamptz NOT NULL DEFAULT (statement_timestamp() + interval '12 hours')
);
CREATE INDEX IF NOT EXISTS ix_sesja_pracownik ON sesja(pracownik_id);
CREATE INDEX IF NOT EXISTS ix_sesja_wygasa ON sesja(wygasa);

CREATE OR REPLACE FUNCTION uniewaznij_sesje_pracownika() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.aktywny IS DISTINCT FROM NEW.aktywny OR
       OLD.haslo_hash IS DISTINCT FROM NEW.haslo_hash OR
       OLD.rola IS DISTINCT FROM NEW.rola THEN
        DELETE FROM zszs.sesja WHERE pracownik_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_uniewaznij_sesje ON pracownik;
CREATE TRIGGER trg_uniewaznij_sesje
AFTER UPDATE OF aktywny, haslo_hash, rola ON pracownik
FOR EACH ROW EXECUTE FUNCTION uniewaznij_sesje_pracownika();
COMMIT;
