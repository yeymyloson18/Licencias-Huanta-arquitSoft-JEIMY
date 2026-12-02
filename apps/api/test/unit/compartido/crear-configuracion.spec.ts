import { Logger } from '@nestjs/common';
import {
  cargarConfiguracion,
  crearConfiguracion,
  MENSAJE_BUZON_DEMOSTRACION,
} from '../../../src/compartido/infraestructura/configuracion';

const aBase64 = (texto: string): string => Buffer.from(texto).toString('base64');

// Claves ficticias, distintas de las de .env.example (prohibidas en producción).
const base = {
  DATABASE_URL: 'postgresql://licencias:clave_de_prueba@localhost:5432/licencias',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRETO: 'jwt-de-prueba-unitaria-con-mas-de-32-bytes',
  CLAVE_CIFRADO_DATOS: aBase64('0123456789abcdef0123456789abcdef'),
  CLAVE_HMAC_DATOS: aBase64('hmac-de-prueba-unitaria-con-32-bytes!'),
};

const demostracion = {
  ...base,
  NODE_ENV: 'production',
  ENVIO_OTP: 'buzon',
  ENVIO_AVISOS: 'buzon',
  BUZON_DEMOSTRACION: 'si',
};

/** Fábrica de CONFIGURACION (019, research R-03): escribe el aviso del buzón una vez al crearse. */
describe('crearConfiguracion', () => {
  let advertencia: jest.SpyInstance;

  beforeEach(() => {
    advertencia = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    advertencia.mockRestore();
  });

  it('con el buzón de demostración activo escribe el aviso una sola vez', () => {
    crearConfiguracion(demostracion);

    expect(advertencia).toHaveBeenCalledTimes(1);
    expect(advertencia).toHaveBeenCalledWith(MENSAJE_BUZON_DEMOSTRACION);
    expect((advertencia.mock.contexts[0] as { context?: string }).context).toBe('Configuracion');
  });

  it('sin el buzón de demostración no escribe nada', () => {
    crearConfiguracion(base);
    crearConfiguracion({ ...base, ENVIO_OTP: 'buzon', BUZON_DEMOSTRACION: 'si' });

    expect(advertencia).not.toHaveBeenCalled();
  });

  it('devuelve la misma configuración que cargarConfiguracion', () => {
    expect(crearConfiguracion(demostracion)).toEqual(cargarConfiguracion(demostracion));
  });
});
