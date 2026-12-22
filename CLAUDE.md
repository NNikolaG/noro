# Noro: uputstvo za agente

Noro prati parcele iz satelita i javlja vlasniku kad se na njima nešto promeni (seča, krčenje, požar). Proizvod i redosled rada: `docs/plan-proizvoda.md`. Tehnička arhitektura, domeni i pravila: `docs/arhitektura.md`; slojevi API-ja i izvori podataka: `docs/api-arhitektura.md`. Donete odluke: `docs/odluke/`. Trenutno stanje: `README.md`; dnevnik rada: `docs/dnevnik/`.

Pre rada u nekom folderu pročitaj njegov `CLAUDE.md`. Svaki folder je zaseban projekat sa svojim alatima.

## Mapa repoa

| Folder | Šta je | Status |
| --- | --- | --- |
| `analysis/` | Provera detektora na poznatim promenama (Python, uv) | Faza 0 završena; ostaje izvor pravila detektora (`docs/odluke/0013-detektor-u-go.md`) |
| `web/` | Angular 22 veb aplikacija; izgled u `web/DESIGN.md` | Aktivno: nalog, parcele, upozorenja, paket i administracija rade |
| `infra/` | Docker Compose: PostgreSQL (PostGIS, pgmq, pg_cron), RustFS (S3), TiTiler | Radi lokalno; server i objava još ne postoje |
| `contracts/` | `openapi.yaml`, ugovor API-ja za sve klijente | Aktivno; testovi API-ja proveravaju svaki odgovor |
| `api/` | Laravel for Go API (samo API, rute pod `/v1`) i šema baze (`api/database/`) | Aktivno: sve rute iz ugovora rade; nadzor sa satelita je podrazumevano isključen |

Folderi `ios/` i `android/` (faza 2) i `processing/` (sopstvena obrada) još ne postoje. Prave se kad dođe njihova faza, po standardu iz `docs/arhitektura.md`, deo "Standardi po folderu".

## Pravila za sve

1. **Granice foldera.** Folderi ne uvoze kod jedni od drugih. Razgovaraju samo preko HTTP API-ja (`contracts/openapi.yaml`) i baze (šema u `api/database/`).
2. **Ugovor prvo.** Nova ili izmenjena ruta API-ja počinje izmenom `contracts/openapi.yaml`, pa tek onda kod u `api/` i klijentima.
3. **Šema samo kroz `api/database/migrations/sql/`.** Čist SQL koji pokreće Laravel (`docs/odluke/0008-laravel-migracije.md`). Niko ne menja bazu ručno, niti graditeljem šeme okvira za naše tabele.
4. **Jezik.** Kod, identifikatori, tabele, kolone i rute su na engleskom. Dokumentacija, `CLAUDE.md` fajlovi, commit poruke i tekst koji vidi korisnik su na srpskom (latinica).
5. **Svaki folder po standardu svog ekosistema.** Angular po Angular style guide-u, Python po uv i ruff konvencijama, SQL po pravilima iz `api/database/CLAUDE.md`. Ne prenosi navike iz jednog foldera u drugi. Domeni iz `docs/arhitektura.md` su zajednički rečnik (isti nazivi pojmova), a kako se kod deli unutar foldera određuje standard tog foldera.
6. **Tajne.** Ništa iz `.env` ne ide u git; primeri idu u `.env.example`.
7. **Javni repo.** Repo je javno vidljiv, ali nije otvorenog koda (`LICENSE`). Ne commituj podatke korisnika, ključeve ni kupljene snimke.
8. **Commit.** Mali commitovi, poruka na srpskom u imperativu ("Dodaj ...", "Ispravi ..."). Promene koje vide korisnici beleže se u `CHANGELOG.md`.
9. **Testovi.** Test se piše samo za logiku koja može da se pokvari i čiji bi kvar korisnik osetio. Ne testira se da se nešto napravilo, puki tekst, klase i atributi, sitne pomoćne funkcije ni ono za šta odgovaraju okvir, pregledač ili biblioteka. Ako test ne bi pao na stvarnoj grešci, ne pišemo ga.

## Komande (iz korena)

```
make up        # baza, S3, TiTiler
make migrate   # primeni migracije iz api/database/migrations
make psql      # konzola baze
make municipalities  # granice opština iz OpenStreetMap-a (mesto parcele)
make places    # naselja, potesi i vrhovi za pretragu mesta (posle municipalities)
make seed      # probni nalog (infra/.env) sa parcelama i upozorenjima
make api       # API na http://localhost:8000
make api-test  # testovi API-ja
make release   # produkcijski image API-ja lokalno (http://localhost:8090)
make web       # Angular dev server na http://localhost:4200
make down      # zaustavi sve
```
