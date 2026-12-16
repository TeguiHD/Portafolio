#!/usr/bin/env bash
# Corre un comando con tope de memoria: una compilación sin tope puede dejar sin RAM al PC.
#
#   jaula.sh <comando…>          en el PC, dentro de un scope de systemd con MemoryMax
#   jaula.sh emsdk <comando…>    dentro de la imagen de compilación (podman, con su propio tope de memoria y CPU),
#                                con infra/juegos montado en la misma ruta y el usuario del dueño
#
# JAULA_MEMORIA cambia el tope (por omisión 3000M). Los contenedores de podman no heredan el scope de systemd,
# por eso llevan el tope en --memory.
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=versiones.env
source "$AQUI/versiones.env"
MEMORIA=${JAULA_MEMORIA:-3000M}

if [ "${1:-}" != emsdk ]; then
  exec systemd-run --user --scope -q -p MemoryMax="$MEMORIA" -p MemorySwapMax=0 -- nice -n 15 "$@"
fi
shift

IMAGEN="localhost/juegos-emsdk:$EMSDK_VERSION"
if ! podman image exists "$IMAGEN"; then
  "$AQUI/descargar.sh" openttd >/dev/null
  CONTEXTO="$AQUI/.trabajo/imagen"
  rm -rf "$CONTEXTO"; mkdir -p "$CONTEXTO"
  cp "$AQUI/emsdk/Containerfile" "$CONTEXTO/"
  cp "$AQUI/.trabajo/fuentes/openttd/codigo/openttd-$OPENTTD_VERSION/os/emscripten/ports/liblzma.py" "$CONTEXTO/"
  podman build -q --memory "$MEMORIA" --build-arg EMSDK_VERSION="$EMSDK_VERSION" -t "$IMAGEN" "$CONTEXTO" >/dev/null
fi

exec nice -n 15 podman run --rm --init \
  --memory "$MEMORIA" --memory-swap "$MEMORIA" --cpus 3 \
  --userns keep-id --user "$(id -u):$(id -g)" \
  -e HOME=/tmp -e EM_CACHE=/tmp/em-cache \
  -v "$AQUI:$AQUI:z" -v "$AQUI/.trabajo/em-cache:/tmp/em-cache:z" \
  -w "$PWD" "$IMAGEN" "$@"
