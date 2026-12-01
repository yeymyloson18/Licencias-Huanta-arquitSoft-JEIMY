# Lista de calidad de la especificación: Tipo de persona y RUC opcional en la licencia para bodegas (016)

**Propósito**: validar que la especificación esté completa y sea de calidad antes de planificar.

**Creada**: 2026-11-30

**Funcionalidad**: [spec.md](../spec.md)

## Calidad del contenido

- [x] Sin detalles de implementación (lenguajes, frameworks, API)
- [x] Centrada en el valor para las personas y en las necesidades del negocio
- [x] Escrita para personas que no son técnicas
- [x] Todas las secciones obligatorias completas

## Completitud de los requisitos

- [x] No quedan marcas [NEEDS CLARIFICATION]
- [x] Los requisitos se pueden probar y no son ambiguos
- [x] Los criterios de éxito se pueden medir
- [x] Los criterios de éxito no dependen de la tecnología (sin detalles de implementación)
- [x] Todos los escenarios de aceptación están definidos
- [x] Se identificaron los casos límite
- [x] El alcance está bien delimitado
- [x] Se identificaron las dependencias y los supuestos

## Preparación de la funcionalidad

- [x] Todos los requisitos funcionales tienen criterios de aceptación claros
- [x] Los escenarios de usuario cubren los flujos principales
- [x] La funcionalidad cumple los resultados medibles de los criterios de éxito
- [x] No se filtran detalles de implementación en la especificación

## Notas

- **Vocabulario del dominio, no de la implementación**: "permiso de identidad", "servidor", "contrato
  de la API", "huella" y "servicio de identificación simulado" aparecen porque la descripción de la
  usuaria los pide expresamente (comprobar en el servidor, actualizar el contrato y el simulado). No
  se eligen tecnologías ni estructuras de código. El nombre `exigeRuc` de la descripción queda como
  "exige RUC"; el nombre exacto se decide en el plan.
- **Decisiones tomadas sin marca de aclaración** (con valor por omisión razonable, en Supuestos):
  - la persona jurídica siempre da RUC, también en la bodega;
  - el representante de la persona natural sigue siendo opcional;
  - mesa de partes aplica las mismas reglas;
  - si la receta cambia entre verificar y presentar, manda la receta vigente al presentar;
  - los permisos emitidos antes de la 016 se rechazan con 401 (decidido por la usuaria en el plan).
- Validación completada en la primera revisión: todos los ítems pasan.
- **Aclaración del 2026-12-01** (subsanación de la 005 y consulta pública): se agregaron la historia
  4, FR-019 a FR-022, SC-007 y SC-008, y se ajustaron FR-002 y el caso límite "Licencia sin elegir",
  que contradecían la subsanación. Revalidada: todos los ítems siguen pasando.
