import { useCallback, useEffect, useState } from "react";
import LoginScreen from "./components/LoginScreen";
import DepartmentsView from "./components/DepartmentsView.jsx";
import { useDepartments } from "./hooks/useDepartments.js";
import EmployeesView from "./components/EmployeesView.jsx";
import PatientsView from "./components/PatientView.jsx";
import { pobierzProfil, wyloguj } from "./api/auth.js";
import {
    LayoutDashboard,
    Users,
    Building2,
    UserCog,
    BedSingle,
    LogOut,
} from "lucide-react";

const CZAS_BEZCZYNNOSCI = 10 * 60 * 1000;
const ODSTEP_WERYFIKACJI = 30 * 1000;
const MAKSYMALNY_CZAS_SESJI = 12 * 60 * 60 * 1000;
const ZDARZENIA_AKTYWNOSCI = [
    "pointerdown",
    "pointermove",
    "keydown",
    "wheel",
    "touchstart",
];

const ROLE_PACJENCI = [
    "Lekarz",
    "Ordynator",
    "Pielegniarka",
    "Oddzialowa",
    "Sanitariusz",
];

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
            return (
                teraz - ostatniaAktywnosc >= CZAS_BEZCZYNNOSCI ||
                teraz - ostatniKontakt >= CZAS_BEZCZYNNOSCI ||
                teraz - poczatek >= MAKSYMALNY_CZAS_SESJI
            );
        };

        const zakonczSesje = () => {
            if (!aktywny) return;
            aktywny = false;
            setSession(null);
            setMessage(
                "Sesja wygasła lub została unieważniona. Zaloguj się ponownie.",
            );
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
            if (trwaWeryfikacja || teraz - ostatniaProba < ODSTEP_WERYFIKACJI)
                return;

            ostatniaProba = teraz;
            trwaWeryfikacja = true;
            try {
                const user = await pobierzProfil(token);
                if (!aktywny) return;
                ostatniKontakt = teraz;
                setSession((stara) =>
                    stara?.token === token ? { token, user } : stara,
                );
            } catch (err) {
                if (err.status === 401) zakonczSesje();
            } finally {
                trwaWeryfikacja = false;
            }
        };

        const timer = window.setInterval(kontrolujCzas, 1000);
        ZDARZENIA_AKTYWNOSCI.forEach((zdarzenie) => {
            window.addEventListener(zdarzenie, aktywnosc, { passive: true });
        });
        window.addEventListener("focus", kontrolujCzas);
        document.addEventListener("visibilitychange", kontrolujCzas);

        return () => {
            aktywny = false;
            window.clearInterval(timer);
            ZDARZENIA_AKTYWNOSCI.forEach((zdarzenie) =>
                window.removeEventListener(zdarzenie, aktywnosc),
            );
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
            setMessage(
                "Wylogowano lokalnie. Nie udało się potwierdzić zakończenia sesji na serwerze.",
            );
        } finally {
            setLogoutPending(false);
        }
    };

    const handleSessionExpired = useCallback(() => {
        setSession((stara) => (stara?.token === token ? null : stara));
        setMessage(
            "Sesja wygasła lub została unieważniona. Zaloguj się ponownie.",
        );
    }, [token]);

    if (!currentUser) {
        return (
            <LoginScreen
                onLogin={handleLogin}
                message={message}
                blocked={logoutPending}
            />
        );
    }

    return (
        <HospitalWorkspace
            key={JSON.stringify([
                token,
                currentUser.rola,
                currentUser.oddzial_id,
            ])}
            token={token}
            currentUser={currentUser}
            handleLogout={handleLogout}
            onSessionExpired={handleSessionExpired}
        />
    );
}

function HospitalWorkspace({
    token,
    currentUser,
    handleLogout,
    onSessionExpired,
}) {
    const [activeTab, setActiveTab] = useState("pulpit");
    const oddzialy = useDepartments(token, currentUser, onSessionExpired);

    const inicjaly =
        `${currentUser.imie?.[0] || ""}${currentUser.nazwisko?.[0] || ""}`.toUpperCase();

    const dostepPacjenci = ROLE_PACJENCI.includes(currentUser.rola);
    const dostepPracownicy = currentUser.rola === "Dyrektor";

    const zakladki = [
        { id: "pulpit", nazwa: "Pulpit", ikona: LayoutDashboard },
        { id: "pacjenci", nazwa: "Pacjenci", ikona: Users },
        { id: "lozka", nazwa: "Sale i łóżka", ikona: BedSingle },
        { id: "oddzialy", nazwa: "Oddziały", ikona: Building2 },
        { id: "pracownicy", nazwa: "Pracownicy", ikona: UserCog },
    ].filter(
        (z) =>
            (z.id !== "pacjenci" || dostepPacjenci) &&
            (z.id !== "oddzialy" || oddzialy.dostep) &&
            (z.id !== "pracownicy" || dostepPracownicy),
    );

    const aktywnaNazwa =
        zakladki.find((z) => z.id == activeTab)?.nazwa || "Pulpit";

    return (
        <div className="app-shell">
            <aside className="sidebar">
                <div className="sidebar-logo">ZSZS</div>

                <nav className="sidebar-nav">
                    {zakladki.map(({ id, nazwa, ikona: Ikona }) => (
                        <button
                            key={id}
                            type="button"
                            className={`nav-item ${activeTab == id ? "active" : ""}`}
                            data-tooltip={nazwa}
                            aria-label={nazwa}
                            onClick={() => setActiveTab(id)}
                        >
                            <Ikona size={20} />
                        </button>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <div
                        className="avatar-badge"
                        data-tooltip={`${currentUser.imie} ${currentUser.nazwisko} (${currentUser.rola})`}
                    >
                        {inicjaly}
                    </div>
                    <button
                        type="button"
                        className="nav-item"
                        data-tooltip="Wyloguj"
                        onClick={() => void handleLogout()}
                    >
                        <LogOut size={18} color="#de421f" />
                    </button>
                </div>
            </aside>

            <main className="main-area">
                <header className="top-bar">
                    <div className="top-bar-left">
                        {oddzialy.dostep && (
                            <select
                                aria-label="Wybór oddziału"
                                value={
                                    oddzialy.wybrany
                                        ? String(oddzialy.wybrany.id)
                                        : ""
                                }
                                disabled={
                                    oddzialy.trwa ||
                                    !!oddzialy.blad ||
                                    !oddzialy.lista.length ||
                                    oddzialy.zapis.trwa
                                }
                                onChange={(e) =>
                                    oddzialy.wybierz(e.target.value)
                                }
                            >
                                {!oddzialy.lista.length && (
                                    <option value="">
                                        {oddzialy.trwa
                                            ? "Pobieranie oddziałów..."
                                            : oddzialy.blad
                                              ? "Błąd pobierania oddziałów"
                                              : "Brak oddziałów"}
                                    </option>
                                )}
                                {oddzialy.lista.map((oddzial) => (
                                    <option
                                        key={oddzial.id}
                                        value={String(oddzial.id)}
                                    >
                                        {oddzial.nazwa}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    {dostepPacjenci &&
                        activeTab !== "oddzialy" &&
                        activeTab !== "pracownicy" &&
                        activeTab !== "pacjenci" && (
                            <div className="top-bar-right">
                                <div className="search-box">
                                    <input
                                        type="text"
                                        placeholder="Szukaj pacjenta"
                                    />
                                </div>
                                <button type="button">Nowy</button>
                            </div>
                        )}
                </header>

                <main className="workspace">
                    <div className="workspace-header">
                        <h2>{aktywnaNazwa}</h2>
                        <span style={{ color: "var(--text-muted)" }}>
                            Zalogowano jako{" "}
                            <strong>
                                {currentUser.imie} {currentUser.nazwisko}
                            </strong>{" "}
                            ({currentUser.rola})
                        </span>
                    </div>

                    {activeTab === "oddzialy" && oddzialy.dostep ? (
                        <DepartmentsView
                            token={token}
                            user={currentUser}
                            dane={oddzialy}
                            onSessionExpired={onSessionExpired}
                        />
                    ) : activeTab === "pracownicy" && dostepPracownicy ? (
                        <EmployeesView
                            token={token}
                            oddzialyLista={oddzialy.lista}
                            onSessionExpired={onSessionExpired}
                        />
                    ) : activeTab === "pacjenci" && dostepPacjenci ? (
                        <PatientsView
                            token={token}
                            currentUser={currentUser}
                            oddzialyLista={oddzialy.lista}
                            onSessionExpired={onSessionExpired}
                        />
                    ) : (
                        <div className="dashboard-grid">
                            <section className="box">
                                <h3>Lista</h3>
                                <p
                                    style={{
                                        color: "var(--text-muted)",
                                        marginTop: "8px",
                                    }}
                                >
                                    Szczegóły: {aktywnaNazwa}
                                </p>
                            </section>

                            <aside className="box">
                                <h3>Podsumowanie oddziału</h3>
                                <p
                                    style={{
                                        color: "var(--text-muted)",
                                        marginTop: "8px",
                                    }}
                                >
                                    Status łóżek i powiadomienia
                                </p>
                            </aside>
                        </div>
                    )}
                </main>
            </main>
        </div>
    );
}
