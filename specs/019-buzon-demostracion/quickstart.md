# Guía de comprobación: Buzón de demostración protegido en producción (019)

Cómo comprobar que la funcionalidad cumple la especificación. Los detalles están en
[contracts/produccion-buzon.md](contracts/produccion-buzon.md) y [data-model.md](data-model.md).

## Requisitos

- Docker Desktop encendido.
- Node 24 con las dependencias instaladas (`npm ci`).
- Nada de esto usa ni muestra `infra/.env`. El compose de producción en local usa su propio `.env` de
  prueba, con valores ficticios generados por el script.

## 1. Configuración de la API (historia 1)

```sh
cd apps/api && npx jest --selectProjects unit test/unit/compartido/configuracion.spec.ts
```

Lo esperado: en verde, con los casos de [data-model.md](data-model.md):
- en producción, `buzon` sin `BUZON_DEMOSTRACION=si` se rechaza;
- con `si` se acepta, y `avisoBuzonDemostracion` devuelve el texto una vez;
- `simulado` se rechaza siempre;
- en desarrollo y en pruebas nada cambia;
- `BUZON_DEMOSTRACION=quizas` se rechaza y nombra la variable.

## 2. Infraestructura, nivel estático (historias 2 y 3)

```sh
sh infra/produccion/verificar-buzon.sh
```

Lo esperado:
- `docker compose config` es válido con y sin `COMPOSE_PROFILES=demostracion`;
- `caddy validate` está en verde con y sin `BUZON_USUARIO` y `BUZON_CLAVE_HASH`;
- `mailpit` no tiene `ports`;
- solo `caddy` publica puertos.

Lo mismo corre el job `infra-produccion` del CI.

## 3. Infraestructura levantada en local (historia 2, SC-003, SC-004 y SC-006)

```sh
sh infra/produccion/verificar-buzon.sh --levantar
```

Lo que hace:
1. Construye las imágenes de producción.
2. Levanta el compose de producción con `DOMINIO=localhost` en puertos altos y el perfil
   `demostracion`.
3. Comprueba:
   - `GET /buzon/` sin credenciales responde 401;
   - con credenciales malas responde 401;
   - con las correctas responde 200 con las cabeceras del contrato;
   - `/` y `/api/v1/salud` mantienen sus cabeceras de hoy;
   - `docker compose ps` muestra puertos solo en `caddy`;
   - el registro de `api-a` tiene el aviso exactamente una vez.
4. Baja todo.

## 4. Prueba manual en el navegador (SC-005 y research R-06)

1. Con el sistema del paso 3 levantado (`--levantar --dejar`), abrir `https://localhost:<puerto>/`.
2. Pedir un código: entrar como personal, o verificar la identidad para presentar.
3. En otra pestaña, abrir `/buzon/` con el usuario y la clave de prueba que imprime el script.
4. Ver el mensaje con el código, copiarlo y completar el flujo en menos de 2 minutos.
5. Revisar en las herramientas del navegador:
   - no hay violaciones de CSP en `/buzon/`;
   - la vista del mensaje (iframe) se ve;
   - la lista se actualiza sola, porque el WebSocket funciona.

## 5. Guía del servidor

Revisar `docs/07-despliegue/guia-vps.md`:
- **Paso 7**:
  - las líneas nuevas del `.env`, con el hash entre comillas simples;
  - el comando `docker run --rm -it caddy:2.8-alpine caddy hash-password`.
- **Sección nueva**: cómo encender y apagar Swagger (`DOCS_API`).
- **Sección nueva**: cómo apagar el buzón después de la defensa, y la consecuencia de que la API no
  arranque sin un modo de envío válido.

## 6. CI completo

```sh
npm run formato && npm run lint && npm run typecheck && npm test && npm run regla-dependencia && npm run contrato
```

Lo esperado: todo en verde, sin cambios en `docs/06-contrato-api/`, `docs/05-modelo-de-datos/`,
`packages/contracts/` ni en el dominio (`git diff main --stat` de esas carpetas vacío).
