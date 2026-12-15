import * as service from "./employees.service.js";

export async function lista(req, res) {
    return res.json(await service.listaPracownikow());
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzPracownika(req.params.id));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzPracownika(req.danePracownika, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujPracownika(req.params.id, req.danePracownika, req.uzytkownik.id));
}

export async function status(req, res) {
    return res.json(await service.zmienStatus(req.params.id, req.danePracownika.aktywny, req.uzytkownik.id));
}

export async function haslo(req, res) {
    await service.resetujHaslo(req.params.id, req.danePracownika.haslo, req.uzytkownik.id);
    return res.status(204).end();
}
