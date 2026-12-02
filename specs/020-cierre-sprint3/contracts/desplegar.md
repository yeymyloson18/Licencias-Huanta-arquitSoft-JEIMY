# Contrato: `infra/produccion/desplegar.sh` (020)

Uso: `./desplegar.sh <version>`. Las variables de entorno son las de hoy: `ENV_ARCHIVO`,
`COMPOSE_PROJECT_NAME`, `URL_SALUD`, `ESPERA_SANA_S`, `SIN_PULL` y `CURL_INSEGURO`.

## Pasos, en orden

| # | Paso | Comando (sobre `docker compose -p $PROYECTO --env-file $ENV_ARCHIVO`) | Cambia en la 020 |
| --- | --- | --- | --- |
| 1 | Leer la versión anterior y registrarla | — | **Sí**: mensaje de primer despliegue si está vacía |
| 2 | Fijar `VERSION=<nueva>` en el `.env` | — | No |
| 3 | Bajar imágenes (salvo `SIN_PULL=1`) | `pull api-a api-b caddy` | No |
| 4 | **Asegurar los servicios de base** | `up -d postgres pgbouncer redis` (sin `--no-deps`) y `esperar_sana` de cada uno | **Nuevo** |
| 5 | Migraciones | `--profile migrar run --rm migrar` | No |
| 6 | Buzón de demostración, si `COMPOSE_PROFILES` incluye `demostracion` | `--profile demostracion up -d --no-deps mailpit` | No |
| 7 | Réplicas, una a la vez | `up -d --no-deps api-a`, esperar sana; igual con `api-b` | No |
| 8 | Entrada | `up -d --no-deps caddy`, esperar sana | No |
| 9 | Prueba de humo | `curl` a `/api/v1/salud` (10 intentos) | No |
| 10 | Vuelta atrás si fallan los pasos 6 a 9 | volver a fijar la versión anterior y repetir los pasos 6 a 9 | **Sí**: sin versión anterior, no se intenta |

El paso 4 va después del 2 porque el compose exige `VERSION` para leer el archivo (research R-02).

## Mensajes del registro (sin secretos ni datos personales)

| Situación | Mensaje |
| --- | --- |
| Con versión anterior | `versión actual: <anterior>; nueva: <nueva>` (igual que hoy) |
| Sin versión anterior | `primer despliegue: no hay versión anterior; si la versión nueva falla no habrá vuelta atrás` y `nueva: <nueva>` |
| Paso 4 | `asegurando los servicios de base (postgres, pgbouncer, redis)` y `servicios de base sanos` |
| Fallo del paso 4 | `ERROR: <servicio> no quedó sano; no se aplicaron migraciones ni se tocó ninguna réplica` |
| Humo fallido, sin versión anterior | `ERROR: primer despliegue: no hay versión anterior a la cual volver; revise 'docker compose ps' y los registros` |

## Códigos de salida

| Código | Significado | Cambia |
| --- | --- | --- |
| 0 | versión nueva sana | No |
| 1 | falló el humo y se volvió atrás a una versión sana | No |
| 2 | fallaron las migraciones; no se tocó ninguna réplica | No |
| 3 | falló también la vuelta atrás, o no había versión anterior | Mensaje más claro |
| 4 | un servicio de base no quedó sano; no se aplicaron migraciones ni se tocó ninguna réplica | **Nuevo** |

Con los códigos 2 y 4, la `VERSION` del `.env` vuelve a la anterior. En un primer despliegue queda
vacía.

## Comprobación: `infra/produccion/verificar-desplegar.sh`

- Sin Docker ni red: usa dobles de `docker`, `curl` y `sleep` y un `.env` de prueba ficticio.
- Comprueba los 6 casos de research R-05.
- Sale con 1 si alguno falla.
- Corre en el job `infra-produccion` de `ci.yml`, como un paso aparte después de
  `verificar-buzon.sh`.
