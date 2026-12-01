import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type Redis from 'ioredis';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaServicio } from '../../src/compartido/infraestructura/prisma.servicio';
import { REDIS_CLIENTE } from '../../src/compartido/infraestructura/redis.proveedor';
import { clienteConRoles, type ClienteConSesion } from '../apoyo/admin-prueba';
import { crearAplicacionDePrueba } from '../apoyo/aplicacion-prueba';
import { limpiarTramites } from '../apoyo/expedientes-prueba';
import {
  confirmarIdentidad,
  REPRESENTANTE_LEGAL_EMPRESA,
  subirPdf,
} from '../apoyo/identidad-prueba';
import { limpiarSeguridad } from '../apoyo/limpiar-seguridad';
import { limpiarClavesSeguridad } from '../apoyo/redis-prueba';
import { esperarCumpleContrato } from '../apoyo/validarContrato';

// Historia 2 de la 016 (T022): una empresa se identifica con su RUC 20 y el DNI de su representante
// legal (TUPA pág. 368), presenta con su razón social, se ve en la bandeja con la empresa como titular
// y se consulta con el RUC o con el documento. Servicio de identificación simulado y datos FICTICIOS
// (specs/016-tipo-persona-ruc-bodega/quickstart.md, escenario 2).

interface Requisito {
  id: number;
  condicion: string;
}

const RECETA = 'LIC-01';
const RAZON_SOCIAL = 'Empresa Ficticia de Prueba S.A.C.';
const NOMBRE_REPRESENTANTE = 'Representante Legal de Prueba';

describe('La persona jurídica (016, historia 2)', () => {
  let app: INestApplication<App>;
  let redis: Redis;
  let prisma: PrismaServicio;
  let requisitos: Requisito[];
  let mesaDePartes: ClienteConSesion;

  /** Verifica como la empresa, sube un PDF por requisito y presenta con los datos que se den. */
  const presentar = async (datos: Record<string, unknown>) => {
    const { token } = await confirmarIdentidad(app, redis, {
      ...REPRESENTANTE_LEGAL_EMPRESA,
      codigoReceta: RECETA,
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
        codigoReceta: RECETA,
        identidad: REPRESENTANTE_LEGAL_EMPRESA,
        nombreTitular: NOMBRE_REPRESENTANTE,
        giro: 'Venta de artículos de oficina',
        direccion: 'Av. Ficticia 789, Huanta',
        zona: 'Centro',
        areaM2: 80,
        documentos,
        ...datos,
      });
  };

  /** Presenta con la razón social y devuelve el número del expediente. */
  const presentarEmpresa = async (): Promise<string> => {
    const respuesta = await presentar({ razonSocial: RAZON_SOCIAL });
    expect(respuesta.status).toBe(201);
    return (respuesta.body as { numero: string }).numero;
  };

  const consultar = (numeroExpediente: string, documento: string) =>
    request(app.getHttpServer())
      .post('/api/v1/expedientes/consultar')
      .set('X-Forwarded-For', '203.0.113.16')
      .send({ numeroExpediente, documento });

  beforeAll(async () => {
    ({ app } = (await crearAplicacionDePrueba()) as { app: INestApplication<App> });
    redis = app.get<Redis>(REDIS_CLIENTE);
    prisma = app.get(PrismaServicio);
    const ficha = await request(app.getHttpServer()).get(`/api/v1/catalogo/recetas/${RECETA}`);
    requisitos = (ficha.body as { requisitos: Requisito[] }).requisitos;
    mesaDePartes = await clienteConRoles(app, prisma, redis, ['MESA_PARTES']);
  });

  beforeEach(async () => {
    await limpiarTramites(prisma);
    for (const clave of await redis.keys('dev:otp:*')) {
      await redis.del(clave);
    }
    const contadores = await redis.keys('lim:*');
    if (contadores.length > 0) {
      await redis.del(...contadores);
    }
  });

  afterAll(async () => {
    await limpiarTramites(prisma);
    await limpiarSeguridad(prisma);
    await limpiarClavesSeguridad(redis);
    await app.close();
  });

  it('sin razón social responde 422 en razonSocial y no registra nada', async () => {
    const respuesta = await presentar({ razonSocial: null });

    expect(respuesta.status).toBe(422);
    await esperarCumpleContrato('post', '/expedientes', respuesta);
    expect((respuesta.body as { errores: { campo: string }[] }).errores).toEqual([
      expect.objectContaining({ campo: 'razonSocial' }),
    ]);
    expect(await prisma.expediente.count()).toBe(0);
  });

  it('con razón social presenta, y el documento queda como el del representante legal', async () => {
    const respuesta = await presentar({ razonSocial: RAZON_SOCIAL });

    expect(respuesta.status).toBe(201);
    await esperarCumpleContrato('post', '/expedientes', respuesta);
    const fila = await prisma.expediente.findUniqueOrThrow({
      where: { numero: (respuesta.body as { numero: string }).numero },
      select: { tipo_persona: true, documento_de: true, razon_social: true, ruc_hmac: true },
    });
    expect(fila).toMatchObject({
      tipo_persona: 'JURIDICA',
      documento_de: 'REPRESENTANTE_LEGAL',
      razon_social: RAZON_SOCIAL,
    });
    expect(fila.ruc_hmac).not.toBeNull();
  });

  it('la consulta pública responde con el RUC de la empresa y con el DNI del representante', async () => {
    const numero = await presentarEmpresa();

    const conRuc = await consultar(numero, REPRESENTANTE_LEGAL_EMPRESA.ruc);
    const conDni = await consultar(numero, REPRESENTANTE_LEGAL_EMPRESA.numeroDocumento);

    expect([conRuc.status, conDni.status]).toEqual([200, 200]);
    await esperarCumpleContrato('post', '/expedientes/consultar', conRuc);
    expect(JSON.stringify(conRuc.body)).not.toContain(RAZON_SOCIAL);
  });

  it('la bandeja y el detalle muestran la empresa como titular y al representante legal, sin el documento', async () => {
    const numero = await presentarEmpresa();

    const bandeja = await mesaDePartes.pedir('get', '/expedientes');
    const detalle = await mesaDePartes.pedir('get', `/expedientes/${numero}`);

    expect(bandeja.status).toBe(200);
    await esperarCumpleContrato('get', '/expedientes', bandeja);
    expect((bandeja.body as { datos: unknown[] }).datos).toEqual([
      expect.objectContaining({
        numero,
        razonSocial: RAZON_SOCIAL,
        nombreTitular: NOMBRE_REPRESENTANTE,
        tipoPersona: 'JURIDICA',
        documentoDe: 'REPRESENTANTE_LEGAL',
      }),
    ]);
    expect(detalle.status).toBe(200);
    await esperarCumpleContrato('get', '/expedientes/{numeroExpediente}', detalle);
    expect(detalle.body).toMatchObject({
      razonSocial: RAZON_SOCIAL,
      nombreTitular: NOMBRE_REPRESENTANTE,
      tipoPersona: 'JURIDICA',
      documentoDe: 'REPRESENTANTE_LEGAL',
    });
    const texto = JSON.stringify([bandeja.body, detalle.body]);
    expect(texto).not.toContain(REPRESENTANTE_LEGAL_EMPRESA.numeroDocumento);
    expect(texto).not.toContain(REPRESENTANTE_LEGAL_EMPRESA.ruc);
  });
});
