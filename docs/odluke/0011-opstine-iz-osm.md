# 0011: Mesto parcele iz granica opština OpenStreetMap-a

Datum: 12. 12. 2026.

**Kontekst:** Parcela prikazuje mesto (`Parcel.place`), a korisnik ga ne unosi. Granice opština RGZ-a (GeoSrbija) se ne preuzimaju bez pisane saglasnosti, a GADM je samo za nekomercijalnu upotrebu. OpenStreetMap ima sve gradove (admin_level 7) i opštine i gradske opštine (8) Srbije, sa imenima i latinicom (`name:sr-Latn`). Provereno 12. 12. 2026:

- Uvezeno je 188 granica (34 grada), a zajedno pokrivaju oko 78.400 km², što je cela Srbija bez Kosova.
- Ispravna su poznata mesta: Zlatibor je Čajetina, Kopaonik Raška, Zemun Zemun.
- Gradovi bez gradskih opština u OSM-u (Novi Sad, Kragujevac, Niš osim Niške Banje) daju ime grada.

**Odluka:**

- Mesto računa baza: okidač `parcels_before_write` pri svakoj izmeni granice, a granice opština su u tabeli `municipalities`.
- Puni ih komanda `municipalities:import` preko Overpass API-ja. Pokreće se jednom po okruženju i povremeno, i osvežava mesto postojećih parcela.
- Podaci iz OSM-a se ne commituju.
- Opština ima prednost nad gradom, a ime je latinicom, bez reči „Opština” i „Grad” ispred.
- Van Srbije (susedne zemlje) mesto je null.

**Dopuna 22. 12. 2026:** iz istog izvora i pod istim uslovima komanda `places:import` puni tabelu `places` naseljima, za pretragu mesta pri crtanju parcele (`GET /places`). Pokreće se posle `municipalities:import`.

**Licenca (ODbL):**

- Svaki klijent koji prikazuje mesto (veb, iOS, Android) navodi izvor: „© OpenStreetMap” sa linkom na https://www.openstreetmap.org/copyright. Navod mora da bude vidljiv bez dodatnih koraka, npr. u podnožju ili u ekranu „O aplikaciji / Izvori podataka” koji se lako nalazi.
- Tabela `municipalities` je izvedena baza OSM podataka. Ne deli se i ne objavljuje; kad bi se to desilo, važilo bi isto ODbL.

**Posledice:**

- Mobilne aplikacije ne nose granice opština; mesto dobijaju od API-ja, isto kao veb.
- Mesto za susedne zemlje traži drugi nivo po zemlji (npr. u Mađarskoj naselja). Dodaje se kad budu korisnici odande.
