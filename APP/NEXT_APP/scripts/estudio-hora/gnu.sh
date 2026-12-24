#!/bin/sh
# date(1) de GNU coreutils. Una hora que no existe la rechaza.
r=$(date -u -d 'TZ="America/Santiago" 2027-04-03 23:30' +%Y-%m-%dT%H:%MZ)
i=$(date -u -d 'TZ="America/Santiago" 2027-09-05 00:30' +%Y-%m-%dT%H:%MZ 2>/dev/null || echo "error: fecha inválida")
h=$(date -u -d 'TZ="America/Santiago" 2027-04-03 23:30 1 hour' +%Y-%m-%dT%H:%MZ)
echo "{\"quien\":\"GNU date\",\"repetida\":\"$r\",\"inexistente\":\"$i\",\"hora\":\"$h\"}"
