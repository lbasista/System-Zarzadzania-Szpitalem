import { useEffect, useState } from "react";
import {
    dodajOddzial, edytujOddzial, pobierzOddzial, zmienStatusPrzyjec,
} from "../api/departments.js";
import { mozeZarzadzacOddzialami, mozeZmienicStatusPrzyjec } from "../utils/departments.js";

function StatusPrzyjec({ wstrzymane }) {
    return (
        <span className={`department-status ${wstrzymane ? "department-status-blocked" : "department-status-open"}`}>
            {wstrzymane ? "Wstrzymane" : "Otwarte"}
        </span>
    );
}

function FormularzNazwy({ etykieta, poczatkowa = "", zajety, onSave, reset = false }) {
    const [nazwa, setNazwa] = useState(poczatkowa);
    const wyslij = async (e) => {
        e.preventDefault();
        if (zajety || !nazwa.trim() || nazwa.trim() === poczatkowa) return;
        if (await onSave(nazwa.trim()) && reset) setNazwa("");
    };

    return (
        <form className="department-form" onSubmit={wyslij}>
            <label>
                {etykieta}
                <input
                    value={nazwa}
                    onChange={e => setNazwa(e.target.value)}
                    required
                    disabled={zajety}
                />
            </label>
            <button type="submit" disabled={zajety || !nazwa.trim() || nazwa.trim() === poczatkowa}>
                {reset ? "Dodaj oddział" : "Zapisz nazwę"}
            </button>
        </form>
    );
}

function SzczegolyOddzialu({ wybrany, token, user, dane, onSessionExpired }) {
    const [szczegoly, setSzczegoly] = useState(null);
    const [blad, setBlad] = useState("");
    const id = wybrany.id;
    const zajety = dane.zapis.trwa;
    const aktualizujOddzial = dane.aktualizujOddzial;

    useEffect(() => {
        const controller = new AbortController();
        pobierzOddzial(token, id, controller.signal).then(oddzial => {
            if (controller.signal.aborted) return;
            setSzczegoly(oddzial);
            aktualizujOddzial(oddzial);
        }).catch(err => {
            if (controller.signal.aborted) return;
            if (err.status === 401) onSessionExpired();
            else setBlad(err.message || "Nie udało się pobrać oddziału.");
        });
        return () => controller.abort();
    }, [token, id, onSessionExpired, aktualizujOddzial]);

    if (blad) return <p role="alert" className="department-error">{blad}</p>;
    if (!szczegoly) return <p role="status">Pobieranie szczegółów...</p>;

    const zmienStatus = async () => {
        const wstrzymaj = !szczegoly.przyjecia_wstrzymane;
        const pytanie = wstrzymaj ? "Wstrzymać przyjęcia na oddział" : "Wznowić przyjęcia na oddział";
        if (!window.confirm(`${pytanie} „${szczegoly.nazwa}”?`)) return;
        await dane.wykonajZapis(
            signal => zmienStatusPrzyjec(token, id, wstrzymaj, signal),
            wstrzymaj ? "Wstrzymano przyjęcia." : "Wznowiono przyjęcia.",
        );
    };

    return (
        <>
            <h4>{szczegoly.nazwa}</h4>
            <dl className="department-details">
                <dt>ID oddziału</dt><dd>{szczegoly.id}</dd>
                <dt>Status przyjęć</dt><dd><StatusPrzyjec wstrzymane={szczegoly.przyjecia_wstrzymane} /></dd>
            </dl>
            {mozeZarzadzacOddzialami(user) && (
                <FormularzNazwy
                    etykieta="Nazwa oddziału"
                    poczatkowa={szczegoly.nazwa}
                    zajety={zajety}
                    onSave={nazwa => dane.wykonajZapis(
                        signal => edytujOddzial(token, id, nazwa, signal), "Zapisano nazwę oddziału.",
                    )}
                />
            )}
            {mozeZmienicStatusPrzyjec(user, id) && (
                <button type="button" disabled={zajety} onClick={() => void zmienStatus()}>
                    {szczegoly.przyjecia_wstrzymane ? "Wznów przyjęcia" : "Wstrzymaj przyjęcia"}
                </button>
            )}
        </>
    );
}

export default function DepartmentsView({ token, user, dane, onSessionExpired }) {
    const { lista, trwa, blad, wybrany, zapis } = dane;
    const dyrektor = mozeZarzadzacOddzialami(user);
    const szczegolyKey = wybrany && JSON.stringify([wybrany.id, dane.wersjaSzczegolow]);

    return (
        <div className="dashboard-grid departments-grid">
            <section className="box department-panel" aria-busy={trwa}>
                <div className="department-heading">
                    <h3>Lista oddziałów</h3>
                    <button type="button" onClick={dane.odswiez} disabled={trwa || zapis.trwa}>
                        Odśwież
                    </button>
                </div>
                {trwa ? <p role="status">Pobieranie oddziałów...</p> :
                    blad ? <p role="alert" className="department-error">{blad}</p> :
                        lista.length === 0 ? <p>Brak oddziałów do wyświetlenia.</p> : (
                            <div className="department-table-wrap">
                                <table className="department-table">
                                    <thead><tr><th scope="col">Nazwa</th><th scope="col">Przyjęcia</th></tr></thead>
                                    <tbody>
                                        {lista.map(oddzial => (
                                            <tr key={oddzial.id} className={wybrany?.id === oddzial.id ? "department-selected" : ""}>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="department-name"
                                                        aria-pressed={wybrany?.id === oddzial.id}
                                                        disabled={zapis.trwa}
                                                        onClick={() => dane.wybierz(String(oddzial.id))}
                                                    >{oddzial.nazwa}</button>
                                                </td>
                                                <td><StatusPrzyjec wstrzymane={oddzial.przyjecia_wstrzymane} /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                {!trwa && !blad && dyrektor && (
                    <FormularzNazwy
                        etykieta="Nazwa nowego oddziału"
                        zajety={zapis.trwa}
                        reset
                        onSave={nazwa => dane.wykonajZapis(
                            signal => dodajOddzial(token, nazwa, signal), "Dodano oddział.", true,
                        )}
                    />
                )}
            </section>
            <aside className="box department-panel">
                <h3>Szczegóły oddziału</h3>
                {wybrany ? (
                    <SzczegolyOddzialu
                        key={szczegolyKey}
                        wybrany={wybrany}
                        token={token}
                        user={user}
                        dane={dane}
                        onSessionExpired={onSessionExpired}
                    />
                ) : <p>Wybierz oddział z listy.</p>}
                {zapis.trwa && <p role="status">Zapisywanie zmian...</p>}
                {zapis.blad && <p role="alert" className="department-error">{zapis.blad}</p>}
                {zapis.komunikat && <p role="status">{zapis.komunikat}</p>}
            </aside>
        </div>
    );
}
