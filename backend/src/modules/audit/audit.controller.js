import * as service from "./audit.service.js";

export async function lista(req, res) {
    return res.json(await service.listaWpisow(req.uzytkownik.id, req.filtr));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzWpis(req.params.id, req.uzytkownik.id));
}
