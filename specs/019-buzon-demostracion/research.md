# Investigación: Buzón de demostración protegido en producción (019)

Cada decisión indica qué se eligió, por qué y qué otras opciones se evaluaron. Lo que solo se puede
confirmar al ejecutar (CSP exacta, comportamiento de Caddy con variables vacías) queda marcado con
**Comprobar en la implementación**, con la prueba que lo cierra.

## R-01: Cómo entregar el código de un solo uso en la demostración

- **Decisión**: el doble factor se mantiene completo. El código y los avisos van al buzón de
  demostración (Mailpit) dentro del servidor, protegido con usuario y clave en `/buzon/`. Lo eligió
  la usuaria.
- **Por qué**:
  - La API ya sabe enviar al buzón (009, `buzon-pruebas.ts`), así que no cambian el dominio ni el
    contrato.
  - El jurado ve el flujo real: el código se pide, llega por otro canal, vence y tiene intentos
    limitados.
  - El buzón no abre puertos nuevos.
- **Alternativas descartadas**:
  1. **Quitar el doble factor en producción**: rompe ADR-007 y el escenario EQ-04, y la defensa
     mostraría un sistema menos seguro que el especificado.
  2. **Mostrar el código en pantalla o en la respuesta de la API**: cualquiera que pida el código lo
     ve, el segundo factor deja de serlo y habría que cambiar el contrato y el portal.
  3. **SMS con la cuenta de prueba de Twilio**: solo admite plantillas fijas y números verificados.
     No sirve para mandar el código, y agregarlo sería un adaptador nuevo con su secreto.
  4. **Correo real (SMTP de un proveedor)**: necesita cuenta, dominio y SPF/DKIM, y los mensajes
     pueden ir a spam. Además los códigos de prueba saldrían a buzones externos.

## R-02: Activación explícita en la configuración

- **Decisión**: una variable nueva, `BUZON_DEMOSTRACION`, con los valores `si` y `no` y `no` por
  defecto, en el esquema zod de `configuracion.ts`.
  - **Solo en producción**: si es distinta de `si`, `ENVIO_OTP=buzon` y `ENVIO_AVISOS=buzon` se
    rechazan con los mensajes de hoy.
  - **`simulado`** sigue rechazado siempre.
  - **`Configuracion` gana un campo**: `buzonDemostracion: boolean`, que vale `true` solo en
    producción, con `si` y con al menos el código o los avisos en `buzon`.
- **Por qué**: un olvido debe fallar cerrado. El valor de `ENVIO_OTP` solo no basta, porque se
  copia de `.env` de desarrollo sin pensar. La activación separada obliga a decidir.
- **Alternativas**:
  - Un valor nuevo `ENVIO_OTP=buzon-demostracion`: cambia los tipos que usan los módulos y duplica
    la lógica de los adaptadores.
  - Permitir `buzon` en producción sin más: deja abierta la puerta a un despliegue real con códigos en
    claro.

## R-03: Aviso al arrancar, una sola vez y sin datos personales

- **Decisión**: el aviso lo escribe el proveedor de `CONFIGURACION` en `compartido.module.ts`, que
  Nest crea una sola vez por proceso.
  - Una función pura, `avisoBuzonDemostracion(configuracion): string | null`, devuelve el texto fijo
    "buzón de demostración activo: los códigos no se envían por SMS" o `null`.
  - El proveedor la escribe con `Logger('Configuracion').warn`.
  - Cada réplica (api-a y api-b) lo escribe una vez en su registro.
- **Por qué**: es el mismo patrón que el aviso del modo de demostración de la identificación (016,
  `seguridad.module.ts`). La función pura se prueba sin Nest, y el texto fijo no puede llevar datos
  personales.
- **Alternativa**: escribirlo en `main.ts`. Se descarta porque las pruebas de integración no pasan por
  `main.ts` y el aviso quedaría lejos de la regla que lo decide.

## R-04: Mailpit en producción

- **Decisión**: un servicio `mailpit` en `infra/produccion/docker-compose.yml`:
  - `image: axllent/mailpit:v1.33.0`, la misma versión fija del desarrollo;
  - `profiles: ['demostracion']`;
  - sin `ports`, en la red por defecto del proyecto, que es interna;
  - `restart: unless-stopped`;
  - límite de memoria `64m`;
  - variables:
    - `MP_WEBROOT=/buzon/`;
    - `MP_MAX_MESSAGES=200`: al pasarse, Mailpit borra los más antiguos;
    - `MP_DISABLE_VERSION_CHECK=true`: sin peticiones a GitHub desde la interfaz;
  - `tmpfs: /tmp` con tope de tamaño;
  - comprobación de salud con `/mailpit readyz`.
- **Mensajes solo en memoria**: sin `MP_DATABASE`, Mailpit usa una base temporal en el directorio
  temporal del sistema y la borra al salir. Con `/tmp` montado como `tmpfs`, esa base vive en RAM y
  nunca toca el disco ni un volumen.
- **SMTP**: Mailpit escucha en 1025 sin autenticación. Solo lo alcanzan los contenedores del proyecto.
- **Alternativas**:
  - **Mailpit con su propia autenticación** (`MP_UI_AUTH`): la clave quedaría en una variable del
    contenedor y la CSP y las cabeceras no se controlarían en un solo lugar. Se prefiere Caddy, como
    pide la entrada.
  - **Publicar el puerto 8025 con el cortafuegos**: abre un puerto nuevo; lo prohíben la entrada y
    `verificar-puertos.sh`.

## R-05: Ruta `/buzon/` protegida en Caddy

- **Decisión**: un matcher con nombre `@buzon path /buzon /buzon/*` y un bloque `handle @buzon`
  antes de `handle /api/*`.
  - **Acceso**: `basic_auth` con `{$BUZON_USUARIO} {$BUZON_CLAVE_HASH}`. La directiva se llama así
    desde Caddy 2.8, que es la imagen del portal.
  - **Cabeceras**: un `header` propio que reemplaza `Content-Security-Policy` (R-06), pone
    `X-Frame-Options SAMEORIGIN`, `X-Robots-Tag "noindex, nofollow"` y `Cache-Control no-store`, y
    quita `Cross-Origin-Embedder-Policy`.
  - **Proxy**: `reverse_proxy mailpit:8025`, con `header_down -Content-Security-Policy` para que solo
    mande la CSP de Caddy, como ya se hace en `/api/docs`.
- **Variables vacías**:
  - **Problema**: Caddy no acepta `basic_auth` con el usuario o el hash vacíos, y sin el buzón
    configurado se caería todo el portal (FR-013). El valor por defecto de `{$VAR:x}` solo se usa si
    la variable no existe, y Compose siempre la define.
  - **Decisión**: los valores por defecto van en `docker-compose.yml`, en el servicio `caddy`:
    - `BUZON_USUARIO: ${BUZON_USUARIO:-sin-buzon}`;
    - `BUZON_CLAVE_HASH`: por defecto, el hash bcrypt de una clave aleatoria que se genera una vez y
      se descarta. Nadie la conoce, así que sin configurar la ruta siempre responde 401.
  - Los `$` del hash por defecto se escapan como `$$` en Compose.
  - **Comprobar en la implementación**: con `docker compose config` con y sin las variables y con
    `caddy validate` sobre el resultado.
  - **Resultado**: funciona. El hash del `.env`, entre comillas simples, llega intacto al contenedor.
    Hay un detalle: `docker compose config` vuelve a escribir cada `$` como `$$` en su salida, y
    `verificar-buzon.sh` lo deshace antes de comparar.
- **El hash en `.env`**: el hash bcrypt (`$2a$14$...`) tiene `$`. En el `.env` del servidor va entre
  **comillas simples**, para que Compose no lo interpole. La guía lo muestra así.
- **Buzón apagado**: sin credenciales responde 401. Con credenciales, `mailpit` no resuelve y Caddy
  responde 502 sin cuerpo. No se expone nada del buzón ni del servidor.
- **Intentos repetidos**: bcrypt con costo 14 hace lenta cada prueba de clave. No se agrega un límite
  propio; es un supuesto de la especificación.
- **Resultado de la implementación (cabeceras)**: la primera corrida de `--levantar` mostró que
  `/buzon/` recibía la CSP estricta, `X-Frame-Options: DENY` y COEP del bloque global.
  - **Causa**: Caddy aplica al final (`defer`) todo bloque `header` que borra cabeceras. El global
    borra `Server` y `X-Powered-By`, así que pisaba lo que pusiera cualquier ruta.
  - **El mismo problema existía desde la 008 en `/api/docs`**: Swagger recibía la CSP estricta, sin
    estilos en línea, y no la suya.
  - **Decisión**: dividir el bloque global en dos:
    - las cabeceras comunes, en todas las rutas;
    - las estrictas (CSP, `X-Frame-Options` y COEP), con el matcher
      `@estricto not path /buzon /buzon/* /api/docs*`.

    `/buzon` y `/api/docs` ponen las suyas, y todos los bloques llevan `defer` para quedar por encima
    de lo que manden la API o Mailpit.
  - **Resultado**: el portal y la API conservan exactamente las mismas cabeceras (SC-006), y
    `/api/docs` recibe por fin su CSP, con `X-Frame-Options: DENY` y COEP como antes.
  - **Comprobación**: verificar-buzon.sh --levantar comprueba las tres rutas.
- **`/api/docs` redirige** (301) a `/api/docs/`: la comprobación usa la ruta con barra.

## R-06: CSP de la interfaz de Mailpit

- **Decisión inicial**, la mínima que la interfaz necesita:
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`.
- **Por qué cada fuente**:
  - **`frame-src` y `frame-ancestors 'self'`**: Mailpit muestra el HTML del mensaje en un iframe del
    mismo origen. Por eso `X-Frame-Options` pasa a `SAMEORIGIN` solo en esta ruta.
  - **`connect-src 'self'`**: cubre el WebSocket del mismo origen (`wss://`) en los navegadores
    actuales.
  - **`'unsafe-inline'` en estilos**: Mailpit lo usa.
  - **Imágenes remotas**: las de los mensajes quedan bloqueadas, lo que está bien porque no salen
    peticiones a terceros.
- **Comprobar en la implementación**: abrir `/buzon/` en Chrome con el sistema de producción en
  local, ver un mensaje y revisar que la consola no tenga violaciones de CSP. Si alguna fuente sobra o
  falta, se ajusta y se anota aquí.
- **Resultado de la implementación** (2026-12-02): la prueba la hizo Playwright con Chromium
  headless sobre la producción levantada en local (`verificar-buzon.sh --levantar --dejar`):
  - **Sin violaciones de CSP** en `/buzon/` ni en el portal, y sin errores en la consola. El único
    401 es el de `/auth/renovar` al cargar el portal sin sesión, que es lo esperado.
  - **El WebSocket** `/buzon/api/events` se abre y la lista se actualiza sola al llegar el mensaje.
    `connect-src 'self'` basta.
  - **Mensajes de solo texto**: los códigos y los avisos de la API lo son, y Mailpit los muestra en
    la página, sin iframe. `frame-src 'self'` y `frame-ancestors 'self'` quedan para los mensajes
    HTML, que la API no envía.
  - **La CSP no necesitó cambios.**

## R-07: Despliegue con el perfil

- **Decisión**:
  - **En `desplegar.sh`**: lee `COMPOSE_PROFILES` del archivo de variables. Si incluye
    `demostracion`, levanta `mailpit` con `--profile demostracion up -d --no-deps mailpit` antes de
    actualizar las réplicas. Si no, no lo toca.
  - **Primer encendido o encendido manual**: `docker compose up -d` respeta `COMPOSE_PROFILES` del
    `.env` del proyecto.
  - **Sin `depends_on` de la API hacia `mailpit`**: Compose falla si un servicio depende de otro de
    un perfil apagado. La API solo necesita el buzón al enviar, y un envío fallido ya se trata como
    hoy.
- **Por qué**: hoy `desplegar.sh` solo hace `up --no-deps` de api-a, api-b y caddy. Si el buzón se
  enciende después del primer arranque, un despliegue no lo levantaría.

## R-08: Variables que hoy no llegan a la API de producción

- **Hallazgo**: `infra/produccion/docker-compose.yml` no pasa a la API `ENVIO_AVISOS`,
  `SMTP_BUZON_URL` ni `DOCS_API`.
- **Decisión**: agregarlas al ancla `x-api`, junto con `BUZON_DEMOSTRACION`:
  - `ENVIO_AVISOS: ${ENVIO_AVISOS:-simulado}`;
  - `SMTP_BUZON_URL: ${SMTP_BUZON_URL:-smtp://mailpit:1025}`;
  - `BUZON_DEMOSTRACION: ${BUZON_DEMOSTRACION:-no}`;
  - `DOCS_API: ${DOCS_API:-}`: vacío equivale a apagado en producción, porque la configuración ignora
    los vacíos.
- Se documentan como opcionales en `.env.ejemplo`, con `COMPOSE_PROFILES`, `BUZON_USUARIO` y
  `BUZON_CLAVE_HASH`.

## R-09: Apagar después de la defensa

- **Consecuencia que la guía debe decir claro**: sin proveedor de SMS, apagar el buzón deja a la API
  sin forma válida de enviar códigos, así que **la API de producción no arranca** (falla cerrado,
  FR-002).
- **Pasos**:
  1. Quitar `COMPOSE_PROFILES`, `BUZON_DEMOSTRACION` y `DOCS_API` del `.env`.
  2. Quitar y parar `mailpit`: `docker compose --profile demostracion rm -sf mailpit`. Los mensajes
     se pierden, porque estaban en memoria.
  3. Elegir entre dos caminos:
     - **Dejar el sistema apagado**: `docker compose down`, sin borrar volúmenes.
     - **Mantenerlo en demostración**: no apagar el buzón y cambiar la clave del buzón.
- **Swagger**: se enciende con `DOCS_API=true` y se apaga borrando la línea. En los dos casos se
  recrean las réplicas con `docker compose up -d api-a api-b`.

## R-10: Cómo se comprueba

- **Configuración (Jest)**: casos nuevos en `apps/api/test/unit/compartido/configuracion.spec.ts`
  para FR-001 a FR-005 y para `avisoBuzonDemostracion`.
- **Infraestructura**:
  - **Script nuevo `infra/produccion/verificar-buzon.sh`**. Hace dos niveles:
    1. **Estático, siempre**:
       - `docker compose config -q` con y sin el perfil, usando un `.env` de prueba con valores
         ficticios;
       - `caddy validate` sobre el Caddyfile, con y sin las credenciales;
       - lo corre en contenedores.
    2. **Dinámico, con `--levantar`**:
       - construye las imágenes de producción en local;
       - levanta el compose de producción con `DOMINIO=localhost` en puertos altos;
       - comprueba que `/buzon/` responda 401 sin credenciales y con credenciales malas, y 200 con las
         correctas;
       - comprueba que el portal y la API conserven sus cabeceras;
       - comprueba que solo Caddy publique puertos;
       - baja todo al terminar.
  - `verificar-local.sh`, que citan la 007 y `respaldo-restauracion.md`, no existe en el repositorio.
    Este script cubre lo que pide la 019, sin rehacer aquel.
- **CI**: un job nuevo `infra-produccion` en `.github/workflows/ci.yml` corre el nivel estático en
  cada PR. La parte que levanta todo se corre en local y su resultado se anota en el informe.
