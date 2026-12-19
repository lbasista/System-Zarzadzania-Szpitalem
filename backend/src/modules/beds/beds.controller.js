import * as service from "./beds.service.js";

export async function lista(req, res) {
    return res.json(await service.listaLozek(req.uzytkownik, req.filtrLozek));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzLozko(req.params.id, req.uzytkownik));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzLozko(req.daneLozka, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujLozko(req.params.id, req.daneLozka, req.uzytkownik.id));
}

export async function zmienStatus(req, res) {
    return res.json(await service.zmienStatusLozka(req.params.id, req.daneLozka.status, req.uzytkownik.id));
}

export async function zakonczDezynfekcje(req, res) {
    return res.json(await service.zakonczDezynfekcje(req.params.id, req.uzytkownik.id));
}
