#!/usr/bin/env bash
# Objavi poslednji commit sa origin/main na staging: make staging
# Gradi ovde, a serveru šalje gotove image-e, jer je njegova memorija zauzeta.
set -euo pipefail

SERVER=${STAGING_SERVER:?Postavi STAGING_SERVER, npr. ubuntu@1.2.3.4}
REPO=$(git rev-parse --show-toplevel)
URL=https://github.com/NNikolaG/noro.git

git -C "$REPO" fetch -q origin main
# Oznaka image-a je sadržaj njegovog foldera, pa se gradi i šalje samo ono što se promenilo.
tag() { git -C "$REPO" rev-parse --short=12 "origin/main:$1"; }
API_TAG=$(tag api) WEB_TAG=$(tag web) POSTGRES_TAG=$(tag infra/postgres)

SRC=$(mktemp -d)
trap 'rm -rf "$SRC"' EXIT
# Samo ono što je na main-u, bez nedovršenih izmena iz radnog foldera.
git -C "$REPO" archive origin/main api web infra/postgres | tar -x -C "$SRC"

missing=()
for image in "noro-api:$API_TAG api" "noro-web:$WEB_TAG web" "noro-postgres:$POSTGRES_TAG infra/postgres"; do
  read -r name folder <<<"$image"
  ssh -n "$SERVER" docker image inspect "$name" >/dev/null 2>&1 && continue
  docker build -q --platform linux/arm64 -t "$name" "$SRC/$folder"
  missing+=("$name")
done
if [ ${#missing[@]} -gt 0 ]; then
  docker save "${missing[@]}" | gzip -1 | ssh "$SERVER" 'gunzip | docker load'
fi

ssh "$SERVER" "API_TAG=$API_TAG WEB_TAG=$WEB_TAG POSTGRES_TAG=$POSTGRES_TAG URL=$URL bash -s" <<'REMOTE'
set -euo pipefail
[ -d ~/noro ] || git clone -q "$URL" ~/noro
cd ~/noro && git fetch -q origin main && git checkout -q --detach origin/main
cd infra/deploy/staging
if [ ! -f .env ]; then
  umask 077
  gate=$(openssl rand -hex 8)
  hash=$(docker run --rm "noro-web:$WEB_TAG" caddy hash-password --plaintext "$gate")
  sed -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" \
      -e "s|^APP_KEY=.*|APP_KEY=base64:$(openssl rand -base64 32)|" \
      -e "s|^GATE_HASH=.*|GATE_HASH='$hash'|" .env.example > .env
  printf 'korisnik: noro\nlozinka: %s\n' "$gate" > ~/noro-pristup.txt
fi
export API_TAG WEB_TAG POSTGRES_TAG
docker compose up -d --wait postgres
./backup.sh </dev/null
# Bez </dev/null bi komanda pročitala ostatak ove skripte.
docker compose run --rm -T api migrate --force </dev/null
docker compose up -d --wait --remove-orphans
# caddy ne prati izmene fajla sam.
docker compose exec -T web caddy reload --config /etc/caddy/Caddyfile </dev/null
# Noćna kopija u 02:30 UTC; ostali redovi crontab-a ostaju.
job='30 2 * * * ~/noro/infra/deploy/staging/backup.sh >> ~/noro-backups/backup.log 2>&1'
{ crontab -l 2>/dev/null | grep -vF 'noro/infra/deploy/staging/backup.sh' || true; echo "$job"; } | crontab -
docker compose ps --format 'table {{.Name}}\t{{.Status}}'
REMOTE
