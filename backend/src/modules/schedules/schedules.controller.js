import * as service from "./schedules.service.js";

export async function lista(req, res) {
    return res.json(await service.listaDyzurow(req.uzytkownik.id, req.filtr));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzDyzur(req.params.id, req.uzytkownik.id));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzDyzur(req.daneDyzuru, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujDyzur(req.params.id, req.daneDyzuru, req.uzytkownik.id));
}

export async function anuluj(req, res) {
    await service.anulujDyzur(req.params.id, req.uzytkownik.id);
    return res.status(204).end();
}
