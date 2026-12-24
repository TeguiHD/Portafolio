#!/bin/sh
# Un temporizador diario: qué día corre y qué día se lo salta.
u() { LC_ALL=C systemd-analyze calendar "$1 America/Santiago" --base-time="$2" | sed -n 's/.*(in UTC): [A-Za-z]* \([0-9-]*\) \([0-9:]*\):00 UTC/\1T\2Z/p' | head -1; }
echo "{\"quien\":\"systemd, temporizador\",\"repetida\":\"$(u '*-*-* 23:30' '2027-04-03 12:00')\",\"inexistente\":\"$(u '*-*-* 00:30' '2027-09-04 12:00')\"}"
