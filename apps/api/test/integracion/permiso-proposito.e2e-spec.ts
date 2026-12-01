import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type Redis from 'ioredis';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaServicio } from '../../src/compartido/infraestructura/prisma.servicio';
import { REDIS_CLIENTE } from '../../src/compartido/infraestructura/redis.proveedor';
import { crearAplicacionDePrueba } from '../apoyo/aplicacion-prueba';
import { cambiarExigeRuc } from '../apoyo/catalogo-prueba';
import { limpiarTramites } from '../apoyo/expedientes-prueba';
import {
  BODEGUERA_SIN_RUC,
  confirmarIdentidad,
  PDF_PRUEBA,
  subirPdf,
  TITULAR_PRUEBA_1,
} from '../apoyo/identidad-prueba';
import { limpiarSeguridad } from '../apoyo/limpiar-seguridad';
import { limpiarClavesSeguridad } from '../apoyo/redis-prueba';
import { esperarCumpleContrato } from '../apoyo/validarContrato';

// Historia 3 de la 016 (T029, T030 y T034): el permiso solo sirve para lo que se pidió (research
// R-07, SC-003). Un permiso obtenido sin RUC para la bodega no sirve para presentar una licencia que
// exige RUC, ni para subir documentos si la receta del permiso pasó a exigirlo. Servicio de
// identificación simulado y datos FICTICIOS (specs/016-tipo-persona-ruc-bodega/quickstart.md,
// escenario 3).

interface Requisito {
  id: number;
  condicion: string;
}

const TIPO_PERMISO_NO_VALIDO = 'https://licencias.example.pe/errores/permiso-no-valido';

describe('El permiso solo sirve para lo que se pidió (016, historia 3)', () => {
  let app: INestApplication<App>;
  let redis: Redis;
  let prisma: PrismaServicio;

  const requisitosDe = async (codigo: string): Promise<Requisito[]> => {
    const ficha = await request(app.getHttpServer()).get(`/api/v1/catalogo/recetas/${codigo}`);
    return (ficha.body as { requisitos: Requisito[] }).requisitos;
  };

  /** Sube un PDF por cada requisito que siempre se pide y devuelve los adjuntos. */
  const subirRequisitos = async (token: string, codigoReceta: string) =>
    Promise.all(
      (await requisitosDe(codigoReceta))
        .filter((requisito) => requisito.condicion === 'SIEMPRE')
        .map(async (requisito) => ({
          requisitoId: requisito.id,
          documentoId: await subirPdf(app, token),
        })),
    );

  const enviar = (
    token: string,
    codigoReceta: string,
    identidad: Record<string, unknown>,
    documentos: readonly unknown[],
    claveIdempotencia = randomUUID(),
  ) =>
    request(app.getHttpServer())
      .post('/api/v1/expedientes')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', claveIdempotencia)
      .send({
        codigoReceta,
        identidad,
        nombreTitular: 'Titular de Prueba',
        giro: 'Bodega',
        direccion: 'Jr. Ficticio 456, Huanta',
        zona: 'Centro',
        areaM2: 30,
        documentos,
      });

  const presentar = async (
    token: string,
    codigoReceta: string,
    identidad: Record<string, unknown>,
    claveIdempotencia = randomUUID(),
  ) =>
    enviar(
      token,
      codigoReceta,
      identidad,
      await subirRequisitos(token, codigoReceta),
      claveIdempotencia,
    );

  /** Permiso de presentar la bodega (LIC-09) obtenido sin RUC. */
  const permisoBodegaSinRuc = async () =>
    (await confirmarIdentidad(app, redis, { ...BODEGUERA_SIN_RUC, codigoReceta: 'LIC-09' })).token;

  const subirConPermiso = (token: string) =>
    request(app.getHttpServer())
      .post('/api/v1/documentos')
      .set('Authorization', `Bearer ${token}`)
      .attach('archivo', PDF_PRUEBA, 'solicitud.pdf');

  /** Ni el documento, ni el RUC, ni el celular aparecen en la respuesta (principio VII, T034). */
  const sinDatosPersonales = (cuerpo: unknown) => {
    const texto = JSON.stringify(cuerpo);
    for (const dato of [
      BODEGUERA_SIN_RUC.numeroDocumento,
      BODEGUERA_SIN_RUC.celular,
      TITULAR_PRUEBA_1.ruc,
    ]) {
      expect(texto).not.toContain(dato);
    }
  };

  beforeAll(async () => {
    ({ app } = (await crearAplicacionDePrueba()) as { app: INestApplication<App> });
    redis = app.get<Redis>(REDIS_CLIENTE);
    prisma = app.get(PrismaServicio);
  });

  beforeEach(async () => {
    await limpiarTramites(prisma);
    await limpiarClavesSeguridad(redis);
  });

  afterEach(async () => {
    // Aunque una prueba falle a mitad de camino, la bodega vuelve a no exigir RUC.
    await cambiarExigeRuc(prisma, redis, 'LIC-09', false);
  });

  afterAll(async () => {
    await limpiarTramites(prisma);
    await limpiarSeguridad(prisma);
    await limpiarClavesSeguridad(redis);
    await app.close();
  });

  it('el permiso sin RUC de la bodega no sirve para la licencia de riesgo bajo: 403 sin registrar nada (SC-003)', async () => {
    const token = await permisoBodegaSinRuc();
    const clave = randomUUID();

    const respuesta = await presentar(token, 'LIC-01', BODEGUERA_SIN_RUC, clave);

    expect(respuesta.status).toBe(403);
    expect((respuesta.body as { type: string }).type).toBe(TIPO_PERMISO_NO_VALIDO);
    await esperarCumpleContrato('post', '/expedientes', respuesta);
    sinDatosPersonales(respuesta.body);
    expect(await prisma.expediente.count()).toBe(0);
    expect(await prisma.clave_idempotencia.count({ where: { clave } })).toBe(0);

    // El permiso no se gastó: sigue sirviendo para la bodega, que es para lo que se pidió.
    expect((await presentar(token, 'LIC-09', BODEGUERA_SIN_RUC)).status).toBe(201);
  });

  it('si la bodega pasa a exigir RUC después de verificar, el permiso sin RUC ya no sirve para presentarla', async () => {
    const token = await permisoBodegaSinRuc();
    const documentos = await subirRequisitos(token, 'LIC-09');
    await cambiarExigeRuc(prisma, redis, 'LIC-09', true);

    const respuesta = await enviar(token, 'LIC-09', BODEGUERA_SIN_RUC, documentos);

    expect(respuesta.status).toBe(403);
    expect((respuesta.body as { type: string }).type).toBe(TIPO_PERMISO_NO_VALIDO);
    expect(await prisma.expediente.count()).toBe(0);
  });

  it.each([
    ['la licencia de riesgo bajo', 'LIC-01'],
    ['la bodega', 'LIC-09'],
  ])('un permiso con RUC sirve para %s', async (_, codigoReceta) => {
    const { token } = await confirmarIdentidad(app, redis, {
      ...TITULAR_PRUEBA_1,
      codigoReceta: 'LIC-01',
    });

    const respuesta = await presentar(token, codigoReceta, TITULAR_PRUEBA_1);

    expect(respuesta.status).toBe(201);
  });

  describe('subir documentos (T030)', () => {
    it('con el permiso sin RUC cuya receta pasó a exigir RUC responde 403 y no guarda nada', async () => {
      const token = await permisoBodegaSinRuc();
      await cambiarExigeRuc(prisma, redis, 'LIC-09', true);

      const respuesta = await subirConPermiso(token);

      expect(respuesta.status).toBe(403);
      expect((respuesta.body as { type: string }).type).toBe(TIPO_PERMISO_NO_VALIDO);
      await esperarCumpleContrato('post', '/documentos', respuesta);
      sinDatosPersonales(respuesta.body);
      expect(await prisma.documento_temporal.count()).toBe(0);
    });

    it('con el permiso sin RUC de la bodega, que no exige RUC, responde 201', async () => {
      const token = await permisoBodegaSinRuc();

      expect((await subirConPermiso(token)).status).toBe(201);
    });

    it('con un permiso con RUC responde 201', async () => {
      const { token } = await confirmarIdentidad(app, redis);

      expect((await subirConPermiso(token)).status).toBe(201);
    });
  });
});
