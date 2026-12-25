import * as service from "./notifications.service.js";

export async function lista(req, res) {
    return res.json(await service.listaPowiadomien(req.uzytkownik.id));
}

export async function odczytaj(req, res) {
    return res.json(await service.odczytajAlert(req.params.id, req.uzytkownik.id));
}
