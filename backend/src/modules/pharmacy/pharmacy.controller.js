import * as service from "./pharmacy.service.js";

export async function lista(req, res) {
    return res.json(await service.listaLekow(req.uzytkownik.id));
}
export async function alerty(req, res) {
    return res.json(await service.alerty(req.uzytkownik.id));
}
export async function pobranie(req, res) {
    return res.json(await service.pobierzLek(req.params.id, req.ilosc, req.uzytkownik.id));
}
export async function zamow(req, res) {
    return res.status(201).json(await service.zamowLek(req.params.id, req.ilosc, req.uzytkownik.id));
}
export async function zamowienia(req, res) {
    return res.json(await service.listaZamowien(req.uzytkownik.id));
}
export async function odbior(req, res) {
    return res.json(await service.odbierzZamowienie(req.params.id, req.uzytkownik.id));
}
