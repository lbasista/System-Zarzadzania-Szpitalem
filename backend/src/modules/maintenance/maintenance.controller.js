import * as service from "./maintenance.service.js";

export async function lista(req, res) {
    return res.json(await service.listaZgloszen(req.uzytkownik.id, req.filtr));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzZgloszenie(req.params.id, req.uzytkownik.id));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzZgloszenie(req.daneZgloszenia, req.uzytkownik.id));
}

export async function status(req, res) {
    return res.json(await service.zmienStatusZgloszenia(req.params.id, req.daneZgloszenia, req.uzytkownik.id));
}
