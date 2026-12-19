import { ApiError, zadanie } from "./client.js";

export { ApiError };

export function pobierzProfil(token) {
    return zadanie("/auth/me", { token });
}

export async function wyloguj(token) {
    try {
        await zadanie("/auth/logout", { token, method: "POST" });
    } catch (err) {
        if (err.status !== 401) throw err;
    }
}

export async function zaloguj(identyfikator, haslo) {
    const login = identyfikator.trim();
    const body = login.includes("@") ? { email: login, haslo } : { login, haslo };
    const { token } = await zadanie("/auth/login", { method: "POST", body });
    if (typeof token !== "string" || !token) throw new ApiError(502, "Nieprawidłowa odpowiedź serwera.");
    try {
        const user = await pobierzProfil(token);
        return { token, user };
    } catch (err) {
        await wyloguj(token).catch(() => {});
        throw err;
    }
}
