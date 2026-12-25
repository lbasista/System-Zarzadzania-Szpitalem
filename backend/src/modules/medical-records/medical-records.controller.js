import * as service from "./medical-records.service.js";

export async function lista(req, res) {
    return res.json(await service.listaWpisow(req.uzytkownik.id, req.filtr));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzWpis(req.params.id, req.uzytkownik.id));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzWpis(req.daneWpisu, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujWpis(req.params.id, req.daneWpisu, req.uzytkownik.id));
}

export async function realizuj(req, res) {
    return res.json(await service.realizujZalecenie(req.params.id, req.uzytkownik.id));
}

export async function zatwierdz(req, res) {
    return res.json(await service.rozpatrzRecepte(req.params.id, req.daneWpisu, req.uzytkownik.id));
}
