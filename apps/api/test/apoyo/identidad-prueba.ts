import type { INestApplication } from '@nestjs/common';
import type Redis from 'ioredis';
import request from 'supertest';
import type { App } from 'supertest/types';
import { leerOtpSimulado } from './redis-prueba';

// Apoyo de las pruebas de la 004: identidad del administrado y documentos, con los datos FICTICIOS
// del servicio de identificación simulado (specs/004-solicitud-consulta/quickstart.md).

// Desde la 016 la identidad lleva el tipo de persona (sirve igual para verificar y para presentar).
export const TITULAR_PRUEBA_1 = {
  tipoPersona: 'NATURAL',
  tipoDocumento: 'DNI',
  numeroDocumento: '40000001',
  fechaEmision: '2020-01-15',
  ruc: '10400000011',
  celular: '987000001',
} as const;

export const TITULAR_EXTRANJERO = {
  tipoPersona: 'NATURAL',
  tipoDocumento: 'CE',
  numeroDocumento: '000123456',
  ruc: '15000123456',
  celular: '987000002',
} as const;

export const REPRESENTANTE_PRUEBA = {
  tipoDocumento: 'DNI',
  numeroDocumento: '40000002',
  fechaEmision: '2019-05-10',
} as const;

/** Persona natural sin RUC del simulado (016): la bodega. */
export const BODEGUERA_SIN_RUC = {
  tipoPersona: 'NATURAL',
  tipoDocumento: 'DNI',
  numeroDocumento: '40000003',
  fechaEmision: '2021-03-20',
  celular: '987000003',
} as const;

/** Extranjero sin RUC del simulado (016). */
export const EXTRANJERO_SIN_RUC = {
  tipoPersona: 'NATURAL',
  tipoDocumento: 'CE',
  numeroDocumento: '000654321',
  celular: '987000005',
} as const;

/** Representante legal de la empresa ficticia `20600000001` (016, persona jurídica). */
export const REPRESENTANTE_LEGAL_EMPRESA = {
  tipoPersona: 'JURIDICA',
  tipoDocumento: 'DNI',
  numeroDocumento: '40000004',
  fechaEmision: '2018-07-01',
  ruc: '20600000001',
  celular: '987000004',
} as const;

/** Documento reservado del simulado: responde "no disponible". */
export const DNI_SERVICIO_CAIDO = '49999999';

export const PDF_PRUEBA = Buffer.from('%PDF-1.4\n% documento ficticio de prueba\n%%EOF\n');
export const JPG_PRUEBA = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
export const PNG_PRUEBA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

export type DatosIdentidadPrueba = Record<string, unknown>;

/** La identidad sin lo que pide solo la verificación (016): sirve como `identidad` al presentar. */
export const comoIdentidadDeSolicitud = (datos: DatosIdentidadPrueba): DatosIdentidadPrueba => {
  const { proposito: _p, codigoReceta: _c, numeroExpediente: _n, ...identidad } = datos;
  return identidad;
};

/**
 * Verifica la identidad. Desde la 016 lleva un propósito: por omisión, presentar la licencia de riesgo
 * medio (LIC-02, exige RUC), que es la que presentan las pruebas de la 004.
 */
export const verificarIdentidad = (app: INestApplication<App>, datos: DatosIdentidadPrueba) =>
  request(app.getHttpServer())
    .post('/api/v1/identidad/verificar')
    .send({ proposito: 'PRESENTAR', codigoReceta: 'LIC-02', ...datos });

/** Confirma la identidad por el flujo real (código leído del envío simulado) y devuelve el token. */
export const confirmarIdentidad = async (
  app: INestApplication<App>,
  redis: Redis,
  datos: DatosIdentidadPrueba = TITULAR_PRUEBA_1,
): Promise<{ token: string; desafioId: string }> => {
  const paso1 = await verificarIdentidad(app, datos).expect(200);
  const desafioId = (paso1.body as { desafioId: string }).desafioId;
  const codigo = await leerOtpSimulado(redis, desafioId);
  const paso2 = await request(app.getHttpServer())
    .post('/api/v1/identidad/verificar-otp')
    .send({ desafioId, codigo })
    .expect(200);
  return { token: (paso2.body as { token: string }).token, desafioId };
};

/** La identidad sin el tipo de persona: así llega al subsanar, que lo toma del expediente (016). */
export const sinTipoPersona = (datos: DatosIdentidadPrueba): DatosIdentidadPrueba => {
  const { tipoPersona: _t, ...identidad } = comoIdentidadDeSolicitud(datos);
  return identidad;
};

/** Verifica la identidad para subsanar un expediente (016): sin licencia ni tipo de persona. */
export const verificarParaSubsanar = (
  app: INestApplication<App>,
  numeroExpediente: string,
  datos: DatosIdentidadPrueba,
) =>
  request(app.getHttpServer())
    .post('/api/v1/identidad/verificar')
    .send({ ...sinTipoPersona(datos), proposito: 'SUBSANAR', numeroExpediente });

/** Confirma la identidad para subsanar el expediente y devuelve el permiso (`prp = SUBSANAR`). */
export const confirmarParaSubsanar = async (
  app: INestApplication<App>,
  redis: Redis,
  numeroExpediente: string,
  datos: DatosIdentidadPrueba,
): Promise<{ token: string; desafioId: string }> => {
  const paso1 = await verificarParaSubsanar(app, numeroExpediente, datos).expect(200);
  const desafioId = (paso1.body as { desafioId: string }).desafioId;
  const codigo = await leerOtpSimulado(redis, desafioId);
  const paso2 = await request(app.getHttpServer())
    .post('/api/v1/identidad/verificar-otp')
    .send({ desafioId, codigo })
    .expect(200);
  return { token: (paso2.body as { token: string }).token, desafioId };
};

export const subirDocumentoPrueba = (
  app: INestApplication<App>,
  token: string,
  contenido: Buffer = PDF_PRUEBA,
  nombre = 'solicitud.pdf',
) =>
  request(app.getHttpServer())
    .post('/api/v1/documentos')
    .set('Authorization', `Bearer ${token}`)
    .attach('archivo', contenido, nombre);

/** Sube un PDF y devuelve su `documentoId`. */
export const subirPdf = async (app: INestApplication<App>, token: string): Promise<string> => {
  const respuesta = await subirDocumentoPrueba(app, token).expect(201);
  return (respuesta.body as { documentoId: string }).documentoId;
};
