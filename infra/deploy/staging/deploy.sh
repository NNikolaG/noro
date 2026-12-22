#!/usr/bin/env bash
# Objavi poslednji commit sa origin/main na staging: make staging
# Gradi ovde, a serveru šalje gotove image-e, jer je njegova memorija zauzeta.
set -euo pipefail

SERVER=${STAGING_SERVER:?Postavi STAGING_SERVER, npr. ubuntu@1.2.3.4}
REPO=$(git rev-parse --show-toplevel)
URL=https://github.com/NNikolaG/noro.git

git -C "$REPO" fetch -q origin main
TAG=$(git -C "$REPO" rev-parse --short=12 origin/main)
SRC=$(mktemp -d)
trap 'rm -rf "$SRC"' EXIT
# Samo ono što je na main-u, bez nedovršenih izmena iz radnog foldera.
git -C "$REPO" archive origin/main api web infra/postgres | tar -x -C "$SRC"

pids=()
for image in api:api web:web postgres:infra/postgres; do
  docker build -q --platform linux/arm64 -t "noro-${image%%:*}:$TAG" "$SRC/${image#*:}" & pids+=($!)
done
for pid in "${pids[@]}"; do wait "$pid"; done

docker save "noro-api:$TAG" "noro-web:$TAG" "noro-postgres:$TAG" | gzip -1 | ssh "$SERVER" 'gunzip | docker load'

ssh "$SERVER" "TAG=$TAG URL=$URL bash -s" <<'REMOTE'
set -euo pipefail
[ -d ~/noro ] || git clone -q "$URL" ~/noro
cd ~/noro && git fetch -q origin main && git checkout -q --detach origin/main
cd infra/deploy/staging
if [ ! -f .env ]; then
  umask 077
  gate=$(openssl rand -hex 8)
  hash=$(docker run --rm "noro-web:$TAG" caddy hash-password --plaintext "$gate")
  sed -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" \
      -e "s|^APP_KEY=.*|APP_KEY=base64:$(openssl rand -base64 32)|" \
      -e "s|^GATE_HASH=.*|GATE_HASH='$hash'|" .env.example > .env
  printf 'korisnik: noro\nlozinka: %s\n' "$gate" > ~/noro-pristup.txt
fi
export IMAGE_TAG=$TAG
docker compose up -d --wait postgres
docker compose run --rm api migrate --force
docker compose up -d --wait --remove-orphans
# caddy ne prati izmene fajla sam.
docker compose exec -T web caddy reload --config /etc/caddy/Caddyfile
docker compose ps --format 'table {{.Name}}\t{{.Status}}'
REMOTE
