# Resultados de las mediciones (007)

Dirección pública: **https://licenciashuanta.lol** desde el 2026-12-09, detrás de Cloudflare (droplet
`164.90.143.165`, 2 GB, Ubuntu 24.04). Las mediciones anteriores a esa fecha se hicieron con
`https://164-90-143-165.sslip.io`.

Las mediciones contra la dirección pública (tareas **[servidor]** T027, T034 y T038) se hicieron el
2026-12-08, salvo las que dicen "pendiente". No hay cifras estimadas: cada resultado enlaza su
corrida de GitHub Actions.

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

### Mediciones contra el servidor (2026-12-08)

TLS, ZAP, Lighthouse y k6 se midieron contra la dirección pública el 2026-12-08 (tablas de abajo).
Siguen pendientes, porque se hacen desde la computadora de la usuaria o dentro del servidor: los
puertos expuestos, la caída de una réplica y la restauración de un respaldo.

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
| Protocolos ofrecidos | Solo TLS 1.3 | ✅ SSLv2, SSLv3, TLS 1, 1.1 y 1.2 no ofrecidos; TLS 1.3 ofrecido |
| Certificado | Válido (Let's Encrypt), para `164-90-143-165.sslip.io` | ✅ testssl conectó y lo validó |
| HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy | Presentes | ✅ HSTS 365 días, `X-Frame-Options: DENY`, `nosniff`, CSP `default-src 'self'`, `Permissions-Policy`, `Referrer-Policy: no-referrer`; el servidor no anuncia su nombre ni versión |

Corrida [48129240002](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48129240002), job `tls`, 2026-12-08.

## Escaneo OWASP ZAP baseline (SC-010, job `zap`)

| Riesgo | Esperado | Resultado |
| --- | --- | --- |
| Alto | 0 | ✅ 0 |
| Medio | 0 | ✅ 0 |
| Bajo / informativo | Revisados y justificados | 4 avisos, 64 reglas aprobadas. Revisión de `Cache-Control` y "contenido almacenable" (x3 y x7): esperados, porque el portal estático y el catálogo público se guardan en caché a propósito (ver [cache.md](../08-sprint-2/cache.md)); "comentarios sospechosos" (x1): ZAP encontró una palabra como "debug" o "todo" en un comentario de un archivo servido; las reglas de datos personales (PII) y de secretos pasaron; "aplicación web moderna" (x3): solo informa que es una SPA |

Corrida [48129240002](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48129240002), job `zap`, 2026-12-08.

## Lighthouse móvil, accesibilidad (SC-011, job `lighthouse`)

| Pantalla | Esperado (accesibilidad) | Accesibilidad | Rendimiento | Buenas prácticas | SEO | FCP | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` (inicio) | ≥ 90 | ✅ 100 | 81 | 96 | 92 | 1.7 s | 2.0 s | 0 |
| `/asistente` | ≥ 90 | ✅ 100 | 99 | 96 | 92 | 1.7 s | 1.7 s | 0 |
| `/consulta` | ≥ 90 | ✅ 100 | 99 | 96 | 92 | 1.7 s | 1.7 s | 0 |
| `/verificar/<código>` | ≥ 90 | No medido (necesita el código de una licencia de demostración) | | | | | | |

Corrida [48144077990](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48144077990), una corrida por pantalla, móvil 360×740, 2026-12-08. El
rendimiento de la portada (81) sale de una sola corrida desde internet y es menor que en el compose
aislado de la 015; su LCP (2.0 s) es la imagen principal de la portada. Mejorarlo queda como
pendiente opcional.

## Carga con k6 desde un runner de GitHub (SC-007 y SC-008, flujo `k6.yml`)

| Escenario | Réplicas | Usuarios | Peticiones | p95 | Errores | Peticiones/s | Meta | Estado | Corrida |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `eq01-100` (catálogo) | 2 | 100 | 7,894 | 51 ms | 0 % | 52 | p95 ≤ 2 s, < 1 % | ✅ cumple | [48129612985](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48129612985) |
| `eq01-1000` (catálogo), antes del arreglo | 2 | 1,000 | 80,821 | 2.1 s | **6.77 %** | 380 | p95 ≤ 2 s, < 1 % | ❌ no cumple | [48130259289](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48130259289) |
| `eq01-1000` (catálogo), después del arreglo | 2 | 1,000 | 84,848 | **1.94 s** | **0 %** | 399 | p95 ≤ 2 s, < 1 % | ✅ cumple | [48142396119](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48142396119) |
| `eq01-1000` (catálogo) | 1 | 1,000 | 79,333 | 3.99 s | 0 % | 373 | se compara | p95 2 veces mayor que con 2 réplicas | [48143230159](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48143230159) |
| `eq02-picos` | 2 | 100 → 1,000 | 88,738 | 1.2 s | 0 % | 252 | p95 ≤ 3 s, < 1 % | ✅ cumple | [48131149715](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48131149715) |

**Cuello de botella encontrado y corregido** (mismo método que nginx en el Sprint 2: medir,
diagnosticar, corregir y volver a medir):

- **Síntoma**: con 1,000 usuarios constantes y 2 réplicas, durante unos 2 minutos el puerto 443
  rechazó conexiones (`connection refused` y `unexpected EOF` en k6): 6.77 % de errores.
- **Diagnóstico**: `docker compose ps` en el servidor mostró que solo **Caddy** se había reiniciado
  ("Up 37 minutes" frente a 5 y 6 días del resto); `free -m` mostró 1,245 MB disponibles. Caddy, que
  termina el TLS de todas las conexiones, llegó a su límite de **128 MB**, el sistema lo detuvo y
  `restart: unless-stopped` lo levantó. La API, PostgreSQL y Redis no fallaron.
- **Corrección**: límite de Caddy de 128 a **384 MB** en
  [`infra/produccion/docker-compose.yml`](../../infra/produccion/docker-compose.yml) (PR #53),
  desplegado por el CD.
- **Resultado**: la misma prueba pasó a **0 % de errores y p95 1.94 s**.

**1 réplica frente a 2** (EQ-02, escalabilidad): con la misma carga, 2 réplicas bajan el p95 de
3.99 s a 1.94 s (la mitad) y atienden 7 % más peticiones por segundo. El servidor tiene un solo
procesador, así que la segunda réplica no duplica la capacidad, pero reparte la espera y mantiene
el servicio si una cae. El escenario `eq02-picos` con 1 réplica no se midió; la comparación se hizo
con `eq01-1000`, que es más exigente (1,000 usuarios constantes).

Comparación con el CI: en el runner de GitHub (4 procesadores y 15 GiB) el mismo sistema atendió
2,000 usuarios con p95 de 4 ms y 0 % de errores ([carga-2000-final.txt](../08-sprint-2/evidencias/carga-2000-final.txt)).
En el droplet de 2 GB y 1 procesador el límite práctico está cerca de 1,000 usuarios simultáneos;
para más, se sube el tamaño del droplet o se agregan servidores (ADR-005, sin cambiar el código).


## Dominio, DNS y CDN con Cloudflare (023)

El 2026-12-09 el sistema pasó a `licenciashuanta.lol`, con su DNS delegado a Cloudflare y el proxy
activado (nube naranja).

| Comprobación | Esperado | Resultado |
| --- | --- | --- |
| DNS | Registro `A` del dominio al droplet, con proxy | ✅ `licenciashuanta.lol` → `164.90.143.165`, Proxied |
| TLS entre Cloudflare y el servidor | Full (strict), certificado válido en el origen | ✅ Full (strict); Caddy obtuvo el certificado de Let's Encrypt para el dominio |
| TLS hacia el visitante (testssl) | Solo TLS 1.3, HSTS | ✅ TLS 1.0, 1.1 y 1.2 no ofrecidos; TLS 1.3 ofrecido; HSTS 365 días; `Server: cloudflare` |
| CDN | El segundo pedido de un archivo de `/assets/` sale de Cloudflare | ✅ `/assets/index-BbqxsSrs.js`: primero `cf-cache-status: MISS`, luego **`HIT`** |
| OWASP ZAP baseline | 0 altas y 0 medias | ✅ 0 y 0; 64 reglas aprobadas; los mismos 4 avisos informativos de antes |
| Lighthouse móvil | Accesibilidad ≥ 90 | ✅ 100 en inicio, asistente y consulta; rendimiento 93, 93 y 96 |
| IP real del visitante | La API ve la IP de la persona, no la de Cloudflare | ✅ Caddy confía solo en los rangos de Cloudflare y la API cuenta 2 saltos (PR #57) |

Corrida de ZAP, Lighthouse y testssl: [48454909986](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48454909986). La prueba de la CDN la hizo la usuaria
desde su computadora el 2026-12-09:

```powershell
$h=(Invoke-WebRequest https://licenciashuanta.lol -UseBasicParsing).Content; $a=[regex]::Match($h,'/assets/[^"]+\.js').Value
curl.exe -sI "https://licenciashuanta.lol$a" | findstr /i "server cf-cache-status"   # MISS la primera vez, HIT la segunda
```

Pendiente opcional (paso 8 de `dominio-cloudflare.md`): restringir los puertos 80 y 443 del
cortafuegos de DigitalOcean a los rangos de Cloudflare.

## Réplica de lectura de PostgreSQL (021)

Desplegada por el CD el 2026-12-08 (corrida [48171269894](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/48171269894)): `desplegar.sh` generó la clave, preparó la principal y la réplica quedó sana en 9 s, sin reiniciar la base principal.

| Comprobación | Esperado | Resultado |
| --- | --- | --- |
| Estado del contenedor `postgres-replica` | `healthy` | ✅ `Up 5 minutes (healthy)`, sin puertos publicados |
| `pg_stat_replication` en la principal | `replicador` en `streaming` | ✅ `replicador \| streaming` |
| Atraso de la réplica (`replay_lag`) | Segundos como máximo | ✅ 0.0029 s (2.9 ms) |

Comando, en el servidor, tomado por la usuaria el 2026-12-08:

```bash
cd ~/licencias && docker compose ps postgres-replica && docker compose exec postgres psql -U "$(sed -n 's/^POSTGRES_USER=//p' .env)" -d "$(sed -n 's/^POSTGRES_DB=//p' .env)" -c "SELECT usename, state, replay_lag FROM pg_stat_replication;"
```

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

