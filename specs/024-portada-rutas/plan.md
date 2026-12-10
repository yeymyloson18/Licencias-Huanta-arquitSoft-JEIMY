# Plan de implementación: Portada por rutas A, B y C, sin emojis

**Rama**: `024-portada-rutas` | **Fecha**: 2026-12-10 | **Especificación**: [spec.md](spec.md)

## Decisiones (research)

- **R-01 Sin cambios en la API**: el catálogo ya trae `ruta`, `tasa` y `plazoDias`; las rutas y los
  ejemplos son textos del portal, como los títulos cortos de la 018 (ADR-013, R-06). Riesgo anotado:
  si el administrador cambia la ruta de una licencia, la licencia se mueve sola de ruta; si cambia el
  tipo de negocio, el ejemplo se edita en `licencias-textos.ts`.
- **R-02 Página por ruta**: `/rutas/:ruta` reutiliza `TarjetaLicencia` con `conEjemplos`; cada tarjeta
  lleva a la ficha existente, que ya tiene "Iniciar trámite".
- **R-03 Emojis**: no hay emojis en el código del portal (se comprobó con una búsqueda). El chat
  recibe la regla en su mensaje de sistema y un filtro con `\p{Extended_Pictographic}` en
  `interpretarRespuesta` (dominio puro, sin dependencias).

## Verificación constitucional

| Principio | Cumplimiento |
| --- | --- |
| I. Clean Architecture | Portal: textos y cálculos puros en `componentes/rutas-textos.ts`; API: filtro en el dominio de orientación |
| II. Contrato primero | Sin cambios en `openapi.yaml` |
| V. Toda tarea con prueba | Ver tasks.md |
