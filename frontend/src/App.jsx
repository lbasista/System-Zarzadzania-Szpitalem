import { useState } from "react";
import LoginScreen from "./components/LoginScreen";

export default function App() {
    const [currentUser, setCurrentUser] = useState(null);
    if (!currentUser) {
        return <LoginScreen onLogin={setCurrentUser} />;
    }

    return (
        <div className="app-layout">
            <header className="top-bar">
                <div>
                    <select aria-label="Wybór oddziału">
                        <option>Oddział Gastroenerologiczny</option>
                        <option>Klinika Kardiologii</option>
                        <option>SOR</option>
                    </select>
                </div>

                <div className="search-box">
                    <input type="text" placeholder="Szukaj pacjenta" />
                </div>

                <div style={{ textAlign: "right" }}>
                    <strong>
                        {currentUser.imie} {currentUser.nazwisko}
                    </strong>
                    <br />
                    <small style={{ color: "var(--text-muted)" }}>
                        {currentUser.rola} |{" "}
                        <a
                            className="logoutBtn"
                            onClick={(e) => setCurrentUser(null)}
                        >
                            Wyloguj
                        </a>
                    </small>
                </div>
            </header>

            <main className="main-grid">
                <aside className="column">
                    <h3 style={{ marginBottom: "12px" }}>Pacjenci</h3>
                    <div className="card">Pacjent 1</div>
                    <div className="card">Pacjent 2</div>
                    <div className="card">Pacjent 3</div>
                </aside>

                <section className="column column-center">
                    <h2 style={{ marginBottom: "12px" }}>Szczegóły pacjenta</h2>
                    <p>Wybierz pacjenta z listy po lewej stronie</p>
                </section>

                <aside className="column">
                    <div className="card">
                        <h4>Kalendarz</h4>
                        <p style={{ color: "var(--text-muted)" }}>
                            29 listopada 2026
                        </p>
                    </div>
                    <div className="card">
                        <h4>Zbliżające się wydarzenia</h4>
                        <p style={{ color: "var(--text-muted)" }}>
                            Brak zaplanowanych zdarzeń
                        </p>
                    </div>
                    <div className="card">
                        <h4>Powiadomienia</h4>
                        <p style={{ color: "var(--text-muted)" }}>
                            Brak nowych powiadomień
                        </p>
                    </div>
                </aside>
            </main>
        </div>
    );
}
