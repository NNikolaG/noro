# api/: Noro API (Laravel for Go)

Samo API, bez frontenda. Veb klijent je u `../web`, a mobilni u `../ios` i `../android`; svi rade preko ugovora `../contracts/openapi.yaml`. Slojevi, domeni i izvori podataka: `../docs/api-arhitektura.md`.

## Pokretanje (iz korena repoa, sve u Dockeru)

```
make up          # baza, S3, TiTiler
make migrate     # migracije iz database/migrations (SQL u sql/)
make api         # API na http://localhost:8000, radnik reda i raspored (rute pod /v1; /v1/health proverava i bazu, /up samo proces)
make api-test    # go test ./...
make api-image   # produkcijski image (Dockerfile) za arm64 i amd64
make release     # produkcijski image lokalno: http://localhost:8090 i radnik
```

Na Mac ne instaliraš ni Go ni Laravel CLI. Komande okvira idu kroz kontejner, npr. `docker compose -f infra/compose.yaml --profile api run --rm api go run . route:list`.

Granice opština (mesto parcele) iz OpenStreetMap-a, jednom po okruženju i kad se granice promene; traje oko minut, a kad je javni Overpass preopterećen, prelazi na drugi server:

```
make municipalities
make places          # posle opština: naselja, potesi i vrhovi za pretragu mesta (GET /v1/places)
```

Probni nalog sa parcelama i upozorenjima na stvarnim mestima (požar kod Kraljeva, gubici šume, lažne uzbune), za lokalnu proveru ekrana. Nalog je `SEED_EMAIL`/`SEED_PASSWORD` iz `infra/.env` (primer u `.env.example`); komanda ga pravi ako ne postoji, a njegove parcele uvek zamenjuje. Za drugi postojeći nalog: `dev:sample-parcels --email=... --fresh`.

```
make seed
```

Administracija (`/v1/admin/*`) ima zasebne dozvole za pregled statistike, korisnika, pretplata i dnevnika pristupa. Novi nalog ima ulogu `user` bez dozvola. Za odjavu svih uređaja običnog korisnika potrebne su dozvole `sessions.revoke` i `users.read`. Samo `superadmin` može odjaviti privilegovani nalog i menjati ulogu, dozvole ili suspenziju. Tuđe promene se ne prepisuju (`expected`, odgovor 409). Nije dozvoljeno upravljanje sopstvenim pristupom kroz panel. Poslednji aktivni superadministrator mora ostati aktivan.

Prvog superadministratora dodeli iz konzole. Za opoziv upotrebi `--role=user`. Prava se daju samo nalozima sa potvrđenim emailom. Svaka izmena prava ili suspenzije odjavljuje sve uređaje tog naloga. Dnevnik `admin_access_logs` beleži preglede i promene pristupa sa prethodnim i novim pravima.

```
docker compose -f infra/compose.yaml --profile api run --rm api go run . admin:role --email=... --role=superadmin
```

Paket mimo naplate u aplikaciji (faktura, poklon, probni korisnik), odluka `../docs/odluke/0012-paketi-kao-podaci.md`:

```
docker compose -f infra/compose.yaml --profile api run --rm api go run . billing:grant --email=... --plan=cuvar --until=2027-12-31
```

Zemlje i regioni koje pratimo su podaci u tabeli `coverage_areas` (odluka `../docs/odluke/0019-oblast-kao-podatak.md`). Dodavanje i izmena, a `--off` isključuje:

```
docker compose -f infra/compose.yaml --profile api run --rm api go run . coverage:set --code=hu --name=Mađarska --bounds=16.1,45.7,22.9,48.6
```

Pretplate iz izvora naplate (veb procesor, App Store, Google Play; odluka `../docs/odluke/0015-naplata-po-platformi-ista-pretplata.md`) upisuje samo `billing.Record`, sa događajem svedenim na isti oblik. Paket nalazi po šifri proizvoda iz tabele `plan_products`. Šifre se razlikuju po okruženju (Paddle sandbox i live), pa se u svakom okruženju upisuju komandom: `billing:product --source=paddle --plan=cuvar --product=pri_...`. Nepoznata šifra je greška, a ponovljen ili stariji događaj ne menja ništa.

Veb naplata je Paddle (odluka `../docs/odluke/0016-paddle-za-veb.md`). Webhook-ovi stižu na `POST /v1/webhooks/paddle`; adapter `sources/paddle` proverava potpis tajnom `PADDLE_WEBHOOK_SECRET` iz `api/.env` (bez nje API odbija svako obaveštenje) i događaj svodi na `billing.Notification`, a `billing.Receive` ga čuva u `billing_events` i primenjuje jednom. Pretplata se vezuje za nalog po `custom_data.user_id` (javni ID naloga) iz checkout-a. Obaveštenje koje nije primenjeno ima razlog u `billing_events.error`.

Nadzor parcela sa satelita (odluka `../docs/odluke/0013-detektor-u-go.md`) je isključen dok se u `api/.env` ne postavi `MONITORING_ENABLED=true`, uz `CDSE_CLIENT_ID` i `CDSE_CLIENT_SECRET` (isti OAuth klijent kao u `analysis/`). Nova parcela tada ide u red odmah posle čuvanja (`jobs.StartMonitoring`, najviše tri na sat po nalogu), a raspored svakog sata stavlja u red parcele kojima su merenja starija od intervala iz paketa vlasnika (`plans.monitoring_interval_days`; radar se meri samo uz `plans.radar`, odluka `../docs/odluke/0012-paketi-kao-podaci.md`; za probni rad samo naloge iz `MONITORING_ONLY_EMAILS`). Radnik preuzima merenja (nova parcela od 1. januara pre dve godine), pokreće detektor i šalje mejl za novo potvrđeno upozorenje. Nepotvrđen niz sumnjivih snimaka je tiha moguća promena (`alerts.status = candidate`, odluka `../docs/odluke/0017-upozorenje-u-dva-nivoa.md`). Promena od pre dodavanja parcele je `earlier`, bez mejla, i vidi se samo uz pregled parcele (`parcel_checks`, odluka `../docs/odluke/0018-ranije-promene-i-pregled-parcele.md`). Potrošnja je u tabeli `source_usage`; kad dostigne `CDSE_MONTHLY_REQUESTS` ili `CDSE_MONTHLY_PU`, nadzor čeka sledeći mesec.

## Pravila za ovaj folder

1. Šema baze se menja samo kroz SQL fajlove u `database/migrations/sql/`. Pravila i razlozi: `database/CLAUDE.md`. Pre rada na bazi pročitaj ga.
2. Rute su pod `/v1` (`APIPrefix` u `bootstrap/app.go`). Nova ruta prvo ide u `../contracts/openapi.yaml`.
3. Frontend iz šablona (Inertia, React, Vite) je uklonjen i ne vraća se.
4. Prijava je naša, ne okvirova (`identity/`, odluka `../docs/odluke/0009-prijava.md`): `auth.Attempt`, `Login` i `Logout` rade samo uz sesije. Zaštićene rute idu kroz `authenticate` u `routes/`, a korisnika daje `r.User[models.User]()`, sesiju `identity.CurrentSession(r)`.
5. Parcele i upozorenja su domeni `parcels/` i `alerts/`. Granica stiže kao `geo.Input` (validacija okvira veže objekte u strukture), proverava je `parcels.GeometryRule`, a čisti baza (okidač `parcels_before_write`). Površinu, sredinu i ograničen nadzor računa baza. Liste se sortiraju po `public_id`, nikad po `id`, jer kursor nosi vrednosti sortiranja; straničenje je u `platform/page`.
6. Greške su RFC 9457 `problem+json` (`platform/problem`), poruke validacije su na srpskom: svako pravilo dobija `.Message(...)`.
7. Svaki odgovor u testovima prolazi kroz proveru ugovora (`tests/contract.go`, uključena u `tests.New`). Kad test padne sa „ne odgovara ugovoru”, ispravi API ili, ako je ugovor zastareo, prvo ugovor. Ugovor je u kontejner montiran kao `/contracts`.
8. API okvira se ne pogađa: dokumentacija instalirane verzije je u modulu `go.laravel.com` (`go list -m -f '{{.Dir}}/docs' go.laravel.com`), a uputstva su u `.agents/skills/`.

Konvencije okvira (raspored, handleri, testovi) su u `AGENTS.md`, na engleskom, onako kako ih okvir isporučuje.

@AGENTS.md
