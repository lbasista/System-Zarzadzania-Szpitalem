import * as service from "./patients.service.js";

export async function lista(req, res) {
    return res.json(await service.listaPacjentow(req.uzytkownik.id, req.strona));
}

export async function szukaj(req, res) {
    return res.json(await service.szukajPacjentow(req.uzytkownik.id, req.danePacjenta));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzPacjenta(req.params.id, req.uzytkownik.id));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzPacjenta(req.danePacjenta, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujPacjenta(req.params.id, req.danePacjenta, req.uzytkownik.id));
}
