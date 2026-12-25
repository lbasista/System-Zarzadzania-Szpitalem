import * as service from "./blood-bank.service.js";

export async function lista(req, res) {
    return res.json(await service.listaZamowien(req.uzytkownik.id));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzZamowienie(req.params.id, req.uzytkownik.id));
}

export async function zamow(req, res) {
    return res.status(201).json(await service.zamowKrew(req.daneZamowienia, req.uzytkownik.id));
}
