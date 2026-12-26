// Prosty wielostronicowy PDF tekstowy, bez dodatkowych zaleznosci.
// Znaki polskie korzystaja z nazw glifow fontu PDF i mapy ToUnicode.
const polskie = [..."ĄąĆćĘęŁłŃńÓóŚśŹźŻż"];
const glify = "Aogonek aogonek Cacute cacute Eogonek eogonek Lslash lslash Nacute nacute Oacute oacute Sacute sacute Zacute zacute Zdotaccent zdotaccent".split(" ");
const kody = new Map(polskie.map((znak, i) => [znak, 128 + i]));

function napis(wartosc) {
    const bajty = [...String(wartosc)].map(z => kody.get(z) ?? (/^[ -~]$/.test(z) ? z.charCodeAt(0) : 63));
    return "<" + Buffer.from(bajty).toString("hex") + ">";
}

function strumien(tresc) {
    return `<< /Length ${Buffer.byteLength(tresc)} >>\nstream\n${tresc}\nendstream`;
}

function zawin(wiersz) {
    const wynik = [];
    let tekst = String(wiersz).replace(/\s+/g, " ").trim();
    while (tekst.length > 50) {
        const pozycja = tekst.lastIndexOf(" ", 50);
        const koniec = pozycja > 0 ? pozycja : 50;
        wynik.push(tekst.slice(0, koniec));
        tekst = tekst.slice(koniec).trim();
    }
    wynik.push(tekst);
    return wynik;
}

function blokiRaportu(raport) {
    const bloki = [[
        "Raport zarządczy szpitala",
        "Data: " + raport.data,
        "Dane zagregowane według oddziałów.",
        "Koszty: wyłącznie zarejestrowane wydatki.",
        "Pobyty: aktualny lub ostatni oddział.",
        "",
    ]];
    if (raport.podsumowanie) {
        const p = raport.podsumowanie;
        bloki.push(["Szpital łącznie",
            `Łóżka: ${p.lozka_razem} ogółem, ${p.lozka_czynne} czynnych`,
            `Zajęte: ${p.lozka_zajete}; dostępne: ${p.lozka_dostepne}`,
            `Obłożenie: ${p.oblozenie_procent === null ? "brak czynnych łóżek" : p.oblozenie_procent + "%"}`,
            `Odrzucone próby przyjęcia: ${p.odrzucone_proby}`,
            `Zarejestrowane koszty: ${p.koszt_pln} PLN`, ""]);
    }
    for (const o of raport.oddzialy) {
        bloki.push([
            o.nazwa,
            `Łóżka: ${o.lozka_razem} ogółem, ${o.lozka_czynne} czynnych`,
            `Zajęte: ${o.lozka_zajete}; dostępne: ${o.lozka_dostepne}`,
            `Do dezynfekcji: ${o.lozka_do_dezynfekcji}`,
            `Obłożenie: ${o.oblozenie_procent === null ? "brak czynnych łóżek" : o.oblozenie_procent + "%"}`,
            `Przyjęcia: ${o.przyjecia_wstrzymane ? "wstrzymane" : "otwarte"}`,
            `Pobyty aktywne: ${o.aktywne_pobyty}; zakończone: ${o.zakonczone_pobyty}`,
            `Odrzucone próby przyjęcia: ${o.odrzucone_proby}`,
            `Pacjenci z odmową przyjęcia: ${o.pacjenci_z_odmowa}`,
            `Badania: ${o.badania}; z wynikiem: ${o.badania_z_wynikiem}`,
            `Zlecone zabiegi: ${o.zabiegi}`,
            `Zarejestrowane koszty: ${o.koszt_pln} PLN (liczba wpisów: ${o.liczba_kosztow})`,
            "",
        ]);
    }
    if (!raport.oddzialy.length) bloki.push(["Brak oddziałów."]);
    return bloki.map(blok => blok.flatMap(zawin));
}

export function raportPdf(raport) {
    const obiekty = [null, "<< /Type /Catalog /Pages 2 0 R >>", null];
    const mapa = polskie.map((z, i) => `<${(128 + i).toString(16)}> <${z.charCodeAt(0).toString(16).padStart(4, "0")}>`).join("\n");
    obiekty.push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica
        /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 ${glify.map(g => "/" + g).join(" ")}] >>
        /ToUnicode 4 0 R >>`);
    obiekty.push(strumien(`/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /ZSZS-Polski def
/CMapType 2 def
1 begincodespacerange
<00> <ff>
endcodespacerange
1 beginbfrange
<20> <7e> <0020>
endbfrange
${polskie.length} beginbfchar
${mapa}
endbfchar
endcmap
CMapName currentdict /CMap defineresource pop
end
end`));
    const strony = [], zawartosc = [];
    let strona = [];
    for (const blok of blokiRaportu(raport)) {
        if (strona.length && strona.length + blok.length > 46) {
            zawartosc.push(strona);
            strona = [];
        }
        // Zwykly blok oddzialu pozostaje na jednej stronie.
        for (const linia of blok) {
            if (strona.length === 46) {
                zawartosc.push(strona);
                strona = [];
            }
            strona.push(linia);
        }
    }
    if (strona.length) zawartosc.push(strona);
    for (const linie of zawartosc) {
        const idStrony = obiekty.length;
        strony.push(idStrony + " 0 R");
        obiekty.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842]
            /Resources << /Font << /F1 3 0 R >> >> /Contents ${idStrony + 1} 0 R >>`);
        const tekst = linie.map(l => napis(l) + " Tj T*").join("\n");
        obiekty.push(strumien(`BT /F1 11 Tf 15 TL 45 795 Td\n${tekst}\nET
BT /F1 9 Tf 45 35 Td ${napis("Strona " + strony.length)} Tj ET`));
    }
    obiekty[2] = `<< /Type /Pages /Count ${strony.length} /Kids [${strony.join(" ")}] >>`;
    let pdf = "%PDF-1.4\n", offsety = [0];
    for (let i = 1; i < obiekty.length; i++) {
        offsety[i] = Buffer.byteLength(pdf);
        pdf += `${i} 0 obj\n${obiekty[i]}\nendobj\n`;
    }
    const xref = Buffer.byteLength(pdf);
    pdf += `xref\n0 ${obiekty.length}\n0000000000 65535 f \n`;
    pdf += offsety.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("");
    pdf += `trailer\n<< /Size ${obiekty.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(pdf);
}
