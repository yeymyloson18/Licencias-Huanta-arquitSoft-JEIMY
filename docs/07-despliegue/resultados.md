# Resultados de las mediciones (007)

Dirección pública: **https://164-90-143-165.sslip.io** (droplet `164.90.143.165`, 2 GB, Ubuntu 24.04).

Las mediciones contra la dirección pública se ejecutan cuando el sistema esté desplegado (tareas
**[servidor]** T027, T034 y T038). Hasta entonces, cada tabla queda con "pendiente". Copie aquí la
salida de cada herramienta y un resumen en el README.

## Despliegue real (020)

El informe completo del Sprint 3 está en [`docs/09-sprint-3/README.md`](../09-sprint-3/README.md).

| Dato | Resultado | Fuente |
| --- | --- | --- |
| Fecha | 2026-12-02 | Corridas del CD |
| Versión desplegada | `sha-4b8bcf7` (API `1.0.0`) | Corrida en verde y `/api/v1/salud` |
| Primera corrida del CD | ❌ Falló: en el servidor vacío `pgbouncer` y `redis` no se encendían (`up -d --no-deps` de las réplicas) y no había versión anterior. Se resolvió a mano ese día; el arreglo definitivo es de la 020 (`desplegar.sh` asegura los servicios de base y sale con 4 si uno no queda sano) | [46944928904](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/46944928904) |
| Segunda corrida del CD | ✅ `OK: sha-4b8bcf7 desplegada y sana` | [46956857828](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/46956857828) |
| Salud pública | HTTP 200, certificado válido: `{"estado":"OK","baseDeDatos":"OK","cache":"OK","version":"1.0.0"}` | `curl https://164-90-143-165.sslip.io/api/v1/salud`, 2026-12-02 20:50:30 UTC |
| Contenedores | Los 7 `healthy`: `api-a`, `api-b`, `caddy`, `mailpit`, `pgbouncer`, `postgres` y `redis` | `docker compose ps` en el servidor, tomado por la usuaria el 2026-12-02 |
| Memoria en uso | Unos 192 MiB en total, frente a 1,600 MB de límites (1,856 MB desde que Caddy subió a 384 MB); el detalle por servicio está en el [informe del Sprint 3](../09-sprint-3/README.md#componentes-desplegados) | `docker stats --no-stream` en el servidor, 2026-12-02 |

### Pendiente de medir en el servidor

Estas mediciones todavía **no se hicieron contra el servidor**. Sus tablas, más abajo, siguen en
"pendiente" y no llevan cifras estimadas.

| Medición | Cómo se corre |
| --- | --- |
| Carga con k6 contra el servidor (EQ-01 y EQ-02) | Flujo `k6.yml` (Actions → k6 → Run workflow), con 1 y 2 réplicas |
| TLS y cabeceras con testssl | Flujo `calidad-produccion.yml`, job `tls` |
| Puertos expuestos desde fuera | `sh infra/produccion/verificar-puertos.sh 164.90.143.165`, desde la computadora de la usuaria |

## Puertos expuestos (SC-006)

Comando, desde la computadora de la usuaria (Git Bash):

```bash
sh infra/produccion/verificar-puertos.sh 164.90.143.165
```

| Puerto | Esperado | Resultado |
| --- | --- | --- |
| 22 (SSH) | abierto | pendiente |
| 80 (HTTP → HTTPS) | abierto | pendiente |
| 443 (HTTPS) | abierto | pendiente |
| 3000 (API) | cerrado | pendiente |
| 5432 (PostgreSQL) | cerrado | pendiente |
| 6379 (Redis) | cerrado | pendiente |
| 6432 (PgBouncer) | cerrado | pendiente |
| 1025 y 8025 (buzón de demostración, 019) | cerrado | pendiente |

## TLS y cabeceras (SC-010, flujo `calidad-produccion.yml`, job `tls`)

| Comprobación | Esperado | Resultado |
| --- | --- | --- |
| Protocolos ofrecidos | Solo TLS 1.3 | pendiente |
| Certificado | Válido (Let's Encrypt), para `164-90-143-165.sslip.io` | pendiente |
| HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy | Presentes | pendiente |

## Escaneo OWASP ZAP baseline (SC-010, job `zap`)

| Riesgo | Esperado | Resultado |
| --- | --- | --- |
| Alto | 0 | pendiente |
| Medio | 0 | pendiente |
| Bajo / informativo | Revisados y justificados | pendiente |

## Lighthouse móvil, accesibilidad (SC-011, job `lighthouse`)

| Pantalla | Esperado | Resultado |
| --- | --- | --- |
| `/` (inicio) | ≥ 90 | pendiente |
| `/asistente` | ≥ 90 | pendiente |
| `/consulta` | ≥ 90 | pendiente |
| `/verificar/<código>` | ≥ 90 | pendiente |

## Carga con k6 desde un runner de GitHub (SC-007 y SC-008, flujo `k6.yml`)

| Escenario | Réplicas | Usuarios | p95 | Errores | Peticiones/s | Meta |
| --- | --- | --- | --- | --- | --- | --- |
| `eq01-100` (catálogo) | 2 | 100 | pendiente | pendiente | pendiente | p95 ≤ 2 s, < 1 % |
| `eq01-1000` (catálogo) | 2 | 1,000 | pendiente | pendiente | pendiente | p95 ≤ 2 s, < 1 % |
| `eq02-picos` | 1 | 100 → 1,000 | pendiente | pendiente | pendiente | se compara |
| `eq02-picos` | 2 | 100 → 1,000 | pendiente | pendiente | pendiente | p95 ≤ 3 s, < 1 % |

Límite conocido: el droplet tiene 2 GB y 1 procesador. Si con 2 réplicas no sube el número de
peticiones por segundo, se anota aquí. En ese caso, el beneficio medible de la segunda réplica es que el
servicio sigue atendiendo cuando una cae, y que se actualiza sin cortes (SC-008).

## Caída de una réplica (SC-009)

```bash
cd ~/licencias && docker compose stop api-a
for i in $(seq 1 20); do curl -s -o /dev/null -w '%{http_code}\n' https://164-90-143-165.sslip.io/api/v1/salud; done
docker compose start api-a
```

Esperado: 20 de 20 respuestas `200`. Resultado: pendiente.

## Respaldo y restauración (FR-026)

Salida de `./restaurar.sh ~/respaldos/<último>.dump` en el servidor: pendiente.

## Pruebas automáticas (sin servidor)

| Prueba | Dónde corre | Estado |
| --- | --- | --- |
| Tablero y reporte (integración, 20 casos) | Local y job `pruebas` del CI | ✅ En verde en local |
| Matriz de permisos y privacidad de la 007 | Job `pruebas` del CI | Escritas; se ejecutan en el CI (la base local estaba detenida para liberar memoria) |
| E2E de las rutas A y B (celular y escritorio) | Flujo `e2e.yml` | Escritos; se ejecutan en el CI |
| `revisar-migraciones.sh` | Local | ✅ Probado con una migración de ejemplo |

## Buzón de demostración (019)

Mediciones del 2026-12-02 con la producción levantada **en local** (`DOMINIO=localhost`, imágenes
construidas desde la rama, `.env` de prueba con valores ficticios). En el servidor quedan pendientes
hasta el despliegue del Sprint 3.

| Comprobación | Herramienta | Resultado |
| --- | --- | --- |
| Compose válido con y sin el perfil `demostracion`; mailpit solo con el perfil; solo Caddy publica puertos; el hash del `.env` llega intacto; `caddy validate` con y sin credenciales | `sh infra/produccion/verificar-buzon.sh` (también el job `infra-produccion` del CI) | ✅ 10 de 10 |
| `/buzon/` 401 sin credenciales y con credenciales equivocadas, 200 con las correctas; cabeceras propias (CSP, `SAMEORIGIN`, `noindex`, `no-store`, sin COEP); el portal y la API con las 9 cabeceras de siempre; `/api/docs/` con su CSP; solo Caddy publica puertos; aviso una vez por réplica; un código llega al buzón; con el buzón apagado, 401/502 sin cuerpo y el código falla (503) sin datos internos ni personales | `sh infra/produccion/verificar-buzon.sh --levantar` | ✅ 56 de 56 |
| CSP de la interfaz del buzón y del portal, WebSocket del buzón, mensaje abierto con el código | Playwright (Chromium headless) sobre `--levantar --dejar` | ✅ Sin violaciones de CSP ni errores en la consola |
| Verificación de identidad del administrado con el código leído del buzón | Playwright | ✅ 0.2 s (automatizado) |
| Ingreso del personal con clave y el código leído del buzón | Playwright | ✅ 1.0 s (automatizado; luego pide cambiar la clave, como todo administrador nuevo) |
| `desplegar.sh` con el perfil (levanta mailpit) y sin él (no lo crea) | `desplegar.sh` contra el proyecto de prueba | ✅ Los dos casos, desplegada y sana |
| Tiempo de una persona en la defensa (SC-005, menos de 2 minutos por flujo) | A mano, en el servidor | pendiente |

Antes de la 019, el bloque global de cabeceras de Caddy pisaba la CSP propia de `/api/docs`
(research R-05 de la 019). Desde la 019, Swagger recibe la suya.

