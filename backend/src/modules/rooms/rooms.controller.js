import * as service from "./rooms.service.js";

export async function lista(req, res) {
    return res.json(await service.listaSal(req.uzytkownik, req.filtrOddzialu));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzSale(req.params.id, req.uzytkownik));
}

export async function dodaj(req, res) {
    return res.status(201).json(await service.utworzSale(req.daneSali, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujSale(req.params.id, req.daneSali, req.uzytkownik.id));
}

export async function zmienStatus(req, res) {
    return res.json(await service.zmienStatusSali(
        req.params.id, req.daneSali.wylaczona_z_uzytku, req.uzytkownik.id,
    ));
}
