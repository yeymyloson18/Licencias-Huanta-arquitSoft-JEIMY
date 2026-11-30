# Guía de validación: Recuperar el rendimiento del portal (015)

Todas las medidas usan el **compose aislado** `licencias-medida`: no tocan los datos de desarrollo
ni usan el proveedor de IA. `ORIENTACION_API_KEY=` vacía en el entorno manda sobre `infra/.env`.

## 0. Preparar la máquina (poca memoria)

```bash
# Bajar lo que no se usa (no borra datos):
docker compose -f infra/docker-compose.yml -p licencias-huanta stop
export PUERTO_WEB=8090 PUERTO_API=3001 PUERTO_POSTGRES=5434 PUERTO_REDIS=6381 PUERTO_BUZON=8026
docker compose -f infra/docker-compose.yml -p licencias-medida down -v
ORIENTACION_API_KEY= docker compose -f infra/docker-compose.yml -p licencias-medida up -d --build --wait
# Sembrar los usuarios de demostración (la preparación global de Playwright):
E2E_PROYECTO=licencias-medida E2E_URL=http://localhost:8090 \
  npx playwright test -c tests/e2e/playwright.config.ts diseno.spec.ts -g "SC-007" --project=celular
```

`lighthouse-medida.mjs` necesita `lighthouse@12.2.1` y `puppeteer-core@23.11.1` junto al script, en
una carpeta temporal (como en la 013).

## 1. Línea base de la 015 (antes de cambiar nada)

```bash
node lighthouse-medida.mjs --url http://localhost:8090 --proyecto licencias-medida \
  --compose infra/docker-compose.yml --usuarios tests/e2e/.datos/usuarios-demo.json \
  --corridas 3 --modos claro,oscuro --salida docs/08-sprint-2/evidencias/rendimiento-015/antes.md
```

Resultado: `antes.md`, con las 6 pantallas × 2 modos y el peso descargado.

## 2. Evaluar una idea (una a la vez)

Después de cada cambio: reconstruir solo el portal y medir las pantallas que afecta.

```bash
ORIENTACION_API_KEY= docker compose -f infra/docker-compose.yml -p licencias-medida up -d --build --wait web
node lighthouse-medida.mjs ... --pantallas portada,asistente,consulta,ingresar --corridas 3 \
  --modos claro,oscuro --salida <carpeta temporal>/idea-<n>.md
```

Anotar en `docs/08-sprint-2/evidencias/rendimiento-015/ideas.md` la idea, la medida y si se conservó
o se descartó, con el motivo (research R-10).

## 3. Pruebas (en cada idea conservada)

```bash
npm run lint && npm run typecheck && npm run formato
npm test -w apps/web          # las 668 actuales más las nuevas
npm run build -w apps/web     # anotar el tamaño del CSS y del JS
E2E_PROYECTO=licencias-medida E2E_URL=http://localhost:8090 npx playwright test -c tests/e2e/playwright.config.ts
```

Esperado:

- `diseno.spec.ts` en verde, incluido el caso (d) sin destello y la CSP;
- `rendimiento.spec.ts` en verde: el portal público no pide archivos del área del personal ni el
  chat hasta tocarlo, y las cabeceras de caché, compresión y CSP son las del contrato.

## 4. Mismo aspecto (al final)

```bash
CAPTURAS=comparar E2E_PROYECTO=licencias-medida E2E_URL=http://localhost:8090 \
  npx playwright test -c tests/e2e/playwright.config.ts capturas.spec.ts
```

Compara con `docs/08-sprint-2/evidencias/diseno-013/despues/`. Cada captura tiene que tener menos del
1 % de píxeles distintos. Las que lo superan se revisan a ojo y se anotan.

## 5. Medida final y cierre

- **Medida completa** (como en el paso 1) en `despues.md`, con la tabla antes y después en el formato
  de `diseno-013/despues.md`.
- **Lighthouse del chat**, en los dos modos:

  ```bash
  node lighthouse-chat.mjs --url http://localhost:8090/ --salida <carpeta> --modo claro
  node lighthouse-chat.mjs --url http://localhost:8090/ --salida <carpeta> --modo oscuro
  ```

  Esperado: accesibilidad 1 en los dos.
- **Documentación**: `docs/08-sprint-2/README.md` §10 (el pendiente de rendimiento, resuelto o lo que
  quede) y una nota en el ADR-012 si cambió cómo se carga CoreUI.
- **Limpieza**: `docker compose -f infra/docker-compose.yml -p licencias-medida down -v`.
