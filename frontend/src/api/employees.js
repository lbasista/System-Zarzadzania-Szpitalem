import { zadanie } from "./client.js";

const sciezka = "/employees";
const sciezkaPracownika = (id) => `${sciezka}/${encodeURIComponent(id)}`;

export function pobierzPracownikow(token) {
    return zadanie(sciezka, { token });
}

export function pobierzPracownika(token, id) {
    return zadanie(sciezkaPracownika(id), { token });
}

export function dodajPracownika(token, dane) {
    return zadanie(sciezka, { token, method: "POST", body: dane });
}

export function edytujPracownika(token, id, dane) {
    return zadanie(sciezkaPracownika(id), {
        token,
        method: "PATCH",
        body: dane,
    });
}

export function zmienStatusPracownika(token, id, aktywny) {
    return zadanie(`${sciezkaPracownika(id)}/status`, {
        token,
        method: "PATCH",
        body: { aktywny },
    });
}

export function resetujHasloPracownika(token, id, haslo) {
    return zadanie(`${sciezkaPracownika(id)}/password`, {
        token,
        method: "PATCH",
        body: { haslo },
    });
}

export const NAZWY_ROL = {
    Dyrektor: "Dyrektor",
    Ordynator: "Ordynator",
    Lekarz: "Lekarz",
    Oddzialowa: "Pielęgniarka Oddziałowa",
    Pielegniarka: "Pielęgniarka",
    Sanitariusz: "Sanitariusz",
};
