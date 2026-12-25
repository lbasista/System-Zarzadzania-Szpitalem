import { generujRaport, raportCsv } from "./diets.service.js";

export async function raport(req, res) {
    return res.json(await generujRaport(req.uzytkownik.id));
}

export async function plikRaportu(req, res) {
    const dane = await generujRaport(req.uzytkownik.id);
    res.attachment(`diety-${dane.data}-oddzial-${dane.oddzial_id}.csv`);
    return res.type("text/csv").send(raportCsv(dane));
}
