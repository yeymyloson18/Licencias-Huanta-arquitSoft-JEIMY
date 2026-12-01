Agrega a la 016 una historia nueva (P2): "Modo de demostración del servicio de identificación". Actualiza spec.md, plan.md y tasks.md y luego implementa SOLO esta historia; detente al terminar y muéstrame las pruebas.



Reglas:

1\. Variable nueva IDENTIFICACION\_MODO, validada con zod en configuracion.ts: "tabla" (por defecto, el comportamiento actual) o "demostracion".

2\. En "demostracion", el simulado acepta como COINCIDE cualquier dato que ya pasó la validación de formato del dominio: cualquier DNI de 8 dígitos con fecha de emisión real, cualquier carné de extranjería, cualquier RUC con el prefijo correcto según el tipo de persona, y en la persona jurídica cualquier RUC 20 con cualquier documento de representante legal. Las reglas de la 016 no cambian: el RUC sigue siendo obligatorio u opcional según la receta y el tipo de persona, y el permiso sigue atado a la licencia.

3\. En "demostracion" se mantienen dos documentos reservados para poder mostrar los errores: 49999999 responde NO\_DISPONIBLE (como hoy) y 40000099 responde NO\_COINCIDE.

4\. Es un adaptador o una opción del simulado en infraestructura; los casos de uso y el dominio no cambian. El puerto ServicioIdentificacion queda igual.

5\. Al arrancar con "demostracion", la API escribe un aviso en el registro ("identificación en modo de demostración: no se verifica con RENIEC ni SUNAT"), sin datos personales. Se permite también en producción, porque la defensa del Sprint 3 se hace en el servidor, pero el valor por defecto en todas partes sigue siendo "tabla".

6\. En infra/docker-compose.yml y en infra/produccion/docker-compose.yml: IDENTIFICACION\_MODO: ${IDENTIFICACION\_MODO:-tabla}. No cambies el valor por defecto, para que el CI y las pruebas E2E que esperan "no coinciden" sigan pasando.

7\. Pruebas unitarias del modo de demostración (un DNI inventado coincide, 40000099 no coincide, 49999999 no disponible, persona jurídica inventada coincide) y una prueba de configuración que rechaza un valor desconocido.

8\. Documenta en el quickstart de la 016 y en docs/07-despliegue/guia-vps.md cómo activarlo, y en el research de la 016 por qué existe: no hay acceso a RENIEC ni a SUNAT (la PIDE es solo para entidades públicas) y el adaptador real se conecta después sin tocar el resto.

