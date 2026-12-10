import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  avisoBuzonDemostracion,
  cargarConfiguracion,
  ErrorConfiguracion,
  MENSAJE_BUZON_DEMOSTRACION,
  resolverDocsApi,
} from '../../../src/compartido/infraestructura/configuracion';

const secreto = 'clave_muy_secreta';
const aBase64 = (texto: string): string => Buffer.from(texto).toString('base64');

// Claves distintas de las de .env.example (las de ejemplo están prohibidas en producción).
const claves = {
  JWT_SECRETO: 'jwt-de-prueba-unitaria-con-mas-de-32-bytes',
  CLAVE_CIFRADO_DATOS: aBase64('0123456789abcdef0123456789abcdef'),
  CLAVE_HMAC_DATOS: aBase64('hmac-de-prueba-unitaria-con-32-bytes!'),
};

const base = {
  DATABASE_URL: `postgresql://licencias:${secreto}@localhost:5432/licencias`,
  REDIS_URL: 'redis://localhost:6379',
  ...claves,
};

const mensajeDe = (accion: () => unknown): string => {
  try {
    accion();
  } catch (error) {
    expect(error).toBeInstanceOf(ErrorConfiguracion);
    return (error as Error).message;
  }
  throw new Error('Se esperaba ErrorConfiguracion');
};

describe('cargarConfiguracion', () => {
  it('aplica los valores por defecto', () => {
    const configuracion = cargarConfiguracion(base);

    expect(configuracion).toMatchObject({
      urlBaseDeDatos: base.DATABASE_URL,
      urlRedis: base.REDIS_URL,
      puertoApi: 3000,
      catalogoCacheTtlSegundos: 240,
      saludTimeoutMs: 2000,
      entorno: 'development',
      envioOtp: 'simulado',
      envioAvisos: 'simulado',
      smtpBuzonUrl: 'smtp://localhost:1025',
      trustProxySaltos: 1,
    });
  });

  describe('jornada laboral (022)', () => {
    it('sin JORNADA_FIN no hay jornada', () => {
      expect(cargarConfiguracion(base).jornadaFin).toBeUndefined();
    });

    it('lee JORNADA_FIN en formato HH:MM y rechaza otro formato', () => {
      expect(cargarConfiguracion({ ...base, JORNADA_FIN: '17:00' }).jornadaFin).toBe('17:00');
      expect(mensajeDe(() => cargarConfiguracion({ ...base, JORNADA_FIN: '5pm' }))).toContain(
        'JORNADA_FIN',
      );
    });
  });

  describe('réplica de lectura (021)', () => {
    it('no define la réplica si falta DATABASE_URL_LECTURA', () => {
      expect(cargarConfiguracion(base).urlBaseDeDatosLectura).toBeUndefined();
    });

    it('lee DATABASE_URL_LECTURA y rechaza un valor que no es URL sin mostrarlo', () => {
      const url = `postgresql://licencias:${secreto}@postgres-replica:5432/licencias`;
      expect(
        cargarConfiguracion({ ...base, DATABASE_URL_LECTURA: url }).urlBaseDeDatosLectura,
      ).toBe(url);
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({ ...base, DATABASE_URL_LECTURA: `no-es-url-${secreto}` }),
      );
      expect(mensaje).toContain('DATABASE_URL_LECTURA');
      expect(mensaje).not.toContain(secreto);
    });
  });

  describe('buzón de pruebas (009)', () => {
    it('acepta el buzón para los códigos y los avisos en desarrollo', () => {
      expect(
        cargarConfiguracion({
          ...base,
          ENVIO_OTP: 'buzon',
          ENVIO_AVISOS: 'buzon',
          SMTP_BUZON_URL: 'smtp://mailpit:1025',
        }),
      ).toMatchObject({
        envioOtp: 'buzon',
        envioAvisos: 'buzon',
        smtpBuzonUrl: 'smtp://mailpit:1025',
      });
    });

    it('rechaza un medio de avisos desconocido y una URL que no es SMTP', () => {
      expect(mensajeDe(() => cargarConfiguracion({ ...base, ENVIO_AVISOS: 'sms' }))).toContain(
        'ENVIO_AVISOS',
      );
      expect(
        mensajeDe(() => cargarConfiguracion({ ...base, SMTP_BUZON_URL: 'http://mailpit:8025' })),
      ).toContain('SMTP_BUZON_URL');
    });
  });

  it('toma la versión de apps/api/package.json si no se indica VERSION_SERVICIO', () => {
    expect(cargarConfiguracion(base).versionServicio).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('convierte los valores numéricos y respeta VERSION_SERVICIO', () => {
    const configuracion = cargarConfiguracion({
      ...base,
      PUERTO_API: '4000',
      CATALOGO_CACHE_TTL_SEGUNDOS: '60',
      SALUD_TIMEOUT_MS: '1500',
      VERSION_SERVICIO: '2.1.0',
      TRUST_PROXY_SALTOS: '2',
    });

    expect(configuracion.puertoApi).toBe(4000);
    expect(configuracion.catalogoCacheTtlSegundos).toBe(60);
    expect(configuracion.saludTimeoutMs).toBe(1500);
    expect(configuracion.versionServicio).toBe('2.1.0');
    expect(configuracion.trustProxySaltos).toBe(2);
  });

  describe('CATALOGO_CACHE_TTL_SEGUNDOS (FR-024 de la 003: máximo 5 minutos en total)', () => {
    it('vale 240 por defecto', () => {
      expect(cargarConfiguracion(base).catalogoCacheTtlSegundos).toBe(240);
    });

    it('acepta 240', () => {
      const configuracion = cargarConfiguracion({ ...base, CATALOGO_CACHE_TTL_SEGUNDOS: '240' });
      expect(configuracion.catalogoCacheTtlSegundos).toBe(240);
    });

    it('rechaza 241 nombrando la variable y explicando el límite', () => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({ ...base, CATALOGO_CACHE_TTL_SEGUNDOS: '241' }),
      );

      expect(mensaje).toContain('CATALOGO_CACHE_TTL_SEGUNDOS');
      expect(mensaje).toContain('TTL de Redis + 60 s del navegador no puede superar 5 minutos');
    });
  });

  describe('ALMACEN_ARCHIVOS_RUTA (004, research §R-08)', () => {
    it('usa por defecto una carpeta dentro de los temporales del sistema', () => {
      expect(cargarConfiguracion(base).almacenArchivosRuta).toBe(
        join(tmpdir(), 'licencias-archivos'),
      );
    });

    it('acepta una ruta absoluta', () => {
      const ruta = join(tmpdir(), 'otra-carpeta');
      expect(
        cargarConfiguracion({ ...base, ALMACEN_ARCHIVOS_RUTA: ruta }).almacenArchivosRuta,
      ).toBe(ruta);
    });

    it('rechaza una ruta relativa nombrando la variable', () => {
      expect(
        mensajeDe(() => cargarConfiguracion({ ...base, ALMACEN_ARCHIVOS_RUTA: 'archivos' })),
      ).toContain('ALMACEN_ARCHIVOS_RUTA');
    });
  });

  it('acepta TRUST_PROXY_SALTOS=0', () => {
    expect(cargarConfiguracion({ ...base, TRUST_PROXY_SALTOS: '0' }).trustProxySaltos).toBe(0);
  });

  it('decodifica las claves de cifrado y HMAC a bytes', () => {
    const configuracion = cargarConfiguracion(base);

    expect(configuracion.claveCifradoDatos).toHaveLength(32);
    expect(configuracion.claveHmacDatos.length).toBeGreaterThanOrEqual(32);
    expect(configuracion.jwtSecreto).toBe(claves.JWT_SECRETO);
  });

  it('trata una variable vacía como ausente', () => {
    expect(cargarConfiguracion({ ...base, PUERTO_API: '' }).puertoApi).toBe(3000);
  });

  it('rechaza valores inválidos nombrando solo las variables', () => {
    const mensaje = mensajeDe(() =>
      cargarConfiguracion({ DATABASE_URL: `no-es-url-${secreto}`, SALUD_TIMEOUT_MS: '0' }),
    );

    expect(mensaje).toContain('DATABASE_URL');
    expect(mensaje).toContain('REDIS_URL');
    expect(mensaje).toContain('SALUD_TIMEOUT_MS');
    expect(mensaje).toContain('JWT_SECRETO');
    expect(mensaje).not.toContain(secreto);
  });

  it.each([
    ['JWT_SECRETO', 'corto'],
    ['CLAVE_CIFRADO_DATOS', aBase64('solo-16-bytes!!!')],
    ['CLAVE_CIFRADO_DATOS', aBase64('0123456789abcdef0123456789abcdef-sobra')],
    ['CLAVE_CIFRADO_DATOS', 'esto no es base64 %%%'],
    ['CLAVE_HMAC_DATOS', aBase64('hmac-corto')],
    ['NODE_ENV', 'staging'],
    ['ENVIO_OTP', 'correo'],
    ['TRUST_PROXY_SALTOS', '-1'],
  ])('rechaza %s inválido sin mostrar el valor', (variable, valor) => {
    const mensaje = mensajeDe(() => cargarConfiguracion({ ...base, [variable]: valor }));

    expect(mensaje).toContain(variable);
    expect(mensaje).not.toContain(valor);
  });

  it('rechaza ENVIO_OTP=sms mientras no haya proveedor de SMS', () => {
    expect(mensajeDe(() => cargarConfiguracion({ ...base, ENVIO_OTP: 'sms' }))).toContain(
      'No hay proveedor de SMS configurado',
    );
  });

  describe('IDENTIFICACION_MODO (016, historia 7)', () => {
    it('vale "tabla" por defecto', () => {
      expect(cargarConfiguracion(base).identificacionModo).toBe('tabla');
    });

    it('acepta "demostracion"', () => {
      expect(
        cargarConfiguracion({ ...base, IDENTIFICACION_MODO: 'demostracion' }).identificacionModo,
      ).toBe('demostracion');
    });

    it('rechaza un valor desconocido nombrando la variable y no el valor', () => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({ ...base, IDENTIFICACION_MODO: 'cualquiera-valido' }),
      );

      expect(mensaje).toContain('IDENTIFICACION_MODO');
      expect(mensaje).not.toContain('cualquiera-valido');
    });

    it('se permite también en producción (no aparece entre las variables rechazadas)', () => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({
          ...base,
          NODE_ENV: 'production',
          ENVIO_OTP: 'sms',
          IDENTIFICACION_MODO: 'demostracion',
        }),
      );

      expect(mensaje).not.toContain('IDENTIFICACION_MODO');
    });
  });

  describe('en producción', () => {
    const produccion = { ...base, NODE_ENV: 'production', ENVIO_OTP: 'sms' };

    it('rechaza el envío simulado del código (FR-031)', () => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({ ...produccion, ENVIO_OTP: 'simulado' }),
      );

      expect(mensaje).toContain('ENVIO_OTP');
    });

    it('rechaza el buzón de pruebas para los códigos y para los avisos (009)', () => {
      expect(mensajeDe(() => cargarConfiguracion({ ...produccion, ENVIO_OTP: 'buzon' }))).toContain(
        'El buzón de pruebas no se permite en producción',
      );
      expect(
        mensajeDe(() => cargarConfiguracion({ ...produccion, ENVIO_AVISOS: 'buzon' })),
      ).toContain('ENVIO_AVISOS');
    });

    it.each([
      ['JWT_SECRETO', 'desarrollo-jwt-solo-no-usar-en-produccion'],
      ['CLAVE_CIFRADO_DATOS', 'ZGVzYXJyb2xsby1jaWZyYWRvLW5vLXVzYXItcHJvZCE='],
      ['CLAVE_HMAC_DATOS', 'ZGVzYXJyb2xsby1obWFjLXNvbG8tbm8tdXNhci1lbi1wcm9kdWNjaW9u'],
    ])('rechaza %s con el valor de ejemplo de .env.example', (variable, valorEjemplo) => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({ ...produccion, ENVIO_OTP: 'simulado', [variable]: valorEjemplo }),
      );

      expect(mensaje).toContain(variable);
      expect(mensaje).not.toContain(valorEjemplo);
    });
  });

  describe('buzón de demostración en producción (019, research R-02)', () => {
    const produccion = { ...base, NODE_ENV: 'production' };
    const conBuzon = { ...produccion, ENVIO_OTP: 'buzon', ENVIO_AVISOS: 'buzon' };

    it('vale "no" por defecto: buzonDemostracion es falso', () => {
      expect(cargarConfiguracion(base).buzonDemostracion).toBe(false);
    });

    it('rechaza un valor distinto de "si" o "no" nombrando la variable (FR-001)', () => {
      expect(
        mensajeDe(() => cargarConfiguracion({ ...base, BUZON_DEMOSTRACION: 'quizas' })),
      ).toContain('BUZON_DEMOSTRACION');
    });

    it.each([
      ['sin la variable', {}],
      ['con "no"', { BUZON_DEMOSTRACION: 'no' }],
    ])('rechaza el buzón para los códigos y los avisos %s (FR-002)', (_caso, activacion) => {
      const mensaje = mensajeDe(() => cargarConfiguracion({ ...conBuzon, ...activacion }));

      expect(mensaje).toContain('ENVIO_OTP');
      expect(mensaje).toContain('ENVIO_AVISOS');
      expect(mensaje).toContain('El buzón de pruebas no se permite en producción');
    });

    it('acepta el buzón para los códigos y los avisos con "si"', () => {
      const configuracion = cargarConfiguracion({ ...conBuzon, BUZON_DEMOSTRACION: 'si' });

      expect(configuracion).toMatchObject({
        entorno: 'production',
        envioOtp: 'buzon',
        envioAvisos: 'buzon',
        buzonDemostracion: true,
      });
    });

    it('acepta el buzón solo para los códigos, con los avisos simulados', () => {
      expect(
        cargarConfiguracion({ ...produccion, ENVIO_OTP: 'buzon', BUZON_DEMOSTRACION: 'si' }),
      ).toMatchObject({ envioOtp: 'buzon', envioAvisos: 'simulado', buzonDemostracion: true });
    });

    it('acepta el buzón solo para los avisos; los códigos siguen sin proveedor de SMS', () => {
      // Sin un modo válido para los códigos en producción, ENVIO_OTP se rechaza igual que hoy.
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({
          ...produccion,
          ENVIO_OTP: 'sms',
          ENVIO_AVISOS: 'buzon',
          BUZON_DEMOSTRACION: 'si',
        }),
      );

      expect(mensaje).toContain('ENVIO_OTP');
      expect(mensaje).toContain('No hay proveedor de SMS configurado');
      expect(mensaje).not.toContain('ENVIO_AVISOS');
    });

    it('sigue rechazando el envío simulado del código aunque valga "si" (FR-003)', () => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({ ...produccion, ENVIO_OTP: 'simulado', BUZON_DEMOSTRACION: 'si' }),
      );

      expect(mensaje).toContain('ENVIO_OTP');
      expect(mensaje).toContain('El envío simulado del código no se permite en producción');
    });

    it.each([['development'], ['test']])(
      'en %s no cambia nada y no activa el aviso (FR-004)',
      (entorno) => {
        for (const envio of ['buzon', 'simulado']) {
          for (const activacion of ['si', 'no']) {
            expect(
              cargarConfiguracion({
                ...base,
                NODE_ENV: entorno,
                ENVIO_OTP: envio,
                ENVIO_AVISOS: envio,
                BUZON_DEMOSTRACION: activacion,
              }),
            ).toMatchObject({ envioOtp: envio, envioAvisos: envio, buzonDemostracion: false });
          }
        }
      },
    );

    it('el aviso es un texto fijo sin datos personales ni valores de las variables (FR-005)', () => {
      expect(MENSAJE_BUZON_DEMOSTRACION).toBe(
        'buzón de demostración activo: los códigos no se envían por SMS',
      );
      expect(avisoBuzonDemostracion({ buzonDemostracion: true })).toBe(MENSAJE_BUZON_DEMOSTRACION);
      expect(avisoBuzonDemostracion({ buzonDemostracion: false })).toBeNull();
      expect(MENSAJE_BUZON_DEMOSTRACION).not.toMatch(/\d|@|smtp|mailpit/i);
    });
  });

  describe('orientación (012, research R-09)', () => {
    // Clave FICTICIA: ninguna prueba usa la clave real del proveedor.
    const claveFicticia = 'clave-ficticia-de-prueba-012';

    it('sin variables ORIENTACION_* usa Groq y el modelo por defecto, sin clave (chat desactivado)', () => {
      expect(cargarConfiguracion(base).orientacion).toEqual({
        apiUrl: 'https://api.groq.com/openai/v1',
        modelo: 'openai/gpt-oss-120b',
        apiKey: null,
        tiempoMaximoMs: 15000,
        limitePreguntas: 10,
        formatoJson: true,
      });
    });

    it('trata las variables vacías como ausentes (valores vacíos del compose)', () => {
      expect(
        cargarConfiguracion({
          ...base,
          ORIENTACION_API_URL: '',
          ORIENTACION_MODELO: '',
          ORIENTACION_API_KEY: '',
        }).orientacion,
      ).toMatchObject({
        apiUrl: 'https://api.groq.com/openai/v1',
        modelo: 'openai/gpt-oss-120b',
        apiKey: null,
      });
    });

    it('toma la URL (sin la barra final), el modelo, la clave y los límites indicados', () => {
      expect(
        cargarConfiguracion({
          ...base,
          ORIENTACION_API_URL: 'https://proveedor.example/v1/',
          ORIENTACION_MODELO: 'otro-modelo',
          ORIENTACION_API_KEY: claveFicticia,
          ORIENTACION_TIEMPO_MAXIMO_MS: '1000',
          ORIENTACION_LIMITE_PREGUNTAS: '1000',
          ORIENTACION_FORMATO_JSON: 'false',
        }).orientacion,
      ).toEqual({
        apiUrl: 'https://proveedor.example/v1',
        modelo: 'otro-modelo',
        apiKey: claveFicticia,
        tiempoMaximoMs: 1000,
        limitePreguntas: 1000,
        formatoJson: false,
      });
    });

    it.each(['999', '60001', 'mucho'])(
      'rechaza ORIENTACION_TIEMPO_MAXIMO_MS=%s (entre 1000 y 60000)',
      (valor) => {
        expect(
          mensajeDe(() => cargarConfiguracion({ ...base, ORIENTACION_TIEMPO_MAXIMO_MS: valor })),
        ).toContain('ORIENTACION_TIEMPO_MAXIMO_MS');
      },
    );

    it('rechaza una URL inválida y un formato JSON que no es true o false', () => {
      expect(
        mensajeDe(() => cargarConfiguracion({ ...base, ORIENTACION_API_URL: 'no es url' })),
      ).toContain('ORIENTACION_API_URL');
      expect(
        mensajeDe(() => cargarConfiguracion({ ...base, ORIENTACION_FORMATO_JSON: 'si' })),
      ).toContain('ORIENTACION_FORMATO_JSON');
    });

    it('en producción, con clave, exige https:// y el error no contiene la clave', () => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({
          ...base,
          NODE_ENV: 'production',
          ENVIO_OTP: 'sms',
          ORIENTACION_API_URL: 'http://proveedor.example/v1',
          ORIENTACION_API_KEY: claveFicticia,
        }),
      );

      expect(mensaje).toContain('ORIENTACION_API_URL');
      expect(mensaje).not.toContain(claveFicticia);
    });

    it('un error de otra variable no muestra la clave del proveedor', () => {
      const mensaje = mensajeDe(() =>
        cargarConfiguracion({ ...base, PUERTO_API: 'no', ORIENTACION_API_KEY: claveFicticia }),
      );

      expect(mensaje).not.toContain(claveFicticia);
    });

    it('la clave no aparece al convertir la configuración a texto (registros)', () => {
      const configuracion = cargarConfiguracion({ ...base, ORIENTACION_API_KEY: claveFicticia });

      expect(configuracion.orientacion.apiKey).toBe(claveFicticia);
      expect(JSON.stringify(configuracion)).not.toContain(claveFicticia);
      expect(String(configuracion.orientacion)).not.toContain(claveFicticia);
    });
  });

  describe('documentación interactiva (008)', () => {
    it('activa por defecto en desarrollo y pruebas, apagada en producción', () => {
      expect(cargarConfiguracion(base).docsApi).toBe(true);
      expect(cargarConfiguracion({ ...base, NODE_ENV: 'test' }).docsApi).toBe(true);
      expect(resolverDocsApi(undefined, 'production')).toBe(false);
    });

    it('DOCS_API la fuerza en cualquier entorno y DOCS_API_CONTRATO indica el archivo', () => {
      expect(resolverDocsApi('true', 'production')).toBe(true);
      expect(cargarConfiguracion({ ...base, DOCS_API: 'false' }).docsApi).toBe(false);
      expect(cargarConfiguracion(base).docsApiContrato).toBeNull();
      expect(
        cargarConfiguracion({ ...base, DOCS_API_CONTRATO: '/srv/contrato.yaml' }).docsApiContrato,
      ).toBe('/srv/contrato.yaml');
      expect(() => cargarConfiguracion({ ...base, DOCS_API: 'si' })).toThrow();
    });
  });
});
