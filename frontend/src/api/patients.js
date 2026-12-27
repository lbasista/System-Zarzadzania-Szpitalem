import { zadanie } from "./client";

export function pobierzPacjentow(token, limit = 50, offset = 0) {
    return zadanie(`/patients?limit=${limit}&offset=${offset}`, { token });
}

export function pobierzPacjenta(token, id) {
    return zadanie(`/patients/${id}`, { token });
}

export function szukajPacjentow(token, fraza) {
    const wyczyszczona = fraza.trim();
    const body = /^[0-9]{11}$/.test(wyczyszczona)
        ? { pesel: wyczyszczona }
        : { nazwisko: wyczyszczona };

    return zadanie("/patients/search", { token, method: "POST", body });
}

export function dodajPacjenta(token, dane) {
    return zadanie("/patients", { token, method: "POST", body: dane });
}

export function edytujPacjenta(token, id, dane) {
    return zadanie(`/patients/${id}`, { token, method: "PATCH", body: dane });
}
