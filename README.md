# Noro

Noro je aplikacija za nadzor imanja iz satelita. Vlasnik nacrta ili uveze granicu parcele, a Noro mu javlja kada na snimcima Copernicus Sentinel uoči promenu poput seče, krčenja ili požara.

## Trenutno stanje

Faza 1, veb MVP (stanje 22. 12. 2026). Aplikacija radi lokalno i još nije objavljena.

| Deo | Stanje |
| --- | --- |
| Provera ideje (faza 0) | Završena: na 96 poznatih slučajeva detektor vidi sve požare i većinu seča od 0,3 ha naviše, bez lažnih upozorenja na mirnim šumama. Brojevi i ograničenja: [analysis/RESULTS.md](analysis/RESULTS.md) |
| Nalog, parcele, upozorenja | Rade: prijava, crtanje i uvoz parcele (KML, KMZ, GeoJSON, shapefile), pretraga mesta, prvi pregled, upozorenja u dva nivoa, mejlovi, izvoz podataka, administracija |
| Nadzor sa satelita | Napravljen, a podrazumevano isključen (`MONITORING_ENABLED`), jer troši besplatnu Copernicus kvotu. Proba sa pravim snimcima je sledeći korak |
| Naplata | Paddle na vebu radi samo u probnom okruženju (sandbox). Do prve naplate paketi se daju ručno |
| Još nije napravljeno | Satelitska podloga mape, slike pre i posle, PDF izveštaj, server i objava, mobilne aplikacije |

Promene koje vide korisnici su u [CHANGELOG.md](CHANGELOG.md), a ceo plan po fazama u [docs/plan-proizvoda.md](docs/plan-proizvoda.md).

## Struktura

| Folder | Šta je | Tehnologija |
| --- | --- | --- |
| [`web/`](web/CLAUDE.md) | Veb aplikacija | Angular 22, MapLibre GL JS |
| [`api/`](api/CLAUDE.md) | Nalozi, parcele, paketi, naplata, nadzor i mejlovi; šema baze u `api/database/` | Laravel for Go (beta), PostgreSQL 18 sa PostGIS |
| [`contracts/`](contracts/CLAUDE.md) | Ugovor API-ja; iz njega nastaju tipovi za veb, a testovi API-ja proveravaju svaki odgovor | OpenAPI 3.1 |
| [`analysis/`](analysis/CLAUDE.md) | Provera detektora na poznatim promenama; izvor pravila koja koristi API | Python, uv |
| [`infra/`](infra/CLAUDE.md) | Lokalno okruženje | Docker Compose: PostgreSQL, RustFS (S3), TiTiler |
| [`docs/`](docs/) | Plan, arhitektura, odluke, pravni nacrti | |

`ios/`, `android/` (faza 2) i `processing/` (sopstvena obrada snimaka) prave se kad dođe njihova faza.

## Lokalno pokretanje

Potrebni su Docker, `make` i Node (verzija u `web/.nvmrc`). Go se ne instalira; API radi u kontejneru.

Prvi put:

```
make up              # baza, S3, TiTiler
docker compose -f infra/compose.yaml --profile api run --rm api go run . key:generate   # pravi api/.env
make migrate         # šema baze
make municipalities  # granice opština iz OpenStreetMap-a
make places          # naselja, potesi i vrhovi za pretragu mesta
make seed            # probni nalog sa parcelama i upozorenjima
make web-install     # zavisnosti veb aplikacije
```

Svaki sledeći put `make up`, pa u dva terminala:

```
make api             # http://localhost:8000
make web             # http://localhost:4200
```

Probni nalog je `SEED_EMAIL` i `SEED_PASSWORD` iz `infra/.env.example`. Mejlovi se lokalno ne šalju, nego se ispisuju u logu. Sve komande: `make help`.

## Dokumentacija

- [Plan proizvoda](docs/plan-proizvoda.md): servisi i redosled, paketi i cene, faze, tržište, licence i izvori.
- [Arhitektura](docs/arhitektura.md) i [slojevi API-ja](docs/api-arhitektura.md): komponente, domeni, tok podataka, konvencije.
- [Odluke](docs/odluke/README.md): zašto je nešto izabrano.
- [Dizajn jezik](web/DESIGN.md): izgled i ponašanje veb aplikacije.
- [Prvih 5 minuta](docs/prvih-5-minuta.md): tok novog korisnika.
- [Satelitska podloga](docs/satelitska-podloga.md): poređenje izvora i dozvola.
- [Podaci i atribucije](NOTICE.md): izvori podataka i šta mora da se navede.
- [Pravni dokumenti](docs/pravno/README.md): nacrti politike privatnosti i uslova korišćenja, sa otvorenim pitanjima.
- [Dnevnik rada](docs/dnevnik/): šta je urađeno, po danu.
- [Uputstvo za agente](CLAUDE.md): pravila za rad u repou.

## Doprinos i bezbednost

Projekat zasad ne prima spoljne izmene koda; greške i ideje se prijavljuju kroz issue, vidi [CONTRIBUTING.md](CONTRIBUTING.md). Ranjivosti se prijavljuju privatno, vidi [SECURITY.md](SECURITY.md).

## Licenca

Repozitorijum je javno vidljiv, ali nije otvorenog koda: sva prava su zadržana. Vidi [LICENSE](LICENSE).
