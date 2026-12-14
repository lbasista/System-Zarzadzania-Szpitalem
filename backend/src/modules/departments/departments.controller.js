import * as service from "./departments.service.js";

export async function lista(req, res) {
    return res.json(await service.listaOddzialow(req.uzytkownik));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzOddzial(req.params.id, req.uzytkownik));
}

export async function dodaj(req, res) {
    const oddzial = await service.utworzOddzial(req.daneOddzialu.nazwa, req.uzytkownik);
    return res.status(201).json(oddzial);
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujOddzial(req.params.id, req.daneOddzialu.nazwa, req.uzytkownik));
}

export async function zmienStatus(req, res) {
    return res.json(await service.ustawStatusPrzyjec(
        req.params.id, req.daneOddzialu.przyjecia_wstrzymane, req.uzytkownik,
    ));
}
