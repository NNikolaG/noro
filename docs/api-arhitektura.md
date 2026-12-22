# API: slojevi, izvori podataka i tok obrade

Projekat za `api/` (Laravel Go). Opšta arhitektura i domeni su u `arhitektura.md`, a ovde je kako je API iznutra složen. Laravel Go je beta (verzija 0.3.0).

**Stanje 22. 12. 2026.** Ovo je ciljni oblik; kod je zasad jednostavniji, a slojevi se dodaju kad zatrebaju:

- Domeni u kodu su `identity`, `billing`, `parcels`, `places`, `observations` i `alerts`. Spoljni izvori su `sources/cdse` (Statistical API, token i kvota zajedno) i `sources/paddle`.
- Domen su obične funkcije nad bazom, u fajlovima po temi (`alerts/evaluate.go`, `observations/fetch.go`), bez `service.go` i `ports.go`. Interfejs prema izvoru je `observations.Provider`, a povezuje ga `services/services.go`.
- `platform/` ima `geo`, `page` i `problem`. S3, STAC katalog, sličice i sirovi odgovori se još ne koriste; mesečnu potrošnju izvora beleži tabela `source_usage`.
- CI i `golangci-lint` nisu podešeni, pa pravilo o zavisnostima za sada čuva pregled koda.

## Princip

Tri pravila drže projekat čistim i kad broj izvora podataka raste:

1. **Domen u sredini, sve ostalo oko njega.** Domen (`parcels`, `observations`, `alerts` ...) zna pravila posla i ne zna za HTTP, Laravel Go handler-e, Sentinel Hub ni procesor plaćanja.
2. **Svaki spoljni izvor je adapter iza interfejsa koji definiše domen.** Domen kaže "treba mi statistika indeksa za poligon u periodu", a adapter zna da je to Sentinel Hub Statistical API sa OAuth tokenom. Novi provajder je novi adapter, bez izmena u domenu.
3. **Zavisnosti idu samo ka unutra.** HTTP, poslovi i komande zovu domen; adapteri implementiraju interfejse domena; domen ne uvozi ništa od toga. Kad bude CI, pravilo proverava `golangci-lint` (depguard).

```mermaid
flowchart TB
  subgraph Ulaz["Ulazni sloj (Laravel Go konvencije)"]
    H[handlers/&lt;domen&gt;<br/>HTTP: validacija, odgovor po OpenAPI]
    J[jobs/<br/>poslovi iz reda]
    C[commands/<br/>CLI i raspored]
    L[listeners/<br/>događaji]
  end
  subgraph Domen["Domenski sloj"]
    D[parcels, observations, alerts,<br/>identity, billing, notifications,<br/>reports, imagery]
    P{{interfejsi: ports.go}}
  end
  subgraph Izlaz["Izlazni sloj"]
    S[sources/&lt;provajder&gt;<br/>Sentinel Hub, STAC, FIRMS, GFW,<br/>SkyWatch, UP42, naplata, APNs, FCM]
    ST[store.go u domenu<br/>SQL i funkcije iz database/functions]
    PL[platform/<br/>S3, GeoJSON tip,<br/>kvote, problem+json]
  end
  W[services/services.go<br/>povezuje adaptere sa interfejsima]
  H & J & C & L --> D
  D --> P
  S -. implementira .-> P
  D --> ST
  ST & S --> PL
  W -. pri pokretanju .-> S & D
```

## Struktura `api/`

Polazi od onoga što pravi `laravel new --go`, uz tri dodatka: domenske pakete, `sources/` i `platform/`.

```
api/
├── main.go                    # laravel.Run(bootstrap.Options())
├── bootstrap/app.go           # rute, drajveri, servisi, middleware, queue konekcije
├── routes/api.go              # /v1/... rute; samo mapiranje na handlers
├── handlers/                  # ULAZ: HTTP
│   ├── parcels/               #   parcels.Index, parcels.Store, parcels.Show ...
│   └── ...                    #   jedan paket po domenu
├── jobs/                      # ULAZ: tanki omotači poslova; logika je u domenu
├── commands/                  # ULAZ: CLI komande i schedule.go
├── listeners/                 # ULAZ: reakcije na događaje (alert.created → notifications)
│
├── parcels/                   # DOMEN, isto za svaki domen:
│   ├── parcels.go             #   tipovi i pravila (Parcel, Area, validacija geometrije)
│   ├── service.go             #   slučajevi upotrebe: Create, Import, Share ...
│   ├── store.go               #   SQL: poziva funkcije iz database/functions/parcels.sql
│   ├── ports.go               #   interfejsi koje domen traži od spolja (ako ih ima)
│   ├── events.go              #   događaji koje domen objavljuje
│   └── middleware.go          #   middleware vezan za domen (npr. vlasništvo nad parcelom)
├── observations/  alerts/  identity/  billing/  notifications/  reports/  imagery/
│
├── sources/                   # IZLAZ: jedan paket po spoljnom sistemu
│   ├── cdse/                  #   OAuth token (keš, obnova) zajednički za sve CDSE servise
│   ├── sentinelhub/           #   Statistical i Process API → observations
│   ├── stac/                  #   CDSE STAC katalog: nove scene → observations
│   ├── firms/                 #   NASA FIRMS požari → observations
│   ├── gfw/                   #   Global Forest Watch upozorenja → observations
│   ├── skywatch/ up42/ skyfi/ #   snimci visoke rezolucije → imagery (faza 2)
│   ├── appstore/ googleplay/  #   obaveštenja prodavnica o pretplatama → billing
│   ├── paddle/                #   webhook-ovi veb naplate → billing (odluka 0016)
│   └── apns/ fcm/             #   push → notifications (faza 2)
├── platform/                  # zajednička tehnika, bez poslovnih pravila
│   ├── geo/                   #   GeoJSON tip (Scanner/Valuer), granice Srbije, validacija
│   ├── storage/               #   S3 (RustFS lokalno), putanje po konvenciji ispod
│   ├── quota/                 #   brojanje i ograničenje poziva po izvoru
│   └── problem/               #   greške po RFC 9457
├── models/                    # Laravel Go modeli, samo za obične tabele gde ORM pomaže (users, sessions)
├── services/services.go       # povezivanje: adapteri → interfejsi domena
└── tests/                     # feature testovi preko HTTP-a; svaki odgovor se proverava protiv ugovora (contract.go)
```

Šta gde ide, ukratko:

| Pitanje | Odgovor |
| --- | --- |
| Nova ruta | `contracts/openapi.yaml` → `npm run api:types` u `web/` → `routes/api.go` → `handlers/<domen>/` → metoda u `<domen>/service.go` |
| Novi izvor podataka | Interfejs u `<domen>/ports.go` (ako ne postoji) → `sources/<izvor>/` → veza u `services/services.go` → test sa snimljenim odgovorima |
| Novi pozadinski posao | Logika u `<domen>/service.go`, omotač u `jobs/`, upis u `jobs.All` |
| Upit nad prostorom | SQL funkcija u `database/functions/<domen>.sql` + SQL migracija, poziv iz `<domen>/store.go` |
| Domen treba podatak drugog domena | Poziva javnu metodu servisa tog domena; nikad njegov `store.go` |

## Sloj po sloj

### Ulazni sloj: `handlers/`, `jobs/`, `commands/`, `listeners/`

- Handler radi samo četiri stvari: pročita i validira zahtev (`r.Validate[T]()`), proveri pravo (middleware domena), pozove servis domena, vrati odgovor. Bez SQL-a i bez poziva ka spoljnim izvorima.
- API ne može tiho da odstupi od ugovora: u testovima svaki odgovor prolazi kroz proveru protiv `contracts/openapi.yaml` (`tests/contract.go`). Ruta, status i telo moraju biti opisani u ugovoru, inače test pada. Tipovi odgovora su obične Go strukture u domenu (`View`), ne generisani kod.
- Posao (`jobs/`) je omotač: učita parametre i pozove metodu domena. Mora da podnese ponovno izvršavanje (idempotentno), jer red garantuje "bar jednom".
- Greške izlaze kao `application/problem+json` preko `platform/problem`.

### Domenski sloj

- Paket po domenu iz `arhitektura.md`. Laravel Go i sam preporučuje paket po funkcionalnosti (npr. `app/billing` sa svojim middleware-om).
- `service.go` dobija zavisnosti kroz konstruktor (store, interfejsi izvora, drugi servisi), pa se testira bez baze i mreže, sa lažnim implementacijama.
- `ports.go` opisuje šta domen traži, rečima domena, ne provajdera. Primer:

```go
// observations/ports.go
type IndexProvider interface {
    // Statistika indeksa (NDVI, NBR, VV/VH) nad poligonom, po snimku, za period.
    Statistics(ctx context.Context, q StatsQuery) ([]Sample, error)
}

type SceneCatalog interface {
    // Nove scene senzora nad oblašću posle zadatog trenutka.
    NewScenes(ctx context.Context, sensor Sensor, area geo.MultiPolygon, since time.Time) ([]Scene, error)
}
```

- `Sample` je normalizovan zapis bez obzira na izvor: parcela, senzor, scena, vreme snimka, indeks, srednja vrednost, percentili, udeo validnih piksela, udeo oblaka. Sve što se računa posle (detektor, grafici, izveštaji) radi samo sa ovim oblikom.

### Izlazni sloj: `sources/`, `store.go`, `platform/`

- Adapter prevodi u oba smera: domen → zahtev provajdera, odgovor provajdera → tipovi domena. Polja provajdera ne izlaze iz adaptera.
- Svaki adapter koristi Laravel Go `httpclient` sa: `BaseURL`, vremenskim ograničenjem, `Retry` sa backoff-om samo za 429 i 5xx, i `quota` brojačem pre poziva.
- CDSE token se dobija jednom i kešira do isteka (`sources/cdse`); CDSE ograničava broj zahteva za token.
- Sirov odgovor važnih izvora (Statistical API, FIRMS, GFW) čuva se u S3 (`raw/`), da bi se istorija mogla ponovo obraditi kad se promeni detektor, bez novog trošenja kvote.
- `store.go` zove SQL funkcije iz `database/functions/` preko `db.Select`/`db.Exec` sa `?` parametrima. Geometrija je `geo.MultiPolygon` (`sql.Scanner` i `driver.Valuer`): API ga vidi kao GeoJSON, u bazu ide kao EWKT, a iz `geometry` kolone se čita direktno. Upis u parcele ipak ide kroz SQL funkciju (`ST_MakeValid`, `ST_Multi`). `db.Select`/`db.Exec` pretvaraju svaki `?` van navodnika u parametar, pa jsonb operator `?` u upitu iz Go-a mora da se piše `??`.

### Povezivanje: `services/services.go`

Jedino mesto koje zna i za domen i za adaptere. Pri pokretanju pravi adaptere iz `.env` i dodeljuje ih poljima tipa interfejs; testovi ta polja zamenjuju lažnim implementacijama (`services.From(ctx).X = fake`).

```go
type Services struct {
    Parcels      *parcels.Service
    Observations *observations.Service
    Alerts       *alerts.Service
    // ...
}

func New(env *config.Env, app *laravel.App) Services {
    token := cdse.NewTokenSource(env.String("CDSE_CLIENT_ID", ""), env.String("CDSE_CLIENT_SECRET", ""))
    quota := quota.NewPostgres()

    obs := observations.NewService(
        observations.NewStore(),
        sentinelhub.New(token, quota), // implementira observations.IndexProvider
        stac.New(token, quota),        // implementira observations.SceneCatalog
    )
    return Services{
        Parcels:      parcels.NewService(parcels.NewStore()),
        Observations: obs,
        Alerts:       alerts.NewService(alerts.NewStore(), obs),
    }
}
```

## Izvori podataka

| Izvor | Šta daje | Domen | Interfejs | Pristup i ograničenja | Faza |
| --- | --- | --- | --- | --- | --- |
| CDSE STAC katalog | Spisak novih Sentinel-1 i Sentinel-2 scena | observations | `SceneCatalog` | CDSE OAuth | 1 |
| CDSE Sentinel Hub Statistical API | Statistika indeksa po parceli i snimku | observations | `IndexProvider` | CDSE OAuth; po dokumentaciji 10.000 zahteva i 10.000 PU mesečno, naš nalog ima po 30.000 (22. 12. 2026); 300 u minuti | 1 |
| CDSE Sentinel Hub Process API | Sličica parcele (PNG ili COG isečak) | observations | `ImageryRenderer` | CDSE OAuth; ista kvota | 1 |
| NASA FIRMS | Aktivni požari (tačke) | observations | `EventSource` | MAP_KEY, besplatan | 1–2 |
| Global Forest Watch | Integrisana upozorenja o krčenju | observations | `EventSource` | API ključ; za proveru i poređenje | 1 |
| Open-Meteo | Vreme za izveštaj o šteti | reports | `WeatherProvider` | Besplatno samo za nekomercijalnu upotrebu; **proveriti** uslove pre faze 2 | 2 |
| SkyWatch, UP42, SkyFi | Pretraga, cena i porudžbina snimka visoke rezolucije | imagery | `ImageryVendor` | Ugovor i licenca po provajderu | 2 |
| Veb procesor plaćanja: Paddle (odluka 0016) | Pretplate, webhook-ovi | billing | `billing.Record` | API ključ, potpis webhook-a | kad dođe naplata |
| App Store Server Notifications V2, App Store Server API | Pretplate iz iOS aplikacije | billing | `billing.Record` | App Store Connect API ključ, JWS potpis | 2 |
| Google Play RTDN, Play Developer API | Pretplate iz Android aplikacije | billing | `billing.Record` | Servisni nalog, Pub/Sub push | 2 |
| E-pošta (Resend ili SES, ugrađeno u Laravel Go) | Slanje upozorenja | notifications | Laravel Go mail | API ključ | 1 |
| APNs, FCM | Push | notifications | `PushSender` | Sertifikat ili ključ | 2 |

Konvencija za S3 (`platform/storage`):

```
raw/<izvor>/<yyyy>/<mm>/<dd>/<id>.json   # sirovi odgovori
thumbs/<parcel_public_id>/<scene_id>.png # sličice
cog/<parcel_public_id>/<scene_id>.tif    # isečci za TiTiler
reports/<report_public_id>.pdf
```

## Tok obrade (cilj)

Danas je to jedan posao po parceli, `MonitorParcel`: preuzme merenja koja nedostaju, pokrene detektor i stavi mejl u red. Stavlja ga raspored svakog sata za parcele kojima je istekao interval iz paketa, a za novu parcelu ili granicu odmah API. Katalog scena (STAC) nije potreban, jer Statistical API vraća samo dane sa snimkom. Dijagram ispod je podela za kasnije, kad bude više izvora.

```mermaid
sequenceDiagram
  participant Cron as Raspored
  participant Obs as observations
  participant STAC as sources/stac
  participant SH as sources/sentinelhub
  participant DB as PostgreSQL
  participant Al as alerts
  participant N as notifications
  Cron->>Obs: posao DiscoverScenes (jednom dnevno)
  Obs->>STAC: NewScenes(S1/S2, obuhvat svih aktivnih parcela, od poslednje provere)
  Obs->>DB: za svaku (parcela × scena) sa pravom na modul: posao FetchStats
  Obs->>SH: Statistics(parcela, scena)
  SH-->>Obs: []Sample
  Obs->>DB: upis u observations (jedinstven ključ: parcela, izvor, scena, indeks)
  Obs->>Al: posao Evaluate(parcela, senzor)
  Al->>DB: merenja parcele → detektor (Go, odluka 0013)
  Al-->>N: događaj alert.created (ako je prag pređen)
  N->>N: e-pošta po podešavanjima i tihim satima
```

- Svaki korak je poseban posao u redu, pa greška jednog izvora ne ruši ostale, a ponovni pokušaj radi samo taj korak.
- Jedinstveni ključ na `observations` čini ponovljen posao bezopasnim.
- `quota` pre svakog poziva proverava mesečnu i minutnu kvotu CDSE-a; kad se približi granici, poslovi se odlažu umesto da padnu.

## Redovi poslova

Poslovi API-ja idu kroz ugrađeni `database` drajver Laravel Go-a: tabela `jobs` u istoj bazi, radnik `queue:work` (servis `worker` u `infra/compose.yaml`), ponovni pokušaji i tabela `failed_jobs` (`queue:failed`, `queue:retry`). Raspored (npr. dnevna provera novih scena) radi Laravel raspoređivač, a ne pg_cron. Odluka i razlozi: [0010](odluke/0010-red-poslova.md).

Danas su svi poslovi u podrazumevanom redu. Nazivi u tabeli su predviđena imena redova (`queue.Options{Queue: ...}`), pa radnik može da ih obrađuje po prioritetu (`--queue=alerts,notifications,observations,reports`). pgmq se koristi tek kad Python obrada (`processing/`) bude razmenjivala poslove sa API-jem.

| Red | Poslovi |
| --- | --- |
| `observations` | DiscoverScenes, FetchStats, FetchThumbnail, FetchEvents |
| `alerts` | Evaluate |
| `notifications` | SendEmail, SendPush |
| `reports` | RenderReport |

## Testovi

| Nivo | Šta | Kako |
| --- | --- | --- |
| Domen | Pravila i slučajevi upotrebe | `go test`, lažne implementacije interfejsa, bez baze i mreže |
| Adapter | Prevođenje zahteva i odgovora provajdera | `httpclienttest` sa snimljenim stvarnim odgovorima u `testdata/`, `PreventStrayRequests()` |
| SQL | Funkcije iz `database/functions/` | Test kopija baze (`laraveltest.RefreshDatabase`), šema iz SQL migracija |
| HTTP | Rute, prava, greške | Laravel Go feature testovi + provera odgovora protiv `openapi.yaml` |

Nijedan test ne zove pravi CDSE, naplatu ni FIRMS; pravi pozivi idu samo kad je nadzor uključen (`MONITORING_ENABLED=true`).

## Šta je probni projekat potvrdio

1. `laravel new --go` u `api/`: kako se uklanja frontend (Inertia, React, Vite), jer je API bez interfejsa. Urađeno.
2. Šema baze: rešeno odlukom [0008](odluke/0008-laravel-migracije.md). Laravel pokreće naše SQL migracije iz `database/migrations/sql/`, a `RefreshDatabase` gradi test bazu sa PostGIS-om i pgmq-om (test `tests/feature/database_test.go`).
3. GeoJSON tip u `platform/geo` kroz `db.Select` i modele. Urađeno: `geo.MultiPolygon` se upisuje kao EWKT, a čita kao hex EWKB (`geometry` kolona) ili GeoJSON (`ST_AsGeoJSON`), pa radi i u modelima i u upitima bez `ST_` omotača (testovi `platform/geo` i `tests/feature/geo_test.go`).
4. Prijava sa tokenima za veb i mobilne aplikacije. Urađeno po [odluci 0009](odluke/0009-prijava.md): paket `identity/`, rute `/v1/auth/*` i `/v1/me*`, testovi tokova u `tests/feature/auth_test.go`. Mejlovi idu kroz red (tačka 5).
5. Red poslova. Rešeno odlukom [0010](odluke/0010-red-poslova.md): ugrađeni `database` drajver umesto sopstvenog pgmq drajvera. Mejlovi prijave idu kroz red, a test `TestThePasswordResetLinkIsSentByTheQueueWorker` provlači posao kroz tabelu `jobs` i radnika.
6. Docker image (`go build`) za `linux/arm64` i `linux/amd64`. Urađeno: `api/Dockerfile` gradi statički binarni fajl (~37 MB image, distroless, korisnik nonroot, bez shell-a) za obe arhitekture bez emulacije (`make api-image`). Isti image je server, radnik (`queue:work`) i migracija (`migrate --force`); zdravlje proverava komanda `app health`. `make release` ga pokreće lokalno sa produkcijskim podešavanjima na portu 8090. U `make up` ne ulazi, jer se u razvoju API pokreće iz koda (`make api`).
7. Provera odgovora protiv ugovora. Urađeno: `tests.New` uključuje opciju `tests.Contract`, koja svaki odgovor u feature testovima proverava protiv `contracts/openapi.yaml` (biblioteka `pb33f/libopenapi-validator`, MIT, podržava OpenAPI 3.1). Ruta koje nema u ugovoru, status koji nije opisan i telo koje ne odgovara šemi obaraju test, uz putanju polja (`$.data[0]: missing property 'area_ha'`). Generisanje Go tipova (oapi-codegen) je odbačeno: provera već hvata svako odstupanje, a generisani tipovi za `oneOf` i `nullable` bi samo udvostručili strukture `View`. Strogi režim biblioteke (prijava polja kojih nema u ugovoru) nije uključen, jer pogrešno prijavljuje mape (`errors`) i sastavljene šeme.

## Pre prve produkcije

1. **Adresa reverse proxy-ja.** API sada ne veruje zaglavlju `X-Forwarded-For`, i to je ispravno dok ga niko ne postavlja. Iza proxy-ja bi `r.IP()` za sve korisnike vratio adresu proxy-ja, pa bi se ograničenja po IP adresi (registracija 10 na sat, zaboravljena lozinka 20 na sat) delila na ceo sajt. Kad bude poznato gde se API hostuje, adresu ili mrežu proxy-ja treba upisati u `Middleware` opciju u `bootstrap/app.go` (`m.Proxies`, dokumentacija okvira: „Trusting proxies"), čitanu iz `.env`.
