#!/usr/bin/env bash
# Qué hace cada sistema con las horas que en Chile ocurren dos veces o ninguna. Deja resultados.jsonl y, con armar.mjs, los datos de /investigacion/hora.
#   uso: scripts/estudio-hora/medir.sh <carpeta con: npm i luxon dayjs date-fns date-fns-tz>
# Usa node, python3, php y systemd del equipo, y contenedores para lo demás.
set -euo pipefail
cd "$(dirname "$0")"; NODOS=${1:?falta la carpeta con las bibliotecas de npm}
caja() { podman run --rm --network none -m 900m -v "$PWD":/s:ro,z -v /usr/share/zoneinfo:/usr/share/zoneinfo:ro "$@"; }
{
    TZ=America/Santiago node --harmony-temporal --no-warnings javascript.mjs "$NODOS"
    python3 -I hora.py
    php hora.php
    caja docker.io/library/eclipse-temurin:25-jdk-alpine sh -c 'cd /tmp && java /s/Hora.java'
    caja docker.io/library/golang:1.25-alpine sh -c 'cp /s/hora.go /tmp/ && cd /tmp && go run hora.go'
    caja docker.io/library/ruby:3.4-alpine ruby /s/hora.rb
    sh gnu.sh
    sh systemd.sh
    podman run -d --rm --name hora-pg --network none -e POSTGRES_HOST_AUTH_METHOD=trust docker.io/library/postgres:15-alpine >/dev/null
    podman run -d --rm --name hora-maria --network none -e MARIADB_ALLOW_EMPTY_ROOT_PASSWORD=1 -e MARIADB_DATABASE=prueba docker.io/library/mariadb:11.8 >/dev/null
    trap 'podman stop -t 2 hora-pg hora-maria >/dev/null 2>&1' EXIT
    for _ in $(seq 40); do podman logs hora-maria 2>&1 | grep -q "init process done" && podman exec hora-maria mariadb -uroot -e "select 1" >/dev/null 2>&1 && break; sleep 1; done
    podman exec -i hora-pg psql -h /var/run/postgresql -U postgres -At < postgres.sql | tail -1
    podman exec -i hora-maria mariadb -uroot --force -N -B < mariadb.sql 2>maria-error.txt || true
} > resultados.jsonl
grep -q "Incorrect datetime value" maria-error.txt && echo "MariaDB, tal como viene, rechaza las 00:30 del 5 de septiembre"
unlink maria-error.txt
node armar.mjs
