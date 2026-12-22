# Arhitektura (tehnički vodič)

Ovo je radni dokument za developere i agente. Zašto je nešto izabrano piše u `docs/odluke/`, a šta proizvod radi i kojim redom u `docs/plan-proizvoda.md`.

**Stanje 22. 12. 2026.** Dokument opisuje i delove koji još ne postoje. U kodu su `web/`, `api/`, PostgreSQL i poziv ka Sentinel Hub-u (Statistical API). RustFS i TiTiler se dižu lokalno, ali ih kod još ne koristi. `ios/`, `android/` i `processing/` nisu napravljeni, kao ni domeni `notifications`, `reports`, `imagery` i `organizations`.

## Komponente

```mermaid
flowchart LR
  subgraph Klijenti
    WEB[web/ Angular]
    IOS[ios/ SwiftUI]
    AND[android/ Compose]
  end
  subgraph Server["infra/compose.yaml"]
    API[api/ Laravel Go :8000]
    PG[(postgres :5432<br/>PostGIS, pgmq, pg_cron)]
    S3[(RustFS S3 :9000)]
    TT[TiTiler :8081]
    PROC[processing/ Python]
  end
  SH[Copernicus Sentinel Hub]
  WEB & IOS & AND -->|REST, contracts/openapi.yaml| API
  WEB & IOS & AND -->|pločice| TT
  API --> PG & S3
  API --> SH
  PG -. pgmq .-> PROC
  PROC -.-> PG & S3
  TT --> S3
```

| Komponenta | Port lokalno | Vlasnik koda |
| --- | --- | --- |
| PostgreSQL | 5432 | `api/database/` (šema), `infra/postgres/` (image) |
| RustFS (S3) | 9000 API, 9001 konzola | `infra/` |
| TiTiler | 8081 | `infra/` |
| API | 8000 | `api/` |
| Veb (dev) | 4200 | `web/` |

## Domeni

Domeni su zajednički rečnik: isti naziv pojma u bazi, u `openapi.yaml` (tag) i u klijentima. Kako se kod deli unutar foldera određuje standard tog foldera (vidi "Standardi po folderu").

| Domen | Odgovornost | Glavni pojmovi | Faza |
| --- | --- | --- | --- |
| `identity` | Nalog, prijava, sesije, uređaji | user, session, device | 1 |
| `billing` | Paketi, pretplate (veb procesor, App Store, Google Play), prava (koliko parcela, koji moduli, koliko često) | plan, subscription, entitlement | 1 |
| `parcels` | Parcele i grupe, crtanje, uvoz KML/GeoJSON, deljenje | parcel, parcel_group, parcel_share | 1 |
| `observations` | Satelitski podaci po parceli: scene, vremenske serije indeksa, sličice | scene, observation, thumbnail | 1 |
| `alerts` | Otkrivanje promene, pragovi, životni ciklus upozorenja | alert, detector, threshold | 1 |
| `notifications` | Kanali (e-pošta, push), tihi sati, slanje | notification, channel, preference | 1 (e-pošta), 2 (push) |
| `reports` | PDF izveštaji, otisak (hash) za dokaz | report | 1 osnovni, 2 hash |
| `imagery` | Snimci visoke rezolucije, adapteri provajdera, porudžbine | imagery_order, provider | 2 |
| `organizations` | Firme i opštine, članovi, panel promena | organization, membership | 3 |

Pravila između domena:

1. Domen čita tuđe podatke samo preko javnih funkcija ili servisa tog domena, ne direktno iz njegovih tabela (u bazi je dozvoljen JOIN, ali ga piše vlasnik podataka kao SQL funkciju ili pogled).
2. `alerts` ne zna za `notifications`: upozorenje se upiše, a `notifications` reaguje na događaj `alert.created`. Dok je mejl jedini kanal, domen `notifications` ne postoji i mejl u red stavlja sam `alerts`; pravilo važi od drugog kanala.
3. `billing` je jedini izvor istine za prava; ostali domeni pitaju `billing` ("sme li ovaj korisnik još jednu parcelu?").
4. Novi servis (požar, šteta, InSAR) je novi detektor u `alerts` i, po potrebi, novi izvor u `observations`; ne pravi novi domen.

## Tok podataka (faza 1)

1. Korisnik nacrta ili učita parcelu → `parcels` je upiše, a okidač u bazi čisti geometriju i računa površinu i mesto.
2. Nova parcela (ili nova granica) odmah ide u red. Ostale svakog sata stavlja raspored, kad su im merenja starija od intervala iz paketa: 3 dana, a u besplatnom 7.
3. Radnik pozove Sentinel Hub Statistical API za granicu parcele i upiše merenja u `observations`. Optika se meri uvek, a radar kad ga paket daje.
4. Detektor u `alerts` (Go, [odluka 0013](odluke/0013-detektor-u-go.md)) poredi merenja sa istim dobom prethodnih godina. Prvi sumnjiv snimak je tiha moguća promena, a potvrđen niz je upozorenje ([odluka 0017](odluke/0017-upozorenje-u-dva-nivoa.md)). Promena od pre dodavanja parcele vidi se samo uz pregled parcele ([odluka 0018](odluke/0018-ranije-promene-i-pregled-parcele.md)).
5. Za novo potvrđeno upozorenje vlasniku stiže mejl, kroz red.

Nadzor je isključen dok se ne postavi `MONITORING_ENABLED=true`, a staje kad potrošnja dostigne mesečnu granicu (`api/CLAUDE.md`). Sličice, push i tihi sati dolaze kasnije.

## Standardi po folderu

Svaki folder sledi standard svog ekosistema i ima svoj `CLAUDE.md` sa detaljima, alatima i komandama.

| Folder | Standard | Alati |
| --- | --- | --- |
| `web/` | [Angular style guide](https://angular.dev/style-guide), organizacija po funkcionalnostima (feature folderi) | Angular CLI, Prettier, ESLint, Vitest |
| `analysis/` | Python paket po [PyPA src layout](https://packaging.python.org/en/latest/discussions/src-layout-vs-flat-layout/), PEP 8 kroz ruff | uv, ruff, pytest |
| `contracts/` | OpenAPI 3.1 | Redocly CLI (lint) |
| `infra/` | [Compose specifikacija](https://compose-spec.io/) | Docker Compose |
| `api/` | Struktura koju generiše Laravel Go (`laravel new`), uz domenske pakete, `sources/` i `platform/`; detalji u [api-arhitektura.md](api-arhitektura.md). Šema baze je čist SQL u `api/database/`, pravila u `api/database/CLAUDE.md` | `go run .` u kontejneru, `go test`, `gofmt`, `go vet` |
| `ios/` (faza 2) | [Swift API Design Guidelines](https://www.swift.org/documentation/api-design-guidelines/), SwiftUI, Swift Package moduli po funkcionalnostima | Xcode, Swift Testing, SwiftLint |
| `android/` (faza 2) | [Android app architecture](https://developer.android.com/topic/architecture) i [modularizacija](https://developer.android.com/topic/modularization) (`:core:*`, `:feature:*`) | Gradle (Kotlin DSL), ktlint, JUnit |
| `processing/` (kasnije) | Isto kao `analysis/` | uv, ruff, pytest |

## Konvencije

### Baza

- PostgreSQL 18, jedna šema `public` za podatke aplikacije; proširenja žive u svojim šemama (`pgmq`, `cron`).
- Tabele u množini, mala slova, `snake_case`, sa prefiksom domena gde naziv nije jasan sam po sebi (`parcels`, `parcel_groups`, `alert_detectors`).
- Primarni ključ: `id bigint generated always as identity`. ID koji izlazi u API: kolona `public_id uuid not null default uuidv7() unique`. Interni `id` se nikad ne vraća klijentu.
- Vreme: `timestamptz`, kolone `created_at`, `updated_at`.
- Geometrija: `geometry(MultiPolygon, 4326)` za parcele; površina se računa preko `geography`.
- Indeks na svakom stranom ključu; GiST indeks na svakoj geometriji.
- Prostorna i analitička logika je u SQL funkcijama u `api/database/functions/`; API ih poziva, ne prepisuje.

### API

- REST, JSON, verzija u putanji: `/v1/...`. Ugovor je `contracts/openapi.yaml` (OpenAPI 3.1).
- Resursi se identifikuju preko `public_id` (UUIDv7).
- Geometrija ulazi i izlazi kao GeoJSON (RFC 7946, WGS84).
- Greške po RFC 9457 (`application/problem+json`).
- Stranice preko kursora (`?cursor=...&limit=...`), ne preko `offset`.
- Prijava: kratkotrajni pristupni token + token za osvežavanje koji se menja pri svakoj upotrebi. Mobilne aplikacije ih dobijaju u telu odgovora, a veb samo kao `HttpOnly` kolačiće ([odluka 0009](odluke/0009-prijava.md)).

### Redovi poslova

Poslovi API-ja idu kroz Laravel red sa `database` drajverom (tabela `jobs`), a ne kroz pgmq ([odluka 0010](odluke/0010-red-poslova.md)).

Danas su svi poslovi u podrazumevanom redu: nadzor parcele (`observations.monitor-parcel`), link za novu lozinku i mejlovi. Kad budu tražili različit prioritet, dele se ovako:

| Red | Ko piše | Ko čita |
| --- | --- | --- |
| `observations` | Laravel raspoređivač, API | API radnik |
| `notifications` | `alerts` | API radnik |
| `reports` | API | API radnik |

Svaki posao mora da podnese da se izvrši dva puta (idempotentno), jer ga red ponavlja posle greške. pgmq ostaje za razmenu sa Python obradom (`processing/`), kad ona nastane; tada poruka ima polja `type`, `version` i `payload`.

### Okruženja i konfiguracija

- Sva konfiguracija kroz promenljive okruženja; primer u `infra/.env.example`.
- Lokalno sve servise diže `make up`, osim Angular-a (`make web`) i mobilnih aplikacija (Xcode, Android Studio).
- Image-i se grade za `linux/arm64` i `linux/amd64`.
