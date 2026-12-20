import * as service from "./admissions.service.js";

export async function lista(req, res) {
    return res.json(await service.listaPobytow(req.uzytkownik.id, req.aktywne));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzPobyt(req.params.id, req.uzytkownik.id));
}

export async function przyjmij(req, res) {
    return res.status(201).json(await service.przyjmijPacjenta(req.danePobytu, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujStanZdrowia(req.params.id, req.danePobytu, req.uzytkownik.id));
}

export async function przenies(req, res) {
    return res.json(await service.przeniesPacjenta(req.params.id, req.danePobytu, req.uzytkownik.id));
}

export async function wypisz(req, res) {
    return res.json(await service.wystawWypis(req.params.id, req.uzytkownik.id));
}

export async function zaakceptuj(req, res) {
    return res.json(await service.zatwierdzWypis(req.params.id, req.danePobytu, req.uzytkownik.id));
}
