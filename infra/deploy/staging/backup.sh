#!/usr/bin/env bash
# Kopija staging baze u ~/noro-backups, čuva se 14 dana. Pokreće je cron svake noći i deploy.sh
# pre migracija. Vraćanje: pg_restore -U noro -d noro --clean --if-exists < fajl
set -euo pipefail
umask 077
dir=~/noro-backups
mkdir -p "$dir"
file=$dir/noro-$(date -u +%Y%m%d-%H%M%S).dump
trap 'rm -f "$file.part"' EXIT
docker exec noro-staging-postgres-1 pg_dump -U noro -Fc noro > "$file.part"
# Nepotpuna kopija ne sme da zameni staru.
docker exec -i noro-staging-postgres-1 pg_restore -l < "$file.part" > /dev/null
mv "$file.part" "$file"
find "$dir" -name 'noro-*.dump' -mtime +14 -delete
echo "$(date -u +%FT%TZ) $(du -h "$file" | cut -f1) $file"
