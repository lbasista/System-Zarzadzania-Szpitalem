import * as service from "./reports.service.js";
import { raportPdf } from "./reports.pdf.js";

export async function oblozenie(req, res) {
    return res.json(await service.oblozenie(req.uzytkownik.id));
}

export async function raport(req, res) {
    return res.json(await service.raport(req.uzytkownik.id));
}

export async function pdf(req, res) {
    const dane = await service.raport(req.uzytkownik.id, true);
    res.attachment(`raport-zszs-${dane.data}.pdf`);
    return res.type("application/pdf").send(raportPdf(dane));
}

export async function koszt(req, res) {
    return res.status(201).json(await service.dodajKoszt(req.daneKosztu, req.uzytkownik.id));
}
