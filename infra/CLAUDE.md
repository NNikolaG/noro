# infra/: Docker i deploy

Standard: [Compose specifikacija](https://compose-spec.io/). Komande se pokreću iz korena repoa preko `Makefile`-a.

| Servis | Image | Port | Napomena |
| --- | --- | --- | --- |
| `postgres` | `postgres/Dockerfile` (PostgreSQL 18 + PostGIS + pgmq + pg_cron) | 5432 | Polazi od višearhitekturnog `postgres:18`, jer `postgis/postgis` postoji samo za amd64 |
| `api` | `golang:1.27-bookworm` (kod iz `../api`) | 8000 | Profil `api`; `make api`, `make migrate`, `make api-test` |
| `worker` | `golang:1.27-bookworm` (kod iz `../api`) | - | Profil `api`; radnik reda (`queue:work`), diže ga `make api` |
| `scheduler` | `golang:1.27-bookworm` (kod iz `../api`) | - | Profil `api`; raspored zadataka (`schedule:work`, `api/commands/schedule.go`), diže ga `make api` |
| `api-release`, `worker-release`, `scheduler-release` | `../api/Dockerfile` (produkcijski image) | 8090 | Profil `release`; `make release` gradi image, pravi bazu `noro_release` ako je nema, pokreće migracije, API, radnika i raspored. Posebna baza drži red poslova i podatke odvojeno od razvoja. Image nema shell, pa je healthcheck u obliku `CMD` |
| `s3` | `rustfs/rustfs` | 9000, konzola 9001 | Vidi `docs/odluke/0007-rustfs.md` |
| `titiler` | `ghcr.io/developmentseed/titiler` | 8081 | Pločice iz COG-a sa S3 |

Pravila:

1. Svaki image ima zaključanu verziju (bez `latest`).
2. Image-i moraju da rade na `linux/arm64` i `linux/amd64`.
3. Podešavanja samo kroz promenljive okruženja; primer je `.env.example`, a pravi `.env` ne ide u git.
4. Svaki servis ima healthcheck. Servisi od kojih zavise ostali ulaze u `make up`; `api`, `worker` i `scheduler` se u razvoju pokreću posebno (`make api`), u prvom planu, da bi se video njegov log.
5. `deploy/staging/` je staging na https://noro.store-forge.rs: `STAGING_SERVER=ubuntu@adresa make staging` objavljuje ono što je na `origin/main`. Server deli memoriju sa drugim programom, pa se na njemu ništa ne gradi, a svaki servis ima `mem_limit`. Tajne su samo u `.env` na serveru. RustFS i TiTiler tamo ne rade jer ih aplikacija još ne koristi. Kopije baze (`backup.sh`) prave se svake noći i pre svake objave, u `~/noro-backups` na istom serveru, 14 dana; van servera još ne idu.
