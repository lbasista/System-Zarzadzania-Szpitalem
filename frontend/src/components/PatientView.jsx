import { useEffect, useState } from "react";
import {
    pobierzPacjentow,
    pobierzPacjenta,
    szukajPacjentow,
} from "../api/patients";
import PatientForm from "./PatientForm";
import { pobierzPobyty } from "../api/admissions";
import AdmissionPanel from "./AdmissionPanel";

export default function PatientsView({
    token,
    currentUser,
    oddzialyLista = [],
    onSessionExpired,
}) {
    const [lista, setLista] = useState([]);
    const [wybrany, setWybrany] = useState(null);
    const [szukaj, setSzukaj] = useState("");
    const [czySzukanie, setCzySzukanie] = useState(false);
    const [ladowanie, setLadowanie] = useState(true);
    const [blad, setBlad] = useState("");
    const [pobyty, setPobyty] = useState([]);

    const mojOddzialObj = oddzialyLista.find(
        (o) => String(o.id) === String(currentUser?.oddzial_id),
    );

    const czyLekarz = ["Lekarz", "Ordynator"].includes(currentUser.rola);
    const czySanitariusz = currentUser?.rola === "Sanitariusz";
    const tylkoOdczyt = !czyLekarz;
    const aktywnyPobyt = wybrany
        ? pobyty.find((p) => String(p.pacjent_id) === String(wybrany.id)) ||
          null
        : null;

    const wynikiZRejestru =
        czySzukanie &&
        (czyLekarz || lista.some((p) => !Object.hasOwn(p, "oddzial_id")));

    const dopisekZakresu = wynikiZRejestru
        ? "w całym szpitalu"
        : mojOddzialObj
          ? `na oddziale ${mojOddzialObj.nazwa}`
          : currentUser?.oddzial_id
            ? `na oddziale #${currentUser.oddzial_id}`
            : "na Twoim oddziale";

    async function pobierz(fraza = "", odswiezId = null) {
        const wyczysczona = fraza.trim();
        setLadowanie(true);
        setBlad("");

        try {
            const [dane, pobytyDane] = await Promise.all([
                wyczysczona
                    ? szukajPacjentow(token, wyczysczona)
                    : pobierzPacjentow(token),
                czySanitariusz
                    ? Promise.resolve([])
                    : pobierzPobyty(token, true),
            ]);
            const wiersze = Array.isArray(dane) ? dane : dane.items || [];
            setLista(wiersze);
            setPobyty(Array.isArray(pobytyDane) ? pobytyDane : []);
            setCzySzukanie(Boolean(wyczysczona));

            if (
                odswiezId &&
                wiersze.some((p) => String(p.id) === String(odswiezId))
            ) {
                const pelny = await pobierzPacjenta(token, odswiezId);
                setWybrany(pelny);
            } else setWybrany(null);
        } catch (err) {
            if (err.status === 401) onSessionExpired();
            else setBlad(err.message);
        } finally {
            setLadowanie(false);
        }
    }

    async function wybierzPacjenta(pacjent) {
        setBlad("");
        try {
            const pelny = await pobierzPacjenta(token, pacjent.id);
            setWybrany(pelny);
        } catch (err) {
            if (err.status === 401) onSessionExpired();
            else if (err.status === 404)
                setBlad(
                    "Nie można znaleźć karty. Prawdopodobnie pacjent może znajdować się na innym oddziale.",
                );
            else setBlad(err.message);
        }
    }

    useEffect(() => {
        pobierz();
    }, [token]);

    function obsluzSzukanie(e) {
        e.preventDefault();
        if (czySanitariusz && /^\d{11}$/.test(szukaj.trim())) {
            setBlad(
                "Wyszukiwanie po numerze PESEL jest niedostępne dla Twojej roli.",
            );
            return;
        }
        pobierz(szukaj);
    }

    function wyczyscSzukanie() {
        setSzukaj("");
        pobierz("");
    }

    return (
        <div className="dashboard-grid departments-grid">
            <section className="box department-panel">
                <div className="department-heading">
                    <h3>Lista pacjentów {dopisekZakresu}</h3>
                    <div style={{ display: "flex", gap: "8px" }}>
                        {czyLekarz && (
                            <button
                                type="button"
                                onClick={() => setWybrany(null)}
                            >
                                Nowy pacjent
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => pobierz(szukaj, wybrany?.id)}
                        >
                            Odśwież
                        </button>
                    </div>
                </div>

                <form
                    onSubmit={obsluzSzukanie}
                    style={{
                        display: "flex",
                        gap: "8px",
                        marginBottom: "10px",
                    }}
                >
                    <input
                        type="text"
                        placeholder={
                            czySanitariusz
                                ? "Szukaj pacjenta po imieniu lub nazwisku"
                                : "Szukaj pacjenta po imieniu, nazwisku lub PESEL"
                        }
                        value={szukaj}
                        onChange={(e) => setSzukaj(e.target.value)}
                        style={{ flex: 1 }}
                    />
                    <button type="submit">Szukaj</button>
                    {szukaj && (
                        <button type="button" onClick={wyczyscSzukanie}>
                            Wyczyść
                        </button>
                    )}
                </form>

                <p
                    style={{
                        color: "var(--text-muted)",
                        fontSize: "0.85rem",
                        marginBottom: "10px",
                    }}
                >
                    {czySanitariusz
                        ? "Wyszukiwanie działa po pełnym nazwisku. Kliknij pacjenta, aby zobaczyć szczegóły."
                        : "Wyszukiwanie działa po pełnym nazwisku lub numerze PESEL. Kliknij pacjenta, aby zobaczyć szczegóły."}
                </p>

                {ladowanie && (
                    <p>Wczytywanie listy pacjentów, proszę czekać...</p>
                )}
                {blad && <p className="department-error">{blad}</p>}

                {!ladowanie && !blad && (
                    <table className="department-table">
                        <thead>
                            <tr>
                                <th>Pacjent</th>
                                {!czySanitariusz && <th>PESEL</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {lista.length === 0 && (
                                <tr>
                                    <td colSpan={czySanitariusz ? 1 : 2}>
                                        Brak wyników wyszukiwania
                                    </td>
                                </tr>
                            )}
                            {lista.map((p) => (
                                <tr
                                    key={p.id}
                                    onClick={() => wybierzPacjenta(p)}
                                    style={{ cursor: "pointer" }}
                                    className={
                                        wybrany?.id === p.id
                                            ? "department-selected"
                                            : ""
                                    }
                                >
                                    <td>
                                        <strong>
                                            {p.imie} {p.nazwisko}
                                        </strong>
                                    </td>
                                    {!czySanitariusz && <td>{p.pesel}</td>}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>

            <aside className="box department-panel">
                <div className="widget-grid">
                    <PatientForm
                        token={token}
                        wybrany={wybrany}
                        onZapisano={() => pobierz(szukaj, wybrany?.id)}
                        onSessionExpired={onSessionExpired}
                        tylkoOdczyt={tylkoOdczyt}
                        ukryjDaneMedyczne={czySanitariusz}
                    />

                    <AdmissionPanel
                        token={token}
                        pacjent={wybrany}
                        pobyt={aktywnyPobyt}
                        currentUser={currentUser}
                        oddzialyLista={oddzialyLista}
                        onZmiana={() => pobierz(szukaj, wybrany?.id)}
                        onSessionExpired={onSessionExpired}
                    />
                </div>
            </aside>
        </div>
    );
}
