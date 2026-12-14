import { useState } from "react";
import { zaloguj } from "../api/auth.js";

export default function LoginScreen({ onLogin, message, blocked }) {
    const [identyfikator, setIdentyfikator] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading || blocked) return;
        setError("");
        setLoading(true);

        try {
            const sesja = await zaloguj(identyfikator, password);
            setPassword("");
            onLogin(sesja);
        } catch (err) {
            setError(err.status === 401 ? "Nieprawidłowy login lub hasło." :
                err.message || "Nie udało się zalogować.");
        } finally {
            setLoading(false);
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
                    placeholder="Login lub adres e-mail"
                    autoComplete="username"
                    required
                    disabled={loading || blocked}
                    value={identyfikator}
                    onChange={(e) => setIdentyfikator(e.target.value)}
                />
                <input
                    name="password"
                    type="password"
                    placeholder="Hasło"
                    autoComplete="current-password"
                    required
                    disabled={loading || blocked}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                <button id="buttonLogin" type="submit" disabled={loading || blocked}>
                    {loading ? "Logowanie..." : "Zaloguj"}
                </button>
                {error ? <p role="alert" style={{ color: "red" }}>{error}</p> :
                    message && <p role="status">{message}</p>}
            </form>
        </div>
    );
}
