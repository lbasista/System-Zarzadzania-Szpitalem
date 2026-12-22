import { useEffect, useState } from "react";
import { pobierzPracownikow, NAZWY_ROL } from "../api/employees";
import EmployeeForm from "./EmployeeForm";

export default function EmployeesView({
    token,
    oddzialyLista,
    onSessionExpired,
}) {
    const [lista, setLista] = useState([]);
    const [wybrany, setWybrany] = useState(null);
    const [ladowanie, setLadowanie] = useState(null);
    const [blad, setBlad] = useState(null);

    async function pobierz() {
        setLadowanie(true);
        setBlad("");
        try {
            const dane = await pobierzPracownikow(token);
            setLista(dane);
        } catch (err) {
            if (err.status == 401) onSessionExpired();
            else setBlad(err.message);
        } finally {
            setLadowanie(false);
        }
    }

    useEffect(() => {
        pobierz();
    }, [token]);

    return (
        <div className="dashboard-grid departments-grid">
            <section className="box department-panel">
                <div className="department-heading">
                    <h3>Lista pracowników</h3>
                    <div style={{ display: "flex", gap: "8px" }}>
                        <button type="button" onClick={() => setWybrany(null)}>
                            Nowy pracownik
                        </button>
                        <button type="button" onClick={pobierz}>
                            Odśwież
                        </button>
                    </div>
                </div>

                {ladowanie && (
                    <p>Wczytywanie listy pracowników, proszę czekać...</p>
                )}
                {blad && <p className="department-error">{blad}</p>}

                {!ladowanie && !blad && (
                    <table className="department-table">
                        <thead>
                            <tr>
                                <th>Pracownik</th>
                                <th>Rola</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lista.map((p) => (
                                <tr
                                    key={p.id}
                                    onClick={() => setWybrany(p)}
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
                                    <td>{NAZWY_ROL[p.rola] || p.rola}</td>
                                    <td>
                                        <span
                                            className={`department-status ${p.aktywny ? "department-status-open" : "department-status-blocked"}`}
                                        >
                                            {p.aktywny
                                                ? "Aktywny"
                                                : "Zablokowany"}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>

            <aside className="box department-panel">
                <EmployeeForm
                    token={token}
                    wybrany={wybrany}
                    oddzialyLista={oddzialyLista}
                    onZapisano={pobierz}
                    onSessionExpired={onSessionExpired}
                />
            </aside>
        </div>
    );
}
