import { useEffect, useState } from "react";
import LoginScreen from "./components/LoginScreen";
import { pobierzProfil, wyloguj } from "./api/auth.js";

const CZAS_BEZCZYNNOSCI = 10 * 60 * 1000;
const ODSTEP_WERYFIKACJI = 30 * 1000;
const MAKSYMALNY_CZAS_SESJI = 12 * 60 * 60 * 1000;
const ZDARZENIA_AKTYWNOSCI = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];

export default function App() {
    const [session, setSession] = useState(null);
    const [message, setMessage] = useState("");
    const [logoutPending, setLogoutPending] = useState(false);
    const token = session?.token;
    const currentUser = session?.user;

    useEffect(() => {
        if (!token) return;

        let aktywny = true;
        const poczatek = Date.now();
        let ostatniaAktywnosc = poczatek;
        let ostatniKontakt = poczatek;
        let ostatniaProba = poczatek;
        let trwaWeryfikacja = false;

        const wygasla = () => {
            const teraz = Date.now();
            return teraz - ostatniaAktywnosc >= CZAS_BEZCZYNNOSCI ||
                teraz - ostatniKontakt >= CZAS_BEZCZYNNOSCI ||
                teraz - poczatek >= MAKSYMALNY_CZAS_SESJI;
        };

        const zakonczSesje = () => {
            if (!aktywny) return;
            aktywny = false;
            setSession(null);
            setMessage("Sesja wygasła lub została unieważniona. Zaloguj się ponownie.");
        };

        const kontrolujCzas = () => {
            if (aktywny && wygasla()) zakonczSesje();
        };

        const aktywnosc = async () => {
            if (!aktywny || document.hidden) return;
            if (wygasla()) {
                zakonczSesje();
                return;
            }
            const teraz = Date.now();
            ostatniaAktywnosc = teraz;
            if (trwaWeryfikacja || teraz - ostatniaProba < ODSTEP_WERYFIKACJI) return;

            ostatniaProba = teraz;
            trwaWeryfikacja = true;
            try {
                const user = await pobierzProfil(token);
                if (!aktywny) return;
                ostatniKontakt = teraz;
                setSession(stara => stara?.token === token ? { token, user } : stara);
            } catch (err) {
                if (err.status === 401) zakonczSesje();
            } finally {
                trwaWeryfikacja = false;
            }
        };

        const timer = window.setInterval(kontrolujCzas, 1000);
        ZDARZENIA_AKTYWNOSCI.forEach(zdarzenie => {
            window.addEventListener(zdarzenie, aktywnosc, { passive: true });
        });
        window.addEventListener("focus", kontrolujCzas);
        document.addEventListener("visibilitychange", kontrolujCzas);

        return () => {
            aktywny = false;
            window.clearInterval(timer);
            ZDARZENIA_AKTYWNOSCI.forEach(zdarzenie => window.removeEventListener(zdarzenie, aktywnosc));
            window.removeEventListener("focus", kontrolujCzas);
            document.removeEventListener("visibilitychange", kontrolujCzas);
        };
    }, [token]);

    const handleLogin = (sesja) => {
        setMessage("");
        setSession(sesja);
    };

    const handleLogout = async () => {
        setLogoutPending(true);
        setSession(null);
        setMessage("Wylogowywanie...");
        try {
            await wyloguj(token);
            setMessage("");
        } catch {
            setMessage("Wylogowano lokalnie. Nie udało się potwierdzić zakończenia sesji na serwerze.");
        } finally {
            setLogoutPending(false);
        }
    };

    if (!currentUser) {
        return <LoginScreen onLogin={handleLogin} message={message} blocked={logoutPending} />;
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
                            href="#logout"
                            onClick={(e) => {
                                e.preventDefault();
                                void handleLogout();
                            }}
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
