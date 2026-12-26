import { ROLE, pobierzRole } from "./roles.js";

// Uprawnienia funkcjonalne wedlug SRS. Zakres oddzialu i pacjenta
// musi byc dodatkowo sprawdzany przez przyszle moduly biznesowe.
const zakresy = {
    [ROLE.DYREKTOR]: "struktura:zarzadzaj konta:zarzadzaj statystyki:odczyt koszty:odczyt koszty:zapis oblozenie:odczyt raporty:pdf awarie:monitoruj awarie:aktualizuj audyt:odczyt",
    [ROLE.LEKARZ]: "karty:edytuj przyjecia:kwalifikuj wypisy:wystaw recepty:wystaw skierowania:wystaw badania:zlec operacje:zlec leki:zamow krew:zamow alerty:odbierz",
    [ROLE.ORDYNATOR]: "grafiki:lekarze sale:przydziel przyjecia:wstrzymaj wypisy:akceptuj recepty:akceptuj sala-r:akceptuj awarie:zglos oblozenie:odczyt",
    [ROLE.PIELEGNIARKA]: "parametry:rejestruj raporty:pielegniarskie zalecenia:realizuj lozka:przypisz lozka:status probki:pobierz leki:stan",
    [ROLE.ODDZIALOWA]: "grafiki:pielegniarki personel:przydziel lozka:zarzadzaj sale:wylacz leki:zamow dezynfekcja:nadzoruj diety:raport",
    [ROLE.SANITARIUSZ]: "transport:realizuj dezynfekcja:wykonaj pacjenci:mycie leki:odbierz awarie:sledz awarie:zglos",
};

export const UPRAWNIENIA_ROL = Object.freeze(Object.fromEntries(
    Object.entries(zakresy).map(([rola, zakres]) => [rola, Object.freeze(zakres.split(" "))]),
));

export function pobierzUprawnienia(rola) {
    const role = pobierzRole(rola);
    if (!role.length) return [];
    return [...new Set(["grafik:wlasny", ...role.flatMap(r => UPRAWNIENIA_ROL[r])])];
}

export function maUprawnienie(rola, uprawnienie) {
    return pobierzUprawnienia(rola).includes(uprawnienie);
}
