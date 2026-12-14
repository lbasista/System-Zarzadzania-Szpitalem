const API_URL = (import.meta.env?.VITE_API_URL || "").replace(/\/+$/, "");

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

async function zadanie(sciezka, { token, body, method = "GET" } = {}) {
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    let odpowiedz;
    try {
        odpowiedz = await fetch(`${API_URL}/api/auth${sciezka}`, {
            method, headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(10000),
            cache: "no-store",
        });
    } catch {
        throw new ApiError(0, "Nie można połączyć się z serwerem.");
    }

    if (!odpowiedz.ok) {
        const dane = await odpowiedz.json().catch(() => null);
        throw new ApiError(odpowiedz.status, dane?.blad || "Błąd serwera.");
    }
    if (odpowiedz.status === 204) return null;
    return odpowiedz.json();
}

export function pobierzProfil(token) {
    return zadanie("/me", { token });
}

export async function wyloguj(token) {
    try {
        await zadanie("/logout", { token, method: "POST" });
    } catch (err) {
        if (err.status !== 401) throw err;
    }
}

export async function zaloguj(identyfikator, haslo) {
    const login = identyfikator.trim();
    const body = login.includes("@") ? { email: login, haslo } : { login, haslo };
    const { token } = await zadanie("/login", { method: "POST", body });
    if (typeof token !== "string" || !token) throw new ApiError(502, "Nieprawidłowa odpowiedź serwera.");
    try {
        const user = await pobierzProfil(token);
        return { token, user };
    } catch (err) {
        await wyloguj(token).catch(() => {});
        throw err;
    }
}
