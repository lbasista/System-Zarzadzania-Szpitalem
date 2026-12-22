import { useEffect, useState } from "react";
import {
    dodajPracownika,
    edytujPracownika,
    resetujHasloPracownika,
    zmienStatusPracownika,
    NAZWY_ROL,
} from "../api/employees.js";

const PUSTY_FORM = {
    imie: "",
    nazwisko: "",
    email: "",
    login: "",
    rola: "Lekarz",
    nr_pwz: "",
    oddzial_id: "",
    haslo: "",
};

export default function EmployeeForm({
    token,
    wybrany,
    oddzialyLista,
    onZapisano,
    onSessionExpired,
}) {
    const [form, setForm] = useState(PUSTY_FORM);
    const [noweHaslo, setNoweHaslo] = useState("");
    const [blad, setBlad] = useState("");
    const [info, setInfo] = useState("");

    const wymagaPWZ = form.rola === "Lekarz" || form.rola === "Ordynator";

    useEffect(() => {
        setBlad("");
        setInfo("");
        setNoweHaslo("");

        if (wybrany) {
            setForm({
                imie: wybrany.imie,
                nazwisko: wybrany.nazwisko,
                email: wybrany.email,
                login: wybrany.login,
                rola: wybrany.rola,
                nr_pwz: wybrany.nr_pwz || "",
                oddzial_id: String(wybrany.oddzial_id),
                haslo: "",
            });
        } else {
            setForm({
                ...PUSTY_FORM,
                oddzial_id: String(oddzialyLista[0]?.id || ""),
            });
        }
    }, [wybrany, oddzialyLista]);

    const zmienPole = (pole) => (e) => {
        setForm({ ...form, [pole]: e.target.value });
    };

    async function zapisz(e) {
        e.preventDefault();
        setBlad("");
        setInfo("");

        const dane = {
            imie: form.imie.trim(),
            nazwisko: form.nazwisko.trim(),
            email: form.email.trim(),
            login: form.login.trim(),
            rola: form.rola,
            nr_pwz: form.nr_pwz.trim() || null,
            oddzial_id: Number(form.oddzial_id),
        };

        try {
            if (wybrany) {
                await edytujPracownika(token, wybrany.id, dane);
                setInfo("Zmiany zostały zapisane");
            } else {
                await dodajPracownika(token, { ...dane, haslo: form.haslo });
                setInfo("Nowy pracownik został dodany");
                setForm({
                    ...PUSTY_FORM,
                    oddzial_id: String(oddzialyLista[0]?.id || ""),
                });
            }
            onZapisano();
        } catch (err) {
            if (err.status === 401) onSessionExpired();
            else setBlad(err.message);
        }
    }

    async function przelaczStatus() {
        const nowyStatus = !wybrany.aktywny;
        const akcja = nowyStatus ? "Odblokować" : "Zablokować";
        if (
            !window.confirm(
                `${akcja} konto ${wybrany.imie} ${wybrany.nazwisko}?`,
            )
        ) {
            return;
        }

        setBlad("");
        setInfo("");
        try {
            await zmienStatusPracownika(token, wybrany.id, nowyStatus);
            setInfo(nowyStatus ? "Odblokowano konto" : "Zablokowano konto");
            onZapisano();
        } catch (err) {
            if (err.status === 401) onSessionExpired();
            else setBlad(err.message);
        }
    }

    async function resetHasla(e) {
        e.preventDefault();
        setBlad("");
        setInfo("");
        try {
            await resetujHasloPracownika(token, wybrany.id, noweHaslo);
            setNoweHaslo("");
            setInfo("Zresetowano hasło");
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
                    : "Nowy pracownik"}
            </h3>

            {blad && <p className="department-error">{blad}</p>}
            {info && <p>{info}</p>}

            <form className="department-form" onSubmit={zapisz}>
                <label>
                    Imię
                    <input
                        value={form.imie}
                        onChange={zmienPole("imie")}
                        required
                    />
                </label>
                <label>
                    Nazwisko
                    <input
                        value={form.nazwisko}
                        onChange={zmienPole("nazwisko")}
                        required
                    />
                </label>
                <label>
                    E-mail
                    <input
                        type="email"
                        value={form.email}
                        onChange={zmienPole("email")}
                        required
                    />
                </label>
                <label>
                    Login
                    <input
                        value={form.login}
                        onChange={zmienPole("login")}
                        required
                    />
                </label>
                <label>
                    Rola
                    <select value={form.rola} onChange={zmienPole("rola")}>
                        {Object.entries(NAZWY_ROL).map(([klucz, etykieta]) => (
                            <option key={klucz} value={klucz}>
                                {" "}
                                {etykieta}{" "}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Oddział
                    <select
                        value={form.oddzial_id}
                        onChange={zmienPole("oddzial_id")}
                        required
                    >
                        <option value="">-- wybierz oddział --</option>
                        {oddzialyLista.map((o) => (
                            <option key={o.id} value={String(o.id)}>
                                {o.nazwa}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Nr PWZ {wymagaPWZ ? "(wymagany)" : ""}
                    <input
                        value={form.nr_pwz}
                        onChange={zmienPole("nr_pwz")}
                        required={wymagaPWZ}
                    />
                </label>

                {!wybrany && (
                    <label>
                        Hasło początkowe (min. 8 znaków)
                        <input
                            type="password"
                            minLength={8}
                            value={form.haslo}
                            onChange={zmienPole("haslo")}
                            required
                        />
                    </label>
                )}

                <button type="submit">
                    {wybrany ? "Zapisz zmiany" : "Dodaj pracownika"}
                </button>
            </form>

            {wybrany && (
                <>
                    <button type="button" onClick={przelaczStatus}>
                        {wybrany.aktywny ? "Zablokuj konto" : "Odblokuj konto"}
                    </button>

                    <form className="department-form" onSubmit={resetHasla}>
                        <label>
                            Nowe hasło (min. 8 znaków)
                            <input
                                type="password"
                                minLength={8}
                                value={noweHaslo}
                                onChange={(e) => setNoweHaslo(e.target.value)}
                                required
                            />
                        </label>
                        <button type="submit">Zmień hasło</button>
                    </form>
                </>
            )}
        </>
    );
}
