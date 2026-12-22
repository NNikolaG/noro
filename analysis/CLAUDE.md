# analysis/: provera detektora

**Stanje:** faza 0 je završena, uslov je ispunjen za požare i seče od 0,3 ha naviše (`RESULTS.md`). Folder ostaje izvor pravila: podešavanja detektora se menjaju i ocenjuju ovde, pa se prenose u `../api/alerts/detector.go` (odluka `../docs/odluke/0013-detektor-u-go.md`).

Cilj faze 0: na 5–10 poznatih seča u Srbiji (iz vesti i Global Forest Watch upozorenja) izračunati promenu iz Sentinel-2 (indeks vegetacije) i Sentinel-1 (radarski odziv) i pokazati da li upozorenje pogađa stvarne slučajeve uz malo lažnih. Uslov za prelazak na fazu 1 i detalji: `../docs/plan-proizvoda.md`, deo "Plan po fazama i prvi korisnici".

Standard: Python paket po PyPA src layout-u, PEP 8 kroz ruff, uv za okruženje.

## Komande

```
uv sync                     # okruženje i zavisnosti
uv run pytest
uv run ruff check . && uv run ruff format .
uv run jupyter lab          # notebook-ovi
```

Pristup Copernicus Data Space: `cp .env.example .env`, pa upiši `CDSE_CLIENT_ID` i `CDSE_CLIENT_SECRET` (gde se dobijaju piše u `.env.example`). `analysis/.env` ne ide u git. Besplatne kvote su u planu, deo "Besplatni izvori i njihove granice"; troši ih štedljivo.

## Struktura

```
analysis/
├── src/noro_analysis/   # kod koji se ponovo koristi: učitavanje slučajeva, preuzimanje, indeksi, detektor, ocena
├── notebooks/           # istraživanje i grafici; logika se iz notebook-a seli u src/ čim se ponovi
├── tests/               # pytest, bez mrežnih poziva (mali lokalni uzorci u tests/fixtures/)
└── cases/               # GeoJSON poznatih slučajeva: izvor, prozor u kom se promena desila, granica
```

## Slučajevi (`cases/`)

Svaki slučaj je GeoJSON Feature sa poljima iz `noro_analysis.cases.Case`: `kind`, `expected` (`change` ili `no_change`), prozor `event_start`–`event_end`, `source`, `geometry_source`. U ocenu ulaze samo slučajevi sa granicom (`Case.ready`).

| Fajl | Šta | Kako nastaje |
| --- | --- | --- |
| `news.geojson` | Slučajevi iz vesti; granica još nije dodata | Ručno |
| `ems-emsr914.geojson` | Požari avgusta 2026. (Maglič, Deliblato, Gabrovnica, Lukovo): konačna granica i dnevni prirast izgorelog, za merenje kašnjenja | `uv run python -m noro_analysis.ems EMSR914` |
| `hansen-sample.geojson` | 40 gubitaka šume po razredima veličine (2018–2025) i 20 mirnih šuma | `uv run python -m noro_analysis.hansen` |
| `hansen-parcels.geojson` | Parcele veće od promene: isti gubici sa okolnom šumom (seča je 30% ili 10% parcele) i mirne šume od 36 ha; `parent` i `change_fraction` kažu oko čega je parcela | `uv run python -m noro_analysis.parcels` |

Granica ne sme da bude nacrtana sa Sentinel-2, jer bi ocena merila samu sebe: EMS proizvodi sa Sentinel-2 se preskaču, a Hansen je iz Landsata. Sirovi podaci za skripte su u `data/raw/` (EMS proizvodi; Hansen `lossyear` pločice i granica Srbije iz geoBoundaries). Gustina krošnje (`treecover2000`, ~800 MB) se ne preuzima; čitaju se samo isečci sa servera.

## Merenja (`data/samples/`)

`uv run python -m noro_analysis.s2` za svaki spreman slučaj traži Sentinel-2 statistiku (NDVI, NBR, percentili, udeo validnih piksela, udeo SCL klasa) iz Statistical API-ja i piše `data/samples/s2.csv` u obliku `noro_analysis.sample.Sample`. Sirovi odgovori su po godini u `data/raw/statistics/s2/`, pa ponovno pokretanje ne troši kvotu; sa listom id-jeva radi samo njih (`s2-partial.csv`).

Šta je izmereno na pravim zahtevima (12. 12. 2026), a nije jasno iz dokumentacije:
- Geometrija ide u UTM 34N (`EPSG:32634`). U stepenima `resx: 10` znači 10 stepeni i slučaj postane jedan piksel.
- Cena se množi brojem snimaka sa podacima (dan bez snimka se ne naplaćuje): ~0,033 PU po snimku za mali poligon sa 6 ulaznih kanala, ~0,08 PU za okvir od 6.000 piksela. Zato se meri najveći deo granice slučaja, a veliki poligoni na grubljoj mreži (do 128×128 piksela okvira).
- `sampleCount` broji piksele okvira, a pikseli van poligona su u `noDataCount`; udeo validnih se računa prema broju piksela poligona.
- SCL senka oblaka (3) i tamna površina (2) se ne maskiraju: prvi dan posle požara Gabrovnica je pola zgarišta bilo označeno kao senka. Prava senka oblaka ipak spušta NDVI, pa detektor gleda `scl_shadow`.
- Percentili p2 i p5 su dodati posle prvog preuzimanja. Keš bez njih ne važi (`s2.has_percentiles`), pa se takav slučaj preuzme ponovo. Histogram indeksa za celu godinu API odbija ("calculation results are too large").
- Tekuća godina se traži "do danas", pa keš za nju važi 30 dana (`s2.cache_valid`); bez toga bi pokretanje narednog dana ponovo platilo celu godinu.
- Server ponekad prekine vezu ili vrati 500 ("Too many execution errors") usred dugog preuzimanja; `cdse.Client` tada pokuša ponovo.
- Statistika uključuje i piksele koje granica samo dodiruje: 0–8% piksela više od površine Hansen poligona, do 25% kod razuđenih granica požara. Zato `valid_fraction` može da pređe 1 (odseca se na 1).

`uv run python -m noro_analysis.s1` isto radi za Sentinel-1 (VV i VH u dB, `data/samples/s1.csv`): gamma0 sa korekcijom terena (`GAMMA0_TERRAIN`, Copernicus DEM 30 m), posebno uzlazni i silazni prolaz (`sensor` `s1-asc` i `s1-desc`). Korekcija terena poskupljuje snimak oko 1,25 puta u odnosu na samu ortorektifikaciju (~0,08 prema ~0,063 PU za Gabrovnicu na 20 m), a ne 2,5 ili 5 puta kako bi se moglo pročitati iz tabele cena.

## Detektor i ocena

`noro_analysis.detector.detect_parcel(samples)` vraća upozorenja za jednu parcelu iz optike i radara:
- Optika javlja pad NDVI ili NBR u odnosu na isto doba prethodnih godina, na dva snimka zaredom, samo u maju–septembru.
- Za seču na delu parcele optika gleda i p5 − p50 (koliko je donji deo parcele ispod sredine), na četiri snimka zaredom (`PARTIAL`).
- Radar javlja pad VH od 2,5 dB, cele godine, na tri snimka zaredom.
- Ista promena koju vide oba senzora je jedno upozorenje.

`uv run python -m noro_analysis.evaluate` ga ocenjuje na svim slučajevima: pogođeno po razredu, kašnjenje i lažna upozorenja po godini nadzora. Brojevi i zašto su pragovi takvi: `RESULTS.md`. Ko menja podešavanja (`OPTICAL`, `PARTIAL`, `RADAR`), ponovo pokreće ocenu, ažurira `RESULTS.md` i prenosi izmenu u Go. `uv run python -m noro_analysis.parity <folder>` izvozi merenja i očekivana upozorenja za test poređenja (`DETECTOR_PARITY_DIR`, uputstvo je u `../api/alerts/detector_test.go`).

## Pravila

1. Satelitski podaci i rezultati ne idu u git (`data/`, `*.tif` su u `.gitignore`); u git idu samo kod, slučajevi i kratak izveštaj.
2. Svaki slučaj ima izvor i datum; bez izvora ne ulazi u ocenu.
3. Detektor je čista funkcija: vremenska serija ulaz, upozorenja izlaz. Tako se prenosi 1:1 u Go (`api/alerts/detector.go`), a kasnije po potrebi u `processing/`.
4. Rezultat faze je izveštaj u `analysis/RESULTS.md`: pogođeno, promašeno, lažna upozorenja, pragovi, i preporuka da li se ide dalje.
