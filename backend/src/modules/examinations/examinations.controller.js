import * as service from "./examinations.service.js";

export async function lista(req, res) {
    return res.json(await service.listaBadan(req.uzytkownik.id, req.filtr));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzBadanie(req.params.id, req.uzytkownik.id));
}

export async function zlec(req, res) {
    return res.status(201).json(await service.zlecBadanie(req.daneBadania, req.uzytkownik.id));
}

export async function pobierzMaterial(req, res) {
    return res.json(await service.potwierdzPobranie(req.params.id, req.uzytkownik.id));
}

export async function wynik(req, res) {
    return res.json(await service.zapiszWynikBadania(req.params.id, req.daneBadania, req.uzytkownik.id));
}
