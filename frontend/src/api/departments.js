import { zadanie } from "./client.js";

const sciezka = "/departments";
const sciezkaOddzialu = id => `${sciezka}/${encodeURIComponent(id)}`;

export function pobierzOddzialy(token, signal) {
    return zadanie(sciezka, { token, signal });
}

export function pobierzOddzial(token, id, signal) {
    return zadanie(sciezkaOddzialu(id), { token, signal });
}

export function dodajOddzial(token, nazwa, signal) {
    return zadanie(sciezka, { token, signal, method: "POST", body: { nazwa } });
}

export function edytujOddzial(token, id, nazwa, signal) {
    return zadanie(sciezkaOddzialu(id), { token, signal, method: "PATCH", body: { nazwa } });
}

export function zmienStatusPrzyjec(token, id, przyjecia_wstrzymane, signal) {
    return zadanie(`${sciezkaOddzialu(id)}/admissions`, {
        token, signal, method: "PATCH", body: { przyjecia_wstrzymane },
    });
}
