export const ROLE = Object.freeze({
    DYREKTOR: "Dyrektor",
    LEKARZ: "Lekarz",
    ORDYNATOR: "Ordynator",
    PIELEGNIARKA: "Pielegniarka",
    ODDZIALOWA: "Oddzialowa",
    SANITARIUSZ: "Sanitariusz",
});

export function pobierzRole(rola) {
    if (!Object.values(ROLE).includes(rola)) return [];
    if (rola === ROLE.ORDYNATOR) return [rola, ROLE.LEKARZ];
    if (rola === ROLE.ODDZIALOWA) return [rola, ROLE.PIELEGNIARKA];
    return [rola];
}
