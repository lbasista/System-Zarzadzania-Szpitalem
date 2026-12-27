import { useEffect, useState } from "react";
import { dodajPacjenta, edytujPacjenta } from "../api/patients";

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
}) {
    const [form, setForm] = useState(PUSTY_FORM);
    const [blad, setBlad] = useState("");
    const [info, setInfo] = useState("");

    useEffect(() => {
        setBlad("");
        setInfo("");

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

    async function zapisz(e) {
        e.preventDefault();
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

    return (
        <>
            <h3>
                {wybrany
                    ? `${wybrany.imie} ${wybrany.nazwisko}`
                    : "Nowy pacjent"}
            </h3>

            {blad && <p className="department-error">{blad}</p>}
            {info && <p>{info}</p>}

            <form className="department-form" onSubmit={zapisz}>
                <label>
                    PESEL
                    <input
                        value={form.pesel}
                        onChange={zmienPole("pesel")}
                        maxLength={11}
                        required
                    />
                </label>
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
                <label>
                    Dieta (opcjonalne)
                    <input
                        list="lista-diet"
                        value={form.dieta}
                        onChange={zmienPole("dieta")}
                        maxLength={100}
                        placeholder="Wybierz z listy lub wpisz własną"
                    />
                    <datalist id="lista-diet">
                        {PROPONOWANE_DIETY.map((d) => (
                            <option key={d} value={d} />
                        ))}
                    </datalist>
                </label>

                <button type="submit">
                    {wybrany ? "Zapisz zmiany" : "Dodaj pacjenta"}
                </button>
            </form>
        </>
    );
}
