import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type Redis from 'ioredis';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaServicio } from '../../src/compartido/infraestructura/prisma.servicio';
import { REDIS_CLIENTE } from '../../src/compartido/infraestructura/redis.proveedor';
import { crearAplicacionDePrueba } from '../apoyo/aplicacion-prueba';
import { limpiarTramites } from '../apoyo/expedientes-prueba';
import {
  BODEGUERA_SIN_RUC,
  confirmarIdentidad,
  EXTRANJERO_SIN_RUC,
  subirPdf,
  TITULAR_PRUEBA_1,
} from '../apoyo/identidad-prueba';
import { limpiarSeguridad } from '../apoyo/limpiar-seguridad';
import { limpiarClavesSeguridad } from '../apoyo/redis-prueba';
import { esperarCumpleContrato } from '../apoyo/validarContrato';

// Historia 1 de la 016 (T017): una persona natural tramita su bodega sin RUC, porque el TUPA 2024
// (pág. 388) no lo pide para la licencia provisional para bodegas. Servicio de identificación
// simulado y datos FICTICIOS (specs/016-tipo-persona-ruc-bodega/quickstart.md).

interface Requisito {
  id: number;
  condicion: string;
}

describe('La bodega sin RUC (016, historia 1)', () => {
  let app: INestApplication<App>;
  let redis: Redis;
  let prisma: PrismaServicio;
  let requisitos: Requisito[];

  /** Verifica para la bodega (LIC-09), sube un PDF por requisito y presenta la solicitud. */
  const presentarBodega = async (identidad: Record<string, unknown>) => {
    const { token } = await confirmarIdentidad(app, redis, {
      ...identidad,
      codigoReceta: 'LIC-09',
    });
    const documentos = await Promise.all(
      requisitos
        .filter((requisito) => requisito.condicion === 'SIEMPRE')
        .map(async (requisito) => ({
          requisitoId: requisito.id,
          documentoId: await subirPdf(app, token),
        })),
    );
    return request(app.getHttpServer())
      .post('/api/v1/expedientes')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', randomUUID())
      .send({
        codigoReceta: 'LIC-09',
        identidad,
        nombreTitular: 'Bodeguera de Prueba',
        giro: 'Bodega',
        direccion: 'Jr. Ficticio 456, Huanta',
        zona: 'Centro',
        areaM2: 30,
        documentos,
      });
  };

  /** Lo que quedó guardado del expediente (solo lo que no es un dato personal en claro). */
  const guardado = (numero: string) =>
    prisma.expediente.findUniqueOrThrow({
      where: { numero },
      select: {
        tipo_persona: true,
        documento_de: true,
        ruc_cifrado: true,
        ruc_hmac: true,
        receta_al_presentar: true,
      },
    });

  beforeAll(async () => {
    ({ app } = (await crearAplicacionDePrueba()) as { app: INestApplication<App> });
    redis = app.get<Redis>(REDIS_CLIENTE);
    prisma = app.get(PrismaServicio);
    const ficha = await request(app.getHttpServer()).get('/api/v1/catalogo/recetas/LIC-09');
    requisitos = (ficha.body as { requisitos: Requisito[] }).requisitos;
  });

  beforeEach(async () => {
    await limpiarTramites(prisma);
    await limpiarClavesSeguridad(redis);
  });

  afterAll(async () => {
    await limpiarTramites(prisma);
    await limpiarSeguridad(prisma);
    await limpiarClavesSeguridad(redis);
    await app.close();
  });

  it('el catálogo publica que la bodega no exige RUC y la de riesgo bajo sí', async () => {
    const respuesta = await request(app.getHttpServer()).get('/api/v1/catalogo/recetas');
    const exigeRuc = new Map(
      (respuesta.body as { codigo: string; exigeRuc: boolean }[]).map((receta) => [
        receta.codigo,
        receta.exigeRuc,
      ]),
    );

    expect(exigeRuc.get('LIC-09')).toBe(false);
    expect(exigeRuc.get('LIC-01')).toBe(true);
    await esperarCumpleContrato('get', '/catalogo/recetas', respuesta);
  });

  it('con el DNI y su fecha de emisión, sin RUC, presenta la bodega y no queda RUC guardado', async () => {
    const respuesta = await presentarBodega(BODEGUERA_SIN_RUC);

    expect(respuesta.status).toBe(201);
    await esperarCumpleContrato('post', '/expedientes', respuesta);
    const fila = await guardado((respuesta.body as { numero: string }).numero);
    expect(fila).toMatchObject({
      tipo_persona: 'NATURAL',
      documento_de: 'TITULAR',
      ruc_cifrado: null,
      ruc_hmac: null,
    });
    expect((fila.receta_al_presentar as { exigeRuc: boolean }).exigeRuc).toBe(false);
  });

  it('con el carné de extranjería, sin RUC, también la presenta', async () => {
    const respuesta = await presentarBodega(EXTRANJERO_SIN_RUC);

    expect(respuesta.status).toBe(201);
  });

  it('si da un RUC de persona natural, también se acepta y se guarda cifrado', async () => {
    const respuesta = await presentarBodega(TITULAR_PRUEBA_1);

    expect(respuesta.status).toBe(201);
    const fila = await guardado((respuesta.body as { numero: string }).numero);
    expect(fila.ruc_hmac).not.toBeNull();
  });
});
