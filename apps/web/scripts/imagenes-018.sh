#!/bin/sh
# 018 (T002, research R-01): convierte el escudo y la foto de la plaza a WebP para el portal.
#
# Lee los originales de docs/sdd/018-recursos/ (que NO se cargan en el portal) y escribe en
# apps/web/src/assets/018/:
#   - escudo-huanta.webp: 128 px de alto (el doble de los 64 px que ocupa en la cabecera, nítido en
#     pantallas de alta densidad). El fondo blanco se vuelve transparente SOLO donde toca los bordes
#     (relleno desde el borde con poca tolerancia), así no se borran los blancos internos del escudo.
#     Tope: 20 KB.
#   - plaza-huanta-640.webp, -720.webp y -960.webp: 640, 720 y 960 px de ancho. Tope: 80 KB cada
#     una. La de 720 es la que pide un celular de 360 px con pantalla doble (cierre de la 018: con
#     solo 640 y 960 bajaba la de 960, de 77 KB).
#
# Corre en un contenedor temporal (alpine con imagemagick y libwebp-tools): no agrega dependencias
# al proyecto. Uso, desde la raíz del repositorio:  sh apps/web/scripts/imagenes-018.sh
set -eu

RAIZ=$(cd "$(dirname "$0")/../../.." && (pwd -W 2>/dev/null || pwd))

MSYS_NO_PATHCONV=1 docker run --rm -v "$RAIZ:/repo" -w /repo alpine:3.20 sh -euc '
  apk add --no-cache imagemagick libwebp-tools >/dev/null
  ORIGEN=docs/sdd/018-recursos
  DESTINO=apps/web/src/assets/018
  TMP=$(mktemp -d)
  mkdir -p "$DESTINO"

  # Escudo: un borde blanco de 1 px une los 4 lados, así un solo relleno desde (0,0) llega a todo el
  # fondo que toca los bordes; después se quita ese borde y se reduce.
  magick "$ORIGEN/escudo-huanta.png" -alpha set -bordercolor "#fefefe" -border 1 \
    -fuzz 4% -fill none -draw "color 0,0 floodfill" -shave 1x1 \
    -resize x128 -strip "$TMP/escudo.png"
  cwebp -quiet -q 90 -alpha_q 100 -m 6 "$TMP/escudo.png" -o "$DESTINO/escudo-huanta.webp"

  # Calidad por tamaño: la de 960 baja a 58 para quedar bajo 80,000 bytes (con 72 pesaba 89 KB).
  for PAR in 640:72 720:66 960:58; do
    ANCHO=${PAR%%:*}
    CALIDAD=${PAR##*:}
    magick "$ORIGEN/plaza-huanta.jpg" -resize "${ANCHO}x" -strip "$TMP/plaza-$ANCHO.png"
    cwebp -quiet -q "$CALIDAD" -m 6 "$TMP/plaza-$ANCHO.png" -o "$DESTINO/plaza-huanta-$ANCHO.webp"
  done

  for ARCHIVO in "$DESTINO"/*.webp; do
    echo "$(basename "$ARCHIVO"): $(wc -c < "$ARCHIVO") bytes, $(magick identify -format "%wx%h" "$ARCHIVO")"
  done
  rm -rf "$TMP"
'
