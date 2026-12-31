import { useEffect, useState } from "react";
import { dodajPacjenta, edytujPacjenta } from "../api/patients";
import { BedDouble, DoorOpen } from "lucide-react";

const PUSTY_FORM = {
    pesel: "",
    imie: "",
    nazwisko: "",
    dieta: "",
};

const PROPONOWANE_DIETY = [
    "Podstawowa",
    "Lekkostrawna",
    "Cukrzycowa",
    "Bezglutenowa",
    "Bezlaktozowa",
    "Bogatoenergetyczna",
    "Płynna",
    "Ścisła",
    "Zerowa",
];

export default function PatientForm({
    token,
    wybrany,
    onZapisano,
    onSessionExpired,
    tylkoOdczyt = false,
    ukryjDaneMedyczne = false,
}) {
    const [form, setForm] = useState(PUSTY_FORM);
    const [blad, setBlad] = useState("");
    const [info, setInfo] = useState("");
    const [trybEdycji, setTrybEdycji] = useState(false);

    useEffect(() => {
        setBlad("");
        setInfo("");
        setTrybEdycji(false);
    }, [wybrany?.id]);

    useEffect(() => {
        if (wybrany) {
            setForm({
                pesel: wybrany.pesel || "",
                imie: wybrany.imie || "",
                nazwisko: wybrany.nazwisko || "",
                dieta: wybrany.dieta || "",
            });
        } else setForm(PUSTY_FORM);
    }, [wybrany]);

    const zmienPole = (pole) => (e) => {
        setForm({ ...form, [pole]: e.target.value });
    };

    function anulujEdycje() {
        setBlad("");
        setTrybEdycji(false);

        if (wybrany) {
            setForm({
                pesel: wybrany.pesel || "",
                imie: wybrany.imie || "",
                nazwisko: wybrany.nazwisko || "",
                dieta: wybrany.dieta || "",
            });
        }
    }

    async function zapisz(e) {
        e.preventDefault();
        if (tylkoOdczyt) return;
        setBlad("");
        setInfo("");

        const dane = {
            pesel: form.pesel.trim(),
            imie: form.imie.trim(),
            nazwisko: form.nazwisko.trim(),
        };

        if (!wybrany || Object.hasOwn(wybrany, "dieta") || form.dieta.trim()) {
            dane.dieta = form.dieta.trim() || null;
        }

        try {
            if (wybrany) {
                await edytujPacjenta(token, wybrany.id, dane);
                setInfo("Zmiany zostały zapisane");
                setTrybEdycji(false);
            } else {
                await dodajPacjenta(token, dane);
                setInfo("Dodano nowego pacjenta");
                setForm(PUSTY_FORM);
            }
            onZapisano();
        } catch (err) {
            if (err.status === 401) onSessionExpired();
            else setBlad(err.message);
        }
    }

    const polaFormularza = (
        <>
            {!ukryjDaneMedyczne && (
                <label>
                    PESEL
                    <input
                        value={form.pesel}
                        onChange={zmienPole("pesel")}
                        maxLength={11}
                        required
                    />
                </label>
            )}
            <label>
                Imię
                <input
                    value={form.imie}
                    onChange={zmienPole("imie")}
                    maxLength={100}
                    required
                />
            </label>
            <label>
                Nazwisko
                <input
                    value={form.nazwisko}
                    onChange={zmienPole("nazwisko")}
                    maxLength={100}
                    required
                />
            </label>
            {!ukryjDaneMedyczne && (
                <label>
                    Dieta (opcjonalne)
                    <input
                        list="lista-diet"
                        value={form.dieta}
                        onChange={zmienPole("dieta")}
                        maxLength={100}
                        placeholder="Wybierz pozycję z listy lub wpisz własną"
                    />
                    <datalist id="lista-diet">
                        {PROPONOWANE_DIETY.map((d) => (
                            <option key={d} value={d} />
                        ))}
                    </datalist>
                </label>
            )}
        </>
    );

    if (!wybrany) {
        if (tylkoOdczyt) {
            return (
                <div className="widget widget-wide">
                    <h3>Szczegóły pacjenta</h3>
                    <p style={{ color: "var(--text-muted)" }}>
                        Wybierz pacjenta z listy po prawej stronie, by poznać
                        jego szczegóły.
                    </p>
                </div>
            );
        }

        return (
            <div className="widget widget-wide">
                <h3>Nowy pacjent</h3>
                {blad && <p className="department-error">{blad}</p>}
                {info && <p>{info}</p>}

                <form className="department-form" onSubmit={zapisz}>
                    {polaFormularza}
                    <button type="submit">Dodaj pacjenta</button>
                </form>
            </div>
        );
    }

    return (
        <>
            <div className="widget widget-wide">
                <div className="widget-head">
                    <h3>
                        {wybrany.imie} {wybrany.nazwisko}
                    </h3>
                    {tylkoOdczyt && (
                        <span
                            style={{
                                color: "var(--text-muted)",
                                fontSize: "12px",
                            }}
                        >
                            Dane tylko do odczytu
                        </span>
                    )}
                </div>

                <div className="widget-row" style={{ fontSize: "13px" }}>
                    {wybrany.sala_numer || wybrany.lozko_numer ? (
                        <>
                            {wybrany.sala_numer && (
                                <span className="widget-row">
                                    <DoorOpen size={15} />
                                    Sala {wybrany.sala_numer}
                                </span>
                            )}
                            {wybrany.lozko_numer && (
                                <span className="widget-row">
                                    <BedDouble size={15} />
                                    Łóżko {wybrany.lozko_numer}
                                </span>
                            )}
                        </>
                    ) : (
                        <span style={{ color: "var(--text-muted)" }}>
                            Brak przypisanego łóżka
                        </span>
                    )}
                </div>
            </div>

            {!ukryjDaneMedyczne && (
                <div className={trybEdycji ? "widget widget-wide" : "widget"}>
                    <div className="widget-head">
                        <strong>Dane i dieta</strong>
                        {!tylkoOdczyt && !trybEdycji && (
                            <button
                                type="button"
                                onClick={() => {
                                    setInfo("");
                                    setTrybEdycji(true);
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
                    {blad && <p className="department-error">{blad}</p>}
                    {info && <p>{info}</p>}

                    {!trybEdycji ? (
                        <>
                            <div>
                                <div
                                    style={{
                                        color: "var(--text-muted)",
                                        fontSize: "12px",
                                    }}
                                >
                                    PESEL
                                </div>
                                <div>{wybrany.pesel}</div>
                            </div>
                            <div>
                                <div
                                    style={{
                                        color: "var(--text-muted)",
                                        fontSize: "12px",
                                    }}
                                >
                                    Dieta
                                </div>
                                <div>{wybrany.dieta || "Brak"}</div>
                            </div>
                        </>
                    ) : (
                        <form className="department-form" onSubmit={zapisz}>
                            {polaFormularza}
                            <div className="widget-actions">
                                <button type="submit">Zapisz</button>
                                <button
                                    type="button"
                                    onClick={anulujEdycje}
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
                    )}
                </div>
            )}
        </>
    );
}
