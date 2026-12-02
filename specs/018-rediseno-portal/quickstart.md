# Guía de validación: Rediseño visual del portal (018)

Sirve para comprobar que la 018 cumple su especificación. Los detalles de cada componente están en
[contracts/portal-018.md](contracts/portal-018.md) y los colores en
[contracts/tema-018.md](contracts/tema-018.md). Todos los datos son ficticios.

## Requisitos previos

- Docker con el compose de desarrollo (`infra/docker-compose.yml`), con la API y el portal
  reconstruidos con el código de la 018:

  ```sh
  docker compose -f infra/docker-compose.yml up -d --build api web
  ```

  El portal queda en `http://localhost:8080` y la API en `http://localhost:3000`.
- **Modo del servicio de identificación**: `tabla` para las E2E y Lighthouse. Si `infra/.env` tiene
  `IDENTIFICACION_MODO=demostracion`, se comenta solo esa línea mientras se mide y se restaura al
  terminar, sin mostrar el resto del archivo, que tiene claves.
- **Chrome** instalado y Lighthouse 12.8.2, como en la 016.
- **Para la integración de la API**, solo si hace falta:
  - PostgreSQL temporal en 5433 (`pg-pruebas-ci`) y Redis temporal en 6380 (`redis-pruebas-ci`);
  - `prisma migrate deploy` antes de correrla;
  - al terminar, se borran los dos contenedores.

## Escenario 1: portada, cabecera y pie (historia 1)

1. Abrir `/` en celular (360×740) y en escritorio, en claro y en oscuro.
2. **Esperado**:
   - **Cabecera**: el escudo; "MUNICIPALIDAD PROVINCIAL DE" sobre "HUANTA"; el sol o la luna; y
     "Acceso del personal", con "Licencias" y "Consultar" a la izquierda del sol o la luna (en el
     celular, en una segunda fila). "Licencias" lleva a "Elige tu licencia" y "Consultar", a
     `/consulta`; el de la página actual va subrayado.
   - **Portada**: la foto con un velo suave (la plaza se ve), el título y el subtítulo dentro del
     recuadro oscuro redondeado y solo 2 tarjetas.
   - **Licencias**: 9 tarjetas bajo "Elige tu licencia", la bodega primero con "Gratis" en verde y
     las demás con el monto en ámbar, con las tasas y plazos del catálogo.
   - **Pie**: con sus dos líneas.
   - A 360 px, una columna y sin desplazamiento horizontal.
3. Elegir "¿Qué licencia necesito?": abre `/asistente`. Volver y elegir "Consultar mi trámite": abre
   `/consulta`. Elegir una tarjeta: abre `/licencias/<código>`.

## Escenario 2: detalle de la licencia (historia 2)

1. Abrir `/licencias/LIC-09` y `/licencias/LIC-03`.
2. **Esperado**:
   - el ícono, el nombre completo, el código TUPA y la página;
   - los 4 recuadros (tasa, plazo, calificación y vigencia);
   - los requisitos con su marca;
   - en LIC-09, el aviso de los 50 m²; en LIC-03, ningún aviso;
   - "Presentar solicitud" lleva a la identidad con esa licencia y "Ver otras licencias" vuelve a la
     lista.

## Escenario 3: presentar la bodega paso a paso (historia 3)

Con `40000003` y la fecha de emisión `2021-03-20`, sin RUC, como en la 016:

1. **Paso 1 (Identidad)**: el indicador marca "Identidad". Elegir "Persona natural" con el teclado
   (Tab y flechas). La tarjeta elegida se resalta y el lector de pantalla anuncia el grupo.
2. **Paso 2 (Código)**:
   - Pegar el código (sacado de Redis, `dev:otp:<desafío>`) con espacios ("123 456"): se llenan las
     6 casillas.
   - El aviso del vencimiento cuenta hacia atrás y "pide otro" funciona.
   - El lector de pantalla anuncia un solo campo, "Código de verificación".
3. **Paso 3 (Datos)**: dejar vacío un dato obligatorio y elegir "Continuar". No avanza y se ve qué
   falta. Completarlo y "Continuar": el indicador marca "Datos" como completado.
4. **Paso 4 (Documentos)**: "Volver a los datos" conserva lo escrito. Adjuntar y enviar.
5. **Paso 5 (Listo)**: el comprobante, con todos los pasos completados.

El recorrido completo corre en `tests/e2e/bodega-sin-ruc.spec.ts` y en `ruta-a.spec.ts`.

## Escenario 4: consulta con línea de tiempo (historia 4)

1. Consultar el expediente del escenario 3, con el número y el DNI.
2. **Esperado**: "Registrado" como actual (esmeralda) y las etapas de la ruta C en gris, sin fecha.
3. Después de que el evaluador lo observe (como en la E2E de la bodega), consultar de nuevo:
   - lo hecho, en verde y con su fecha;
   - "Observado" como actual;
   - el enlace para subsanar, como hoy.

## Escenario 5: ingreso del personal (historia 5)

1. `/ingresar` como evaluador (los usuarios de prueba de la semilla).
2. **Esperado**:
   - "Ingreso del personal", el correo y la clave con su botón para mostrarla.
   - Después de la clave, el código de doble factor en casillas, que se puede pegar.
   - Los errores y los límites son los de hoy.

## Escenario 6: área del personal (historia 6)

1. Con cada rol (mesa de partes, evaluador, caja, inspector, jefatura y administrador), abrir su
   primera pantalla.
2. **Esperado**:
   - **Menú**: las iniciales, el rol y el nombre; solo las opciones del rol; la activa resaltada.
   - **Contadores** (bandeja del evaluador): "Por evaluar" coincide con la suma de los totales de la
     bandeja filtrada por REGISTRADO y por EN_EVALUACION.
   - **Semáforo**: un expediente con 1 día hábil muestra "Vence mañana" en ámbar; uno vencido, rojo.
   - **Celular**: el menú se abre y se cierra sin tapar el contenido.

## Escenario 7: calidad (condiciones obligatorias)

```sh
# Portal: pruebas, tipos y lint
npm run test -w @licencias/web
npm run typecheck -w @licencias/web
npm run lint

# E2E (compose de desarrollo, modo tabla)
npx playwright test -c tests/e2e/playwright.config.ts

# Lighthouse: 7 pantallas en 2 modos, mediana de 3
node tests/e2e/apoyo/lighthouse-medida.mjs --url http://localhost:8080 --pantallas portada,licencia,identidad,consulta,ingresar,bandeja,tablero

# Capturas después (las de antes se tomaron al empezar)
CAPTURAS=despues npx playwright test -c tests/e2e/playwright.config.ts capturas.spec.ts
```

**Esperado**:

- **Lighthouse**: accesibilidad 100 en las 7 pantallas y los 2 modos; rendimiento de la portada de 95
  o más.
- **Imágenes**: `escudo-huanta.webp` de 20 KB o menos y cada `plaza-huanta-*.webp` de 80 KB o menos.
  Lo comprueba una prueba Jest y también se ve en la pestaña de red.
- **Red**: ninguna petición a otro origen (la prueba E2E de recursos externos).
- **Desborde**: sin desplazamiento horizontal a 360 px (la prueba E2E de desborde).
- **API sin cambios**: `git diff main -- apps/api docs/06-contrato-api docs/05-modelo-de-datos` vacío.
  Sus unitarias y la integración (5433 y 6380) siguen en verde.
- **Evidencia**: en `docs/08-sprint-2/evidencias/rediseno-018/`, el ADR-013 en
  `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md` y la sección del informe del Sprint 2.
