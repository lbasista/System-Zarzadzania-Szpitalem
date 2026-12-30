import { zadanie } from "./client";

export function pobierzPobyty(token, aktywne = true) {
    return zadanie(`/admissions?aktywne=${Boolean(aktywne)}`, { token });
}

export function pobierzPobyt(token, id) {
    return zadanie(`/admissions/${id}`, { token });
}

export function przyjmijPacjenta(token, dane) {
    return zadanie("/admissions", { token, method: "POST", body: dane });
}

export function zmienStanZdrowia(token, id, stanZdrowia) {
    return zadanie(`/admissions/${id}`, {
        token,
        method: "PATCH",
        body: { stan_zdrowia: stanZdrowia },
    });
}

export function przeniesPacjenta(token, id, lozkoId) {
    return zadanie(`/admissions/${id}/transfer`, {
        token,
        method: "PATCH",
        body: { lozko_id: lozkoId },
    });
}

export function wystawWypis(token, id) {
    return zadanie(`/admissions/${id}/discharge`, { token, method: "POST" });
}

export function rozpatrzWypis(token, id, zatwierdzony) {
    return zadanie(`/admissions/${id}/discharge/approval`, {
        token,
        method: "PATCH",
        body: { zatwierdzony },
    });
}

export function pobierzDostepneLozka(token, oddzialId = null) {
    const params = new URLSearchParams({ dostepne: "true" });
    if (oddzialId) params.set("oddzial_id", String(oddzialId));
    return zadanie(`/beds?${params.toString()}`, { token });
}

export function pobierzSale(token, oddzialId = null) {
    const query = oddzialId
        ? `?oddzial_id=${encodeURIComponent(oddzialId)}`
        : "";
    return zadanie(`/rooms${query}`, { token });
}
