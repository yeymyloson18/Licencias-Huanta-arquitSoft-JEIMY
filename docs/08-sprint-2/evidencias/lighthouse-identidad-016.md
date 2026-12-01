# Lighthouse de la identidad del trámite (016, T051, SC-006)

**Fecha**: 2026-12-01. **Herramienta**: Lighthouse 12.8.2 con un flujo de puppeteer, Chrome instalado
en la PC, móvil 360×740 (factor 2), solo la categoría de accesibilidad. **Sistema**: el compose de
desarrollo (`infra/docker-compose.yml`), con la API y el portal reconstruidos con el código de la
016 y el servicio de identificación en modo `tabla`.

**Pantalla**: `/tramite/identidad?licencia=LIC-09` (la licencia provisional para bodegas). En cada
modo se mide la carga y, en la misma página, el estado después de elegir "Persona jurídica
(empresa)": aparecen la etiqueta "DNI o carné de extranjería del representante legal" y el "RUC de
la empresa" obligatorio. El modo oscuro se emula con `prefers-color-scheme: dark`; el fondo de la
página confirma el modo de cada medida.

| Paso | Fondo | Accesibilidad | Auditorías que fallan |
| --- | --- | --- | --- |
| Claro: carga | `rgb(255, 255, 255)` | **100** | — |
| Claro: persona jurídica elegida | `rgb(255, 255, 255)` | **100** | — |
| Oscuro: carga | `rgb(33, 38, 49)` | **100** | — |
| Oscuro: persona jurídica elegida | `rgb(33, 38, 49)` | **100** | — |

**Resultado**: SC-006 se cumple. Accesibilidad 100 en claro y en oscuro, también con el grupo
"Tipo de persona", el RUC opcional con la cita del TUPA y la etiqueta del representante legal.
