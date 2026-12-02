# Funcionalidad 020: cierre del Sprint 3 (documentación del despliegue y arreglo del primer despliegue)

## Contexto

El sistema ya está **desplegado y funcionando** en `https://164-90-143-165.sslip.io` (2 de diciembre de 2026):

- **Plataforma:** DigitalOcean, un droplet `licencias-huanta` de 2 GB / 1 CPU / 50 GB, en NYC3, con Ubuntu 24.04 LTS. Hay un cortafuegos de DigitalOcean (22, 80, 443 TCP y 443 UDP) y otro `ufw` en el servidor.
- **Componentes desplegados (Docker Compose, `infra/produccion/`):** `caddy` (portal y proxy con HTTPS de Let's Encrypt, TLS 1.3 y HTTP/3), `api-a` y `api-b` (dos réplicas NestJS), `pgbouncer`, `postgres` 16, `redis` 7 y `mailpit` (buzón de demostración de la 019, perfil `demostracion`). Solo se publican los puertos 80 y 443.
- **Imágenes:** en GHCR (`ghcr.io/yeymyloson18/licencias-huanta-api` y `-portal`).
- **CD (GitHub Actions):** construye las imágenes, las publica, copia `infra/produccion` por SSH y ejecuta `desplegar.sh` (migraciones, una réplica a la vez, prueba de humo y vuelta atrás). La corrida en verde es https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/46956857828 ("OK: sha-4b8bcf7 desplegada y sana").
- **Salud pública:** `GET /api/v1/salud` → `{"estado":"OK","baseDeDatos":"OK","cache":"OK","version":"1.0.0"}`.
- **Modo de la defensa:** `IDENTIFICACION_MODO=demostracion` y el buzón de demostración en `/buzon/` (protegido con usuario y clave). Los usuarios de demostración se crearon con `sembrar-demostracion.js`.

**Hallazgo del primer despliegue:** la primera corrida del CD (https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/46944928904) falló porque `desplegar.sh` levanta `api-a` con `up -d --no-deps`, y en un servidor vacío `redis` y `pgbouncer` nunca se encendían; tampoco había versión anterior a la cual volver. Se resolvió a mano con `docker compose --profile demostracion up -d`, y la segunda corrida salió en verde.

## Qué se pide

1. **Arreglar el primer despliegue en `infra/produccion/desplegar.sh`.** Antes de actualizar las réplicas, que se aseguren arriba y sanos los servicios de base (`postgres`, `pgbouncer`, `redis`) con `up -d` sin `--no-deps` solo para ellos. Si no hay versión anterior (primer despliegue), el mensaje debe decirlo con claridad. El comportamiento de los despliegues siguientes no cambia. Agrega su prueba (por ejemplo en la comprobación estática o en `verificar-local.sh`, si existe) y que el job `infra-produccion` siga en verde.
2. **Documentación del Sprint 3** en una carpeta nueva `docs/09-sprint-3/`, con un `README.md` que responda los 4 entregables del curso:
   - **Proyecto integrado y desplegado:** la URL pública, cómo entrar (portal, `/buzon/`, Swagger en `/api/docs` si `DOCS_API` está encendido) y el flujo funcional de punta a punta que se demuestra.
   - **Plataforma de despliegue:** el proveedor y el servicio (DigitalOcean Droplet), el tamaño, la región y el sistema operativo; la tabla de los 7 componentes desplegados con su imagen, su función, su límite de memoria y si publica puertos; y la justificación (ADR del despliegue que ya exista y el costo).
   - **Documentación técnica actualizada:** la arquitectura implementada, los **diagramas C4 actualizados** y el procedimiento de integración y despliegue (CI con sus checks, CD con sus pasos, secretos, `.env` del servidor sin valores y vuelta atrás), enlazando a `docs/07-despliegue/guia-vps.md`.
   - **Repositorio Git actualizado:** el mapa de dónde está el código, la documentación, la configuración (`infra/`) y los scripts (`desplegar.sh`, `respaldo.sh`, `restaurar.sh`, `verificar-puertos.sh`, `sembrar-demostracion.js`) para reproducir la solución.
   - **Evidencias:** las dos corridas del CD (la fallida, con su causa y su arreglo, y la verde), la respuesta de `/api/v1/salud` y la lista de contenedores sanos.
3. **Diagramas C4:** actualiza `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` con los contenedores reales de producción (Caddy, 2 réplicas, PgBouncer, PostgreSQL, Redis, Mailpit de demostración, proveedor de IA) y agrega un **diagrama de despliegue** (C4 deployment) con el droplet, Docker Compose, GHCR, GitHub Actions y el navegador del usuario, en Mermaid como los demás.
4. **`docs/07-despliegue/resultados.md`:** anota el resultado real del despliegue (fecha, versión, corridas del CD y salud). Deja marcados como pendientes lo que todavía no se midió en el servidor (k6 contra el servidor, testssl y verificar-puertos), sin inventar cifras.
5. **README principal:** una sección corta "Sistema en línea" con la URL y un enlace a `docs/09-sprint-3/README.md`.
6. **Sin cambios** en la API, el portal, el contrato ni la base de datos.

## Forma de trabajo

Rama `020-cierre-sprint3`, Spec Kit abreviado (specify, plan, tasks e implement), un commit por fase y sin push hasta que la usuaria lo apruebe. Ningún secreto ni valor del `.env` del servidor va en la documentación.
