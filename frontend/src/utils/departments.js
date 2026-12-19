export function mozeZarzadzacOddzialami(user) {
    return user.rola === "Dyrektor";
}

export function mozeOdczytacOddzialy(user) {
    return ["Dyrektor", "Lekarz", "Ordynator"].includes(user.rola) ||
        (["Pielegniarka", "Oddzialowa", "Sanitariusz"].includes(user.rola) && Boolean(user.oddzial_id));
}

export function mozeZmienicStatusPrzyjec(user, id) {
    return user.rola === "Ordynator" && Boolean(user.oddzial_id) &&
        String(user.oddzial_id) === String(id);
}

export function wybierzOddzial(lista, id, wlasnyId) {
    return lista.find(oddzial => String(oddzial.id) === String(id)) ||
        lista.find(oddzial => String(oddzial.id) === String(wlasnyId)) ||
        lista[0] || null;
}
