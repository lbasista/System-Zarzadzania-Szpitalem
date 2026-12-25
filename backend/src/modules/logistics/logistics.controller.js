import * as service from "./logistics.service.js";

export async function lista(req, res) {
    return res.json(await service.listaZlecen(req.uzytkownik.id, req.filtr));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzZlecenie(req.params.id, req.uzytkownik.id));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzZlecenie(req.daneZlecenia, req.uzytkownik.id));
}

export async function status(req, res) {
    return res.json(await service.zmienStatusZlecenia(req.params.id, req.daneZlecenia, req.uzytkownik.id));
}
