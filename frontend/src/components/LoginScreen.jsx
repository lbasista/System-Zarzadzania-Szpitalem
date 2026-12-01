import { useState } from "react";
import { pracownicy } from "../../../backend/src/mockData";

export default function LoginScreen({ onLogin }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = (e) => {
        e.preventDefault();

        const uzytkownik = pracownicy.find(
            (item) =>
                item.email === email &&
                item.haslo === password &&
                item.aktywny === true,
        );

        if (uzytkownik) {
            onLogin(uzytkownik);
            setError("");
        } else {
            setError("Nie znaleziono użytkownika");
        }
    };

    return (
        <div className="login-page">
            <form className="login-card" onSubmit={handleSubmit}>
                <h1>ZSZS</h1>
                <h2>Logowanie</h2>
                <input
                    name="login"
                    type="text"
                    placeholder="Adres e-mail"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <input
                    name="password"
                    type="password"
                    placeholder="Hasło"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                <button id="buttonLogin" type="submit">
                    Zaloguj
                </button>
                {error && <p style={{ color: "red" }}>{error}</p>}
            </form>
        </div>
    );
}
