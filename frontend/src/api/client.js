const API_URL = (import.meta.env?.VITE_API_URL || "").replace(/\/+$/, "");

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export async function zadanie(sciezka, { token, body, method = "GET", signal } = {}) {
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    let odpowiedz;
    try {
        odpowiedz = await fetch(`${API_URL}/api${sciezka}`, {
            method, headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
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

