import * as service from "./surgeries.service.js";

export async function lista(req, res) {
    return res.json(await service.listaZabiegow(req.uzytkownik.id, req.filtr));
}

export async function szczegoly(req, res) {
    return res.json(await service.pobierzZabieg(req.params.id, req.uzytkownik.id));
}

export async function zlec(req, res) {
    return res.status(201).json(await service.zlecZabieg(req.daneZabiegu, req.uzytkownik.id));
}

export async function edytuj(req, res) {
    return res.json(await service.aktualizujZabieg(req.params.id, req.daneZabiegu, req.uzytkownik.id));
}

export async function decyzja(req, res) {
    return res.json(await service.decyzjaSaliR(req.params.id, req.daneZabiegu, req.uzytkownik.id));
}
