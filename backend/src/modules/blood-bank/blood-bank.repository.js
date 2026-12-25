const kolumny = "id, grupa_krwi, ilosc, oddzial_id, pracownik_id, data_zamowienia";

export async function pobierzZamowienia(klient, oddzial) {
    const wynik = await klient.query(
        "SELECT " + kolumny + " FROM zamowienie_krwi WHERE oddzial_id = $1 ORDER BY id DESC",
        [oddzial],
    );
    return wynik.rows;
}

export async function znajdzZamowienie(klient, id, oddzial) {
    const wynik = await klient.query(
        "SELECT " + kolumny + " FROM zamowienie_krwi WHERE id = $1 AND oddzial_id = $2",
        [id, oddzial],
    );
    return wynik.rows[0];
}

export async function dodajZamowienie(klient, dane, oddzial, autor) {
    // Lokalny rejestr zamowien jest symulatorem banku krwi.
    // Zapis nie oznacza potwierdzenia dostepnosci ani wydania krwi.
    const wynik = await klient.query(
        "INSERT INTO zamowienie_krwi (grupa_krwi, ilosc, oddzial_id, pracownik_id) VALUES ($1, $2, $3, $4) RETURNING " + kolumny,
        [dane.grupa_krwi, dane.ilosc, oddzial, autor],
    );
    return wynik.rows[0];
}
