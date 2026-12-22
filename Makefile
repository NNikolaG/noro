COMPOSE = docker compose -f infra/compose.yaml --env-file $(if $(wildcard infra/.env),infra/.env,infra/.env.example)

.PHONY: help up down logs migrate migrate-fresh migrate-new seed municipalities places psql api api-image release staging api-test web web-install web-build

help:            ## Spisak komandi
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

up:              ## Podigni bazu, S3 i TiTiler
	$(COMPOSE) up -d --build --wait postgres s3 titiler

down:            ## Zaustavi sve servise
	$(COMPOSE) --profile api --profile release down

logs:            ## Prati logove
	$(COMPOSE) logs -f

migrate:         ## Primeni migracije iz api/database/migrations
	$(COMPOSE) --profile api run --rm api go run . migrate

migrate-fresh:   ## Obriši lokalnu bazu i primeni sve migracije ispočetka
	$(COMPOSE) --profile api run --rm api go run . migrate:fresh

seed:            ## Probni nalog (SEED_EMAIL iz infra/.env) sa parcelama i upozorenjima; briše njegove parcele
	$(COMPOSE) --profile api run --rm api go run . dev:sample-parcels --fresh

municipalities:  ## Granice opština iz OpenStreetMap-a (mesto parcele); oko minut
	$(COMPOSE) --profile api run --rm api go run . municipalities:import

places:          ## Naselja iz OpenStreetMap-a (pretraga mesta), posle municipalities
	$(COMPOSE) --profile api run --rm api go run . places:import

migrate-new:     ## Nova SQL migracija: make migrate-new name=create_parcels
	@test -n "$(name)" || (echo "Upotreba: make migrate-new name=create_parcels"; exit 1)
	@f=api/database/migrations/sql/$$(date -u +%Y_%m_%d_%H%M%S)_$(name).sql; touch $$f; echo $$f

psql:            ## Konzola baze
	$(COMPOSE) exec postgres psql -U noro -d noro

api:             ## API (http://localhost:8000), radnik reda i raspored u kontejnerima
	$(COMPOSE) --profile api up api worker scheduler

api-image:       ## Izgradi produkcijski image API-ja za linux/arm64 i linux/amd64
	docker buildx build --platform linux/arm64 -f api/Dockerfile api
	docker buildx build --platform linux/amd64 -f api/Dockerfile api

release:         ## Pokreni produkcijski image (API na http://localhost:8090 i radnik) uz migracije
	$(COMPOSE) --profile release build api-release
	$(COMPOSE) up -d --wait postgres
	printf '%s\n' "select 'create database noro_release' where not exists (select from pg_database where datname = 'noro_release')\\gexec" \
	  | $(COMPOSE) exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'
	$(COMPOSE) --profile release run --rm api-release migrate --force
	$(COMPOSE) --profile release up -d --wait api-release worker-release scheduler-release

staging:         ## Objavi origin/main na staging (STAGING_SERVER=ubuntu@adresa)
	infra/deploy/staging/deploy.sh

api-test:        ## Testovi API-ja (go test) u kontejneru
	$(COMPOSE) --profile api run --rm api go test ./...

web-install:     ## Instaliraj zavisnosti veb aplikacije
	cd web && npm ci

web:             ## Angular dev server (http://localhost:4200)
	cd web && npm start

web-build:       ## Produkcijski build veb aplikacije
	cd web && npm run build
