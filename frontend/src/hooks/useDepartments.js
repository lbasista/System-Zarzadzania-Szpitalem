import { useCallback, useEffect, useRef, useState } from "react";
import { pobierzOddzialy } from "../api/departments.js";
import { mozeOdczytacOddzialy, wybierzOddzial } from "../utils/departments.js";

export function useDepartments(token, user, onSessionExpired) {
    const dostep = mozeOdczytacOddzialy(user);
    const [odczyt, setOdczyt] = useState({ lista: [], trwa: true, blad: "" });
    const [wersja, setWersja] = useState(0);
    const [wersjaSzczegolow, setWersjaSzczegolow] = useState(0);
    const [wybranyId, setWybranyId] = useState(null);
    const [zapis, setZapis] = useState({ trwa: false, blad: "", komunikat: "" });
    const zadanie = useRef(null);

    useEffect(() => {
        if (!dostep) return;
        const controller = new AbortController();
        pobierzOddzialy(token, controller.signal).then(lista => {
            if (!controller.signal.aborted) setOdczyt({ lista, trwa: false, blad: "" });
        }).catch(err => {
            if (controller.signal.aborted) return;
            if (err.status === 401) onSessionExpired();
            else setOdczyt({ lista: [], trwa: false, blad: err.message || "Nie udało się pobrać oddziałów." });
        });
        return () => controller.abort();
    }, [token, dostep, wersja, onSessionExpired]);

    useEffect(() => () => zadanie.current?.abort(), []);

    const odswiez = () => {
        if (zadanie.current) return;
        setOdczyt({ lista: [], trwa: true, blad: "" });
        setZapis({ trwa: false, blad: "", komunikat: "" });
        setWersja(stara => stara + 1);
    };

    const aktualizujOddzial = useCallback(oddzial => {
        setOdczyt(stary => {
            const istnieje = stary.lista.some(o => String(o.id) === String(oddzial.id));
            return {
                ...stary,
                lista: istnieje
                    ? stary.lista.map(o => String(o.id) === String(oddzial.id) ? oddzial : o)
                    : [...stary.lista, oddzial],
            };
        });
    }, []);

    const wykonajZapis = async (operacja, komunikat, wybierz = false) => {
        if (!dostep || zadanie.current || odczyt.trwa || odczyt.blad) return false;
        const controller = new AbortController();
        zadanie.current = controller;
        setZapis({ trwa: true, blad: "", komunikat: "" });
        try {
            const oddzial = await operacja(controller.signal);
            if (controller.signal.aborted) return false;

            aktualizujOddzial(oddzial);
            setWersjaSzczegolow(stara => stara + 1);
            if (wybierz) setWybranyId(String(oddzial.id));
            setZapis({ trwa: false, blad: "", komunikat });
            return true;
        } catch (err) {
            if (controller.signal.aborted) return false;
            if (err.status === 401) onSessionExpired();
            else setZapis({ trwa: false, blad: err.message || "Nie udało się zapisać zmian.", komunikat: "" });
            return false;
        } finally {
            zadanie.current = null;
        }
    };

    return {
        dostep,
        lista: odczyt.lista,
        trwa: dostep && odczyt.trwa,
        blad: odczyt.blad,
        wybrany: wybierzOddzial(odczyt.lista, wybranyId, user.oddzial_id),
        wybierz: setWybranyId,
        odswiez,
        zapis,
        wykonajZapis,
        aktualizujOddzial,
        wersjaSzczegolow,
    };
}
