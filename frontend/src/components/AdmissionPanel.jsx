import { useEffect, useState } from "react";
import {
    pobierzDostepneLozka,
    pobierzSale,
    przeniesPacjenta,
    przyjmijPacjenta,
    rozpatrzWypis,
    wystawWypis,
    zmienStanZdrowia,
} from "../api/admissions";

const TRYBY_PRZYJECIA = [
    { wartosc: "Skierowanie", etykieta: "Skierowanie" },
    { wartosc: "SOR", etykieta: "SOR" },
    { wartosc: "CITO", etykieta: "CITO" },
    { wartosc: "Planowy_Zabieg", etykieta: "Planowy Zabieg" },
];

const PROPONOWANE_STANY_ZDROWIA = [
    "Dobry",
    "Stabilny",
    "Stabilny, pod obserwacją",
    "Średni",
    "Po zabiegu, stabilny",
    "Niestabilny",
    "Ciężki",
    "Krytyczny",
];

export default function AdmissionPanel({
    token,
    pacjent,
    pobyt,
    currentUser,
    oddzialyLista = [],
    onZmiana,
    onSessionExpired,
}) {
    const czyLekarz = ["Lekarz", "Ordynator"].includes(currentUser?.rola);
    const czyOrdynator = currentUser?.rola === "Ordynator";
    const czySanitariusz = currentUser?.rola === "Sanitariusz";

    const [dostepneLozka, setDostepneLozka] = useState([]);
    const [sale, setSale] = useState([]);
    const [trybPrzyjecia, setTrybPrzyjecia] = useState("Skierowanie");
    const [stanZdrowia, setStanZdrowia] = useState("");
    const [wybraneLozko, setWybraneLozko] = useState("");
    const [zapisywanie, setZapisywanie] = useState(false);
    const [blad, setBlad] = useState("");
    const [info, setInfo] = useState("");

    const maAktywnyPobyt = Boolean(pobyt);

    useEffect(() => {
        setBlad("");
        setInfo("");
    }, [pacjent?.id]);

    useEffect(() => {
        setStanZdrowia(pobyt?.stan_zdrowia || "");
        setTrybPrzyjecia("Skierowanie");
        setWybraneLozko("");
    }, [pacjent?.id, pobyt?.id, pobyt?.stan_zdrowia]);

    useEffect(() => {
        if (!pacjent || !czyLekarz) return;

        let anulowano = false;
        const filtrOddzialu = maAktywnyPobyt ? null : currentUser?.oddzial_id;

        async function zaladujLozkaISale() {
            try {
                const [lozkaDane, saleDane] = await Promise.all([
                    pobierzDostepneLozka(token, filtrOddzialu),
                    pobierzSale(token, filtrOddzialu),
                ]);
                if (anulowano) return;
                setDostepneLozka(Array.isArray(lozkaDane) ? lozkaDane : []);
                setSale(Array.isArray(saleDane) ? saleDane : []);
            } catch (err) {
                if (anulowano) return;
                if (err.status === 401) onSessionExpired();
                else setBlad(err.message);
            }
        }

        zaladujLozkaISale();
        return () => {
            anulowano = true;
        };
    }, [
        token,
        pacjent?.id,
        czyLekarz,
        maAktywnyPobyt,
        pobyt?.lozko_id,
        currentUser?.oddzial_id,
    ]);

    if (!pacjent || czySanitariusz) return null;
    function etykietaLozka(lozko) {
        const sala = sale.find((s) => String(s.id) === String(lozko.sala_id));
        const oddzial = oddzialyLista.find(
            (o) => String(o.id) === String(lozko.oddzial_id),
        );
        const czesci = [];
        if (maAktywnyPobyt && oddzial) czesci.push(oddzial.nazwa);
        czesci.push(sala ? `Sala ${sala.numer}` : `Sala #${lozko.sala_id}`);
        czesci.push(`łóżko ${lozko.numer}`);
        return czesci.join(", ");
    }

    async function wykonajAkcje(fn, komunikat) {
        setBlad("");
        setInfo("");
        setZapisywanie(true);

        try {
            await fn();
            setInfo(komunikat);
            await onZmiana();
        } catch (err) {
            if (err.status === 401) onSessionExpired();
            else setBlad(err.message);
        } finally {
            setZapisywanie(false);
        }
    }

    function obsluzPrzyjecie(e) {
        e.preventDefault();
        wykonajAkcje(
            () =>
                przyjmijPacjenta(token, {
                    pacjent_id: pacjent.id,
                    lozko_id: wybraneLozko,
                    tryb_przyjecia: trybPrzyjecia,
                    stan_zdrowia: stanZdrowia.trim(),
                }),
            "Pacjent został przyjęty na oddział",
        );
    }

    function obsluzZmianeStanu(e) {
        e.preventDefault();
        wykonajAkcje(
            () => zmienStanZdrowia(token, pobyt.id, stanZdrowia.trim()),
            "Stan zdrowia został zaktualizowany",
        );
    }

    function obsluzTransfer(e) {
        e.preventDefault();
        wykonajAkcje(
            () => przeniesPacjenta(token, pobyt.id, wybraneLozko),
            "Pacjent został przeniesiony",
        );
    }

    const nazwaTrybu =
        TRYBY_PRZYJECIA.find((t) => t.wartosc === pobyt?.tryb_przyjecia)
            ?.etykieta || pobyt?.tryb_przyjecia;

    return (
        <div
            style={{
                marginTop: "20px",
                paddingTop: "16px",
                borderTop: "1px solid var(--border-color, #ddd)",
            }}
        >
            <h3>Hospitalizacja</h3>

            {blad && <p className="department-error">{blad}</p>}
            {info && <p>{info}</p>}

            {!maAktywnyPobyt ? (
                czyLekarz ? (
                    <form
                        className="department-form"
                        onSubmit={obsluzPrzyjecie}
                    >
                        <label>
                            Wolne łóżko na oddziale
                            <select
                                value={wybraneLozko}
                                onChange={(e) =>
                                    setWybraneLozko(e.target.value)
                                }
                                required
                                disabled={zapisywanie}
                            >
                                <option value="">Wybierz łóżko</option>
                                {dostepneLozka.map((l) => (
                                    <option key={l.id} value={l.id}>
                                        {etykietaLozka(l)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Tryb przyjęcia
                            <select
                                value={trybPrzyjecia}
                                onChange={(e) =>
                                    setTrybPrzyjecia(e.target.value)
                                }
                                disabled={zapisywanie}
                            >
                                {TRYBY_PRZYJECIA.map((t) => (
                                    <option key={t.wartosc} value={t.wartosc}>
                                        {t.etykieta}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Stan zdrowia w momencie przyjęcia
                            <input
                                list="lista-stanow-zdrowia"
                                value={stanZdrowia}
                                onChange={(e) => setStanZdrowia(e.target.value)}
                                maxLength={1000}
                                placeholder="Wybierz pozycję z listy, lub wpisz własną"
                                required
                                disabled={zapisywanie}
                            />
                        </label>

                        <button
                            type="submit"
                            disabled={zapisywanie || dostepneLozka.length === 0}
                        >
                            Zapisz
                        </button>
                        {dostepneLozka.length === 0 && (
                            <p>Brak dostępnych wolnych łóżek</p>
                        )}
                    </form>
                ) : (
                    <p>
                        Pacjent nie posiada zapisów obecnego leczenia na tym
                        oddziale
                    </p>
                )
            ) : (
                <>
                    <p style={{ marginBottom: "8px" }}>
                        Przyjęty:{" "}
                        {new Date(pobyt.data_przyjecia).toLocaleString("pl-PL")}{" "}
                        | Tryb: <strong>{nazwaTrybu}</strong>
                    </p>

                    <form
                        className="department-form"
                        onSubmit={obsluzZmianeStanu}
                    >
                        <label>
                            Stan zdrowia
                            <input
                                list="lista-stanow-zdrowia"
                                value={stanZdrowia}
                                onChange={(e) => setStanZdrowia(e.target.value)}
                                maxLength={1000}
                                placeholder="Wybierz pozycję z listy, lub wpisz własną"
                                required
                                disabled={!czyLekarz || zapisywanie}
                            />
                        </label>
                        {czyLekarz && (
                            <button type="submit" disabled={zapisywanie}>
                                Zapisz
                            </button>
                        )}
                    </form>
                    {czyLekarz && (
                        <form
                            className="department-form"
                            onSubmit={obsluzTransfer}
                            style={{ marginTop: "8px" }}
                        >
                            <label>
                                Przenieś na inne łóżko
                                <select
                                    value={wybraneLozko}
                                    onChange={(e) =>
                                        setWybraneLozko(e.target.value)
                                    }
                                    required
                                    disabled={
                                        zapisywanie || pobyt.wypis_oczekuje
                                    }
                                >
                                    <option value="">Wybierz łóżko</option>
                                    {dostepneLozka.map((l) => (
                                        <option key={l.id} value={l.id}>
                                            {" "}
                                            {etykietaLozka(l)}{" "}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <button
                                type="submit"
                                disabled={
                                    zapisywanie ||
                                    pobyt.wypis_oczekuje ||
                                    dostepneLozka.length === 0
                                }
                            >
                                Przenieś
                            </button>
                        </form>
                    )}

                    <div style={{ marginTop: "14px" }}>
                        {pobyt.wypis_oczekuje ? (
                            <>
                                <p>
                                    Wypis oczekuje na zatwierdzenie przez
                                    ordynatora oddziału.
                                </p>
                                {czyOrdynator && (
                                    <div
                                        style={{ display: "flex", gap: "8px" }}
                                    >
                                        <button
                                            type="button"
                                            disabled={zapisywanie}
                                            onClick={() =>
                                                wykonajAkcje(
                                                    () =>
                                                        rozpatrzWypis(
                                                            token,
                                                            pobyt.id,
                                                            true,
                                                        ),
                                                    "Wypis został zatwierdzony. Łóżko przekazano do dezynfekcji.",
                                                )
                                            }
                                            style={{
                                                flex: 1,
                                                color: "#3AD622",
                                            }}
                                        >
                                            Zatwierdź wypis
                                        </button>
                                        <button
                                            type="button"
                                            disabled={zapisywanie}
                                            onClick={() =>
                                                wykonajAkcje(
                                                    () =>
                                                        rozpatrzWypis(
                                                            token,
                                                            pobyt.id,
                                                            false,
                                                        ),
                                                    "Wniosek o wypis został odrzucony",
                                                )
                                            }
                                            style={{
                                                flex: 1,
                                                color: "#D63422",
                                            }}
                                        >
                                            Odrzuć wypis
                                        </button>
                                    </div>
                                )}
                            </>
                        ) : (
                            czyLekarz && (
                                <button
                                    type="button"
                                    disabled={zapisywanie}
                                    onClick={() =>
                                        wykonajAkcje(
                                            () => wystawWypis(token, pobyt.id),
                                            "Wypis został wystawiony i oczekuje na akceptację",
                                        )
                                    }
                                    style={{ width: "100%" }}
                                >
                                    Wystaw wypis
                                </button>
                            )
                        )}
                    </div>
                </>
            )}
            <datalist id="lista-stanow-zdrowia">
                {PROPONOWANE_STANY_ZDROWIA.map((s) => (
                    <option key={s} value={s} />
                ))}
            </datalist>
        </div>
    );
}
