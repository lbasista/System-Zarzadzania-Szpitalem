import { useEffect, useState } from "react";
import { pobierzPracownikow } from "../api/employees";

export default function EmployeesView({ token, onSessionExpired }) {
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
                    <button type="button" onClick={pobierz}>
                        Odśwież
                    </button>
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
                                    <td>{p.rola}</td>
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
                <h3>Szczegóły</h3>
                {wybrany ? (
                    <p>
                        <strong>
                            {wybrany.imie} {wybrany.nazwisko}
                        </strong>
                    </p>
                ) : (
                    <p>Wybierz pracownika z listy</p>
                )}
            </aside>
        </div>
    );
}
