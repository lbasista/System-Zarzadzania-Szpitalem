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
    const [otwartyForm, setOtwartyForm] = useState(null);

    const maAktywnyPobyt = Boolean(pobyt);

    useEffect(() => {
        setBlad("");
        setOtwartyForm(null);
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
        setOtwartyForm(null);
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

    function anulujFormularz() {
        setBlad("");
        setOtwartyForm(null);
        setStanZdrowia(pobyt?.stan_zdrowia || "");
        setTrybPrzyjecia("Skierowanie");
        setWybraneLozko("");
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
        <>
            {!maAktywnyPobyt ? (
                <div
                    className={
                        otwartyForm === "przyjecie"
                            ? "widget widget-wide"
                            : "widget"
                    }
                >
                    <strong>Hospitalizacja</strong>
                    {czyLekarz && otwartyForm !== "przyjecie" && (
                        <button
                            type="button"
                            onClick={() => {
                                setInfo("");
                                setBlad("");
                                setOtwartyForm("przyjecie");
                            }}
                            style={{
                                padding: "4px 10px",
                                fontSize: "12px",
                            }}
                        >
                            Przyjmij
                        </button>
                    )}
                    {otwartyForm === "przyjecie" && czyLekarz ? (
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
                                        <option
                                            key={t.wartosc}
                                            value={t.wartosc}
                                        >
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
                                    onChange={(e) =>
                                        setStanZdrowia(e.target.value)
                                    }
                                    maxLength={1000}
                                    placeholder="Wybierz pozycję z listy, lub wpisz własną"
                                    required
                                    disabled={zapisywanie}
                                />
                            </label>

                            {dostepneLozka.length === 0 && (
                                <p
                                    style={{
                                        color: "var(--text-muted)",
                                        fontSize: "13px",
                                    }}
                                >
                                    Brak dostępnych wolnych łóżek
                                </p>
                            )}

                            <div className="widget-actions">
                                <button
                                    type="submit"
                                    disabled={
                                        zapisywanie ||
                                        dostepneLozka.length === 0
                                    }
                                >
                                    Zapisz
                                </button>
                                <button
                                    type="button"
                                    onClick={anulujFormularz}
                                    disabled={zapisywanie}
                                    style={{
                                        backgroundColor: "var(--bg-card)",
                                        color: "var(--text-main)",
                                        borderColor: "var(--border-color)",
                                    }}
                                >
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    ) : (
                        <p
                            style={{
                                color: "var(--text-muted)",
                                fontSize: "13px",
                            }}
                        >
                            Pacjent nie posiada zapisów obecnego leczenia na tym
                            oddziale.
                        </p>
                    )}
                </div>
            ) : (
                <>
                    <div
                        className={
                            otwartyForm === "stan"
                                ? "widget widget-wide"
                                : "widget"
                        }
                    >
                        <div className="widget-head">
                            <strong>Stan zdrowia</strong>
                            {czyLekarz && otwartyForm !== "stan" && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setInfo("");
                                        setBlad("");
                                        setOtwartyForm("przyjecie");
                                    }}
                                    style={{
                                        padding: "4px 10px",
                                        fontSize: "12px",
                                    }}
                                >
                                    Edytuj
                                </button>
                            )}
                        </div>
                        {otwartyForm !== "stan" ? (
                            <>
                                <div>{pobyt.stan_zdrowia}</div>
                                <div
                                    style={{
                                        color: "var(--text-muted)",
                                        fontSize: "12px",
                                    }}
                                >
                                    Przyjęty:{" "}
                                    {new Date(
                                        pobyt.data_przyjecia,
                                    ).toLocaleString("pl-PL")}
                                </div>
                                <div
                                    style={{
                                        color: "var(--text-muted)",
                                        fontSize: "12px",
                                    }}
                                >
                                    Tryb: <strong>{nazwaTrybu}</strong>
                                </div>
                            </>
                        ) : (
                            <form
                                className="department-form"
                                onSubmit={obsluzZmianeStanu}
                            >
                                <input
                                    list="lista-stanow-zdrowia"
                                    value={stanZdrowia}
                                    onChange={(e) =>
                                        setStanZdrowia(e.target.value)
                                    }
                                    maxLength={1000}
                                    placeholder="Wybierz pozycję z listy, lub wpisz własną"
                                    required
                                    disabled={zapisywanie}
                                />
                                <div className="widget-actions">
                                    <button
                                        type="submit"
                                        disabled={zapisywanie}
                                    >
                                        Zapisz
                                    </button>
                                    <button
                                        type="button"
                                        onClick={anulujFormularz}
                                        disabled={zapisywanie}
                                        style={{
                                            background: "var(--bg-card)",
                                            color: "var(--text-main)",
                                            borderColor: "var(--border-color)",
                                        }}
                                    >
                                        Anuluj
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>

                    {(czyLekarz || pobyt.wypis_oczekuje) && (
                        <div
                            className={
                                pobyt.wypis_oczekuje
                                    ? "widget widget-wide widget-warn"
                                    : "widget widget-wide"
                            }
                        >
                            <strong>
                                {pobyt.wypis_oczekuje
                                    ? "Wypis oczekuje na zatwierdzenie"
                                    : "Akcje hospitalizacji"}
                            </strong>

                            {pobyt.wypis_oczekuje ? (
                                <>
                                    <p style={{ fontSize: "13px" }}>
                                        Wniosek wymaga decyzji ordynatora
                                        oddziału.
                                    </p>
                                    {czyOrdynator && (
                                        <div className="widget-actions">
                                            <button
                                                type="button"
                                                className="btn-ok"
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
                                            >
                                                Zatwierdź wypis
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-no"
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
                                            >
                                                Odrzuć wypis
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : otwartyForm === "transfer" ? (
                                <form
                                    className="department-form"
                                    onSubmit={obsluzTransfer}
                                >
                                    <label>
                                        Nowe łóżko
                                        <select
                                            value={wybraneLozko}
                                            onChange={(e) =>
                                                setWybraneLozko(e.target.value)
                                            }
                                            required
                                            disabled={zapisywanie}
                                        >
                                            <option value="">
                                                Wybierz łóżko
                                            </option>
                                            {dostepneLozka.map((l) => (
                                                <option key={l.id} value={l.id}>
                                                    {etykietaLozka(l)}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <div className="widget-actions">
                                        <button
                                            type="submit"
                                            disabled={
                                                zapisywanie ||
                                                dostepneLozka.length === 0
                                            }
                                        >
                                            Przenieś
                                        </button>
                                        <button
                                            type="button"
                                            onClick={anulujFormularz}
                                            disabled={zapisywanie}
                                            style={{
                                                backgroundColor:
                                                    "var(--bg-card)",
                                                color: "var(--text-main)",
                                                borderColor:
                                                    "var(--border-color)",
                                            }}
                                        >
                                            Anuluj
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="widget-actions">
                                    <button
                                        type="button"
                                        disabled={
                                            zapisywanie ||
                                            dostepneLozka.length === 0
                                        }
                                        onClick={() => {
                                            setInfo("");
                                            setBlad("");
                                            setOtwartyForm("transfer");
                                        }}
                                    >
                                        Przenieś łóżko
                                    </button>
                                    <button
                                        type="button"
                                        disabled={zapisywanie}
                                        onClick={() =>
                                            wykonajAkcje(
                                                () =>
                                                    wystawWypis(
                                                        token,
                                                        pobyt.id,
                                                    ),
                                                "Wypis został wystawiony i oczekuje na akceptację",
                                            )
                                        }
                                    >
                                        Wystaw wypis
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {blad && <p className="department-error widget-wide">{blad}</p>}
            {info && (
                <p className="widget-wide" style={{ fontSize: "13px" }}>
                    {info}
                </p>
            )}

            <datalist id="lista-stanow-zdrowia">
                {PROPONOWANE_STANY_ZDROWIA.map((s) => (
                    <option key={s} value={s} />
                ))}
            </datalist>
        </>
    );
}
