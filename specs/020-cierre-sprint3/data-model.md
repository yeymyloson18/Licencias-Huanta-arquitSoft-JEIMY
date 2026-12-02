# Modelo de datos: Cierre del Sprint 3

**Sin cambios en la base de datos**: no hay tablas, migraciones ni cambios en `packages/contracts`.
Este documento describe el estado que maneja el script de despliegue y las evidencias de la
documentación.

## Estado del despliegue (`desplegar.sh`)

| Dato | Dónde vive | Valores | Regla |
| --- | --- | --- | --- |
| `VERSION` | `.env` del servidor | `sha-<7 hex>` o vacía/ausente | Vacía o ausente = **primer despliegue** (FR-003). Con los códigos 2 y 4 vuelve a la anterior. |
| `.version-anterior` | `infra/produccion/` en el servidor | la versión anterior o una línea vacía | Se escribe al inicio y está en `.gitignore` (research R-06). |
| Servicios de base | Compose | `postgres`, `pgbouncer`, `redis` | Deben estar `healthy` antes de las migraciones (FR-001). |
| Perfil de demostración | `COMPOSE_PROFILES` del `.env` | contiene `demostracion` o no | Igual que en la 019 (FR-005). |

### Transiciones

```text
inicio ──(ANTERIOR vacía)──► primer despliegue ─┐
inicio ──(ANTERIOR = sha-x)─► despliegue siguiente ─┤
                                                    ▼
                      fijar VERSION ► pull ► asegurar base
                                                 │ no sana ──► VERSION=ANTERIOR, salida 4
                                                 ▼
                                           migraciones
                                                 │ falla ──► VERSION=ANTERIOR, salida 2
                                                 ▼
                              buzón (si perfil) ► api-a ► api-b ► caddy ► humo
                                                 │ ok ──► salida 0
                                                 ▼ falla
                          ANTERIOR vacía ──► salida 3 ("primer despliegue: no hay versión anterior…")
                          ANTERIOR = sha-x ─► VERSION=sha-x, repetir buzón…humo
                                                 │ ok ──► salida 1
                                                 └ falla ► salida 3
```

## Evidencia (documentación)

| Campo | Ejemplo | Regla |
| --- | --- | --- |
| Tipo | corrida del CD, salud o contenedores | — |
| Fuente | enlace a la corrida, o la fecha y hora UTC de la consulta | Obligatoria (FR-012, SC-007). |
| Contenido | el mensaje de la corrida, el JSON de salud o servicio y estado | Sin variables, credenciales ni datos personales (FR-018). |
| Estado | confirmado o "por confirmar en el servidor" | Lo no medido no lleva cifras (FR-015). |

## Componente desplegado (tabla del README del Sprint 3)

| Campo | Fuente |
| --- | --- |
| Servicio | clave del servicio en `infra/produccion/docker-compose.yml` |
| Imagen | `image:` (con `<versión>` para las imágenes propias de GHCR) |
| Función | comentario del compose y documentación de la 007 y la 019 |
| Límite de memoria | `deploy.resources.limits.memory` |
| Puertos publicados | `ports:` (solo `caddy`) |
