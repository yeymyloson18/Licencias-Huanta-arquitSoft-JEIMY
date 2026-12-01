import type { INestApplication } from '@nestjs/common';
import type Redis from 'ioredis';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { ProtectorDatos } from '../../src/compartido/dominio/protector-datos';
import { PrismaServicio } from '../../src/compartido/infraestructura/prisma.servicio';
import { PROTECTOR_DATOS } from '../../src/compartido/infraestructura/protector-datos-aes-gcm';
import { REDIS_CLIENTE } from '../../src/compartido/infraestructura/redis.proveedor';
import { clienteConRoles, type ClienteConSesion } from '../apoyo/admin-prueba';
import { crearAplicacionDePrueba } from '../apoyo/aplicacion-prueba';
import { llevarAEstado } from '../apoyo/evaluacion-prueba';
import { limpiarTramites, sembrarExpediente } from '../apoyo/expedientes-prueba';
import {
  BODEGUERA_SIN_RUC,
  confirmarIdentidad,
  confirmarParaSubsanar,
  REPRESENTANTE_LEGAL_EMPRESA,
  sinTipoPersona,
  subirPdf,
  TITULAR_EXTRANJERO,
  TITULAR_PRUEBA_1,
  verificarParaSubsanar,
} from '../apoyo/identidad-prueba';
import { limpiarSeguridad } from '../apoyo/limpiar-seguridad';
import { limpiarClavesSeguridad } from '../apoyo/redis-prueba';
import { esperarCumpleContrato } from '../apoyo/validarContrato';

// Historia 4 de la 005: subsanar la observación (CU05). Desde la 016 (historia 4) la identidad se
// confirma para subsanar ESE expediente (`proposito: SUBSANAR`), sin licencia ni tipo de persona, y el
// permiso solo sirve para él. Datos FICTICIOS del simulado.

const MENSAJE_NO_COINCIDE = 'Los datos no coinciden con el servicio de identificación';

/** Un extranjero sin RUC que existe en el simulado pero no es el titular de la bodega. */
const EXTRANJERO_DE_OTRO = {
  tipoPersona: 'NATURAL',
  tipoDocumento: 'CE',
  numeroDocumento: '000654321',
  celular: '987000005',
} as const;

describe('Subsanación de la observación (historia 4 de la 005)', () => {
  let app: INestApplication<App>;
  let redis: Redis;
  let prisma: PrismaServicio;
  let protector: ProtectorDatos;
  let mesa: ClienteConSesion;
  let evaluador: ClienteConSesion;

  /** Expediente OBSERVADO con su observación pendiente y el id de un requisito de su receta. */
  const observado = async (
    estado: 'OBSERVADO' | 'REGISTRADO' = 'OBSERVADO',
    opciones: Parameters<typeof sembrarExpediente>[2] = {},
  ) => {
    const { id, numero } = await sembrarExpediente(prisma, protector, opciones);
    await llevarAEstado(prisma, numero, estado);
    await prisma.observacion.create({
      data: {
        expediente_id: id,
        descripcion: 'Falta el croquis',
        creada_por: evaluador.usuario.id,
      },
    });
    const fila = await prisma.expediente.findUniqueOrThrow({ where: { id } });
    const receta = fila.receta_al_presentar as { requisitos: { id: number }[] };
    return { id, numero, requisitoId: receta.requisitos[0]?.id ?? 0 };
  };

  const subsanar = (numero: string, token: string, cuerpo: object) =>
    request(app.getHttpServer())
      .post(`/api/v1/expedientes/${numero}/subsanar`)
      .set('Authorization', `Bearer ${token}`)
      .send(cuerpo);

  beforeAll(async () => {
    ({ app } = (await crearAplicacionDePrueba()) as { app: INestApplication<App> });
    redis = app.get<Redis>(REDIS_CLIENTE);
    prisma = app.get(PrismaServicio);
    protector = app.get<ProtectorDatos>(PROTECTOR_DATOS);
    await limpiarClavesSeguridad(redis);
    mesa = await clienteConRoles(app, prisma, redis, ['MESA_PARTES']);
    evaluador = await clienteConRoles(app, prisma, redis, ['EVALUADOR']);
  });

  beforeEach(async () => {
    await limpiarTramites(prisma);
    // Cada prueba verifica identidades: los contadores de intentos y envíos empiezan en cero.
    for (const patron of ['lim:*', 'dev:otp:*']) {
      const claves = await redis.keys(patron);
      if (claves.length > 0) {
        await redis.del(...claves);
      }
    }
  });

  afterAll(async () => {
    await limpiarTramites(prisma);
    await limpiarSeguridad(prisma);
    await limpiarClavesSeguridad(redis);
    await app.close();
  });

  it('el titular confirma su identidad, sube y subsana: vuelve a EN_EVALUACION', async () => {
    const { id, numero, requisitoId } = await observado();
    const { token } = await confirmarParaSubsanar(app, redis, numero, TITULAR_PRUEBA_1);
    const documentoId = await subirPdf(app, token);

    const respuesta = await subsanar(numero, token, {
      identidad: sinTipoPersona(TITULAR_PRUEBA_1),
      documentos: [{ requisitoId, documentoId }],
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['cache-control']).toBe('no-store');
    await esperarCumpleContrato('post', '/expedientes/{numeroExpediente}/subsanar', respuesta);
    expect(respuesta.body).toMatchObject({ numero, estado: 'EN_EVALUACION' });
    const expediente = await prisma.expediente.findUniqueOrThrow({
      where: { id },
      include: { documento: true, observacion: true },
    });
    expect(expediente.estado).toBe('EN_EVALUACION');
    expect(expediente.documento).toHaveLength(1);
    expect(expediente.observacion[0]?.subsanada_en).not.toBeNull();
    expect(await prisma.documento_temporal.count({ where: { id: documentoId } })).toBe(0);
    expect(
      await prisma.auditoriaTramites.findFirst({ where: { numero_expediente: numero } }),
    ).toMatchObject({ accion: 'SUBSANAR', usuario_id: null });
    expect(
      await prisma.evento_pendiente.count({ where: { tipo: 'EstadoExpedienteCambiado' } }),
    ).toBe(1);
  });

  it('con la identidad de otra persona responde 403 sin revelar nada', async () => {
    const { numero, requisitoId } = await observado();
    // 016: la otra persona solo puede confirmar su identidad para SU expediente observado.
    const propio = await observado('OBSERVADO', {
      tipoDocumento: 'CE',
      documento: TITULAR_EXTRANJERO.numeroDocumento,
      ruc: TITULAR_EXTRANJERO.ruc,
    });
    const { token } = await confirmarParaSubsanar(app, redis, propio.numero, TITULAR_EXTRANJERO);
    const documentoId = await subirPdf(app, token);

    const respuesta = await subsanar(numero, token, {
      identidad: sinTipoPersona(TITULAR_EXTRANJERO),
      documentos: [{ requisitoId, documentoId }],
    });

    expect(respuesta.status).toBe(403);
    expect(JSON.stringify(respuesta.body)).not.toMatch(/OBSERVADO|40000001|Titular/);
    expect((await prisma.expediente.findUniqueOrThrow({ where: { numero } })).estado).toBe(
      'OBSERVADO',
    );
  });

  it('mesa de partes subsana con sus documentos', async () => {
    const { numero, requisitoId } = await observado();
    const documentoId = await subirPdf(app, mesa.token);

    const respuesta = await subsanar(numero, mesa.token, {
      documentos: [{ requisitoId, documentoId }],
    });

    expect(respuesta.status).toBe(200);
    expect(
      await prisma.auditoriaTramites.findFirst({ where: { numero_expediente: numero } }),
    ).toMatchObject({ accion: 'SUBSANAR', usuario_id: mesa.usuario.id });
  });

  it('el evaluador no puede subsanar (403)', async () => {
    const { numero, requisitoId } = await observado();

    const respuesta = await subsanar(numero, evaluador.token, {
      documentos: [{ requisitoId, documentoId: '00000000-0000-4000-8000-000000000d01' }],
    });

    expect(respuesta.status).toBe(403);
  });

  it('un expediente que no está OBSERVADO responde 409', async () => {
    const { numero, requisitoId } = await observado('REGISTRADO');
    const documentoId = await subirPdf(app, mesa.token);

    const respuesta = await subsanar(numero, mesa.token, {
      documentos: [{ requisitoId, documentoId }],
    });

    expect(respuesta.status).toBe(409);
    await esperarCumpleContrato('post', '/expedientes/{numeroExpediente}/subsanar', respuesta);
  });

  it('sin documentos responde 422', async () => {
    const { numero } = await observado();

    const respuesta = await subsanar(numero, mesa.token, { documentos: [] });

    expect(respuesta.status).toBe(422);
  });

  describe('subsanar y consultar sin RUC (016, historia 4)', () => {
    /** La bodega (LIC-09) de la bodeguera sin RUC, observada. */
    const bodegaObservada = () =>
      observado('OBSERVADO', {
        codigoReceta: 'LIC-09',
        documento: BODEGUERA_SIN_RUC.numeroDocumento,
        ruc: null,
      });

    const esGenerico = (respuesta: request.Response) => {
      expect(respuesta.status).toBe(422);
      expect((respuesta.body as { errores: unknown[] }).errores).toEqual([
        { campo: 'identidad', mensaje: MENSAJE_NO_COINCIDE },
      ]);
    };

    it('la bodega sin RUC observada se verifica con el DNI, sin RUC, y se subsana (SC-007)', async () => {
      const { numero, requisitoId } = await bodegaObservada();

      const verificada = await verificarParaSubsanar(app, numero, BODEGUERA_SIN_RUC);
      expect(verificada.status).toBe(200);
      await esperarCumpleContrato('post', '/identidad/verificar', verificada);

      const { token } = await confirmarParaSubsanar(app, redis, numero, BODEGUERA_SIN_RUC);
      const carga = JSON.parse(
        Buffer.from(token.split('.')[1] ?? '', 'base64url').toString(),
      ) as Record<string, unknown>;
      expect(carga).toMatchObject({ prp: 'SUBSANAR', ref: numero });
      const documentoId = await subirPdf(app, token);

      const respuesta = await subsanar(numero, token, {
        identidad: sinTipoPersona(BODEGUERA_SIN_RUC),
        documentos: [{ requisitoId, documentoId }],
      });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toMatchObject({ numero, estado: 'EN_EVALUACION' });
    });

    it('el mismo permiso en otro expediente observado responde 403 sin revelar nada (SC-008)', async () => {
      const { numero } = await bodegaObservada();
      const otro = await bodegaObservada();
      const { token } = await confirmarParaSubsanar(app, redis, numero, BODEGUERA_SIN_RUC);
      const documentoId = await subirPdf(app, token);

      const respuesta = await subsanar(otro.numero, token, {
        identidad: sinTipoPersona(BODEGUERA_SIN_RUC),
        documentos: [{ requisitoId: otro.requisitoId, documentoId }],
      });

      expect(respuesta.status).toBe(403);
      await esperarCumpleContrato('post', '/expedientes/{numeroExpediente}/subsanar', respuesta);
      expect(JSON.stringify(respuesta.body)).not.toMatch(/OBSERVADO|40000003|LIC-09|EXP-/);
      expect(
        (await prisma.expediente.findUniqueOrThrow({ where: { numero: otro.numero } })).estado,
      ).toBe('OBSERVADO');
    });

    it('el permiso de subsanar no sirve para presentar una solicitud nueva (403 permiso-no-valido)', async () => {
      const { numero } = await bodegaObservada();
      const { token } = await confirmarParaSubsanar(app, redis, numero, BODEGUERA_SIN_RUC);
      const antes = await prisma.expediente.count();

      const respuesta = await request(app.getHttpServer())
        .post('/api/v1/expedientes')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', '00000000-0000-4000-8000-0000000016a4')
        .send({
          codigoReceta: 'LIC-09',
          identidad: BODEGUERA_SIN_RUC,
          nombreTitular: 'Bodeguera de Prueba',
          giro: 'Bodega',
          direccion: 'Jr. Ficticio 456, Huanta',
          zona: 'Centro',
          areaM2: 30,
          documentos: [],
        });

      expect(respuesta.status).toBe(403);
      expect((respuesta.body as { type: string }).type).toMatch(/permiso-no-valido$/);
      expect(await prisma.expediente.count()).toBe(antes);
    });

    it('un permiso de presentar no sirve para subsanar (403)', async () => {
      const { numero, requisitoId } = await observado();
      const { token } = await confirmarIdentidad(app, redis, TITULAR_PRUEBA_1);
      const documentoId = await subirPdf(app, token);

      const respuesta = await subsanar(numero, token, {
        identidad: sinTipoPersona(TITULAR_PRUEBA_1),
        documentos: [{ requisitoId, documentoId }],
      });

      expect(respuesta.status).toBe(403);
      expect((await prisma.expediente.findUniqueOrThrow({ where: { numero } })).estado).toBe(
        'OBSERVADO',
      );
    });

    it.each([
      ['un número que no existe', 'inexistente'],
      ['un expediente que no está observado', 'registrado'],
      ['un documento que no es del titular', 'ajeno'],
    ] as const)('verificar con %s responde el 422 genérico, sin enviar código', async (_, caso) => {
      const bodega = await bodegaObservada();
      const registrado = await observado('REGISTRADO', {
        codigoReceta: 'LIC-09',
        documento: BODEGUERA_SIN_RUC.numeroDocumento,
        ruc: null,
      });
      const numero = {
        inexistente: 'EXP-2026-999999',
        registrado: registrado.numero,
        ajeno: bodega.numero,
      }[caso];
      const identidad = caso === 'ajeno' ? EXTRANJERO_DE_OTRO : BODEGUERA_SIN_RUC;

      const respuesta = await verificarParaSubsanar(app, numero, identidad);

      esGenerico(respuesta);
      await esperarCumpleContrato('post', '/identidad/verificar', respuesta);
      expect(JSON.stringify(respuesta.body)).not.toMatch(/OBSERVADO|REGISTRADO|40000003|LIC-09/);
      expect(await redis.keys('dev:otp:*')).toEqual([]);
    });

    describe('expediente de una persona jurídica', () => {
      const empresaObservada = () =>
        observado('OBSERVADO', {
          tipoPersona: 'JURIDICA',
          documento: REPRESENTANTE_LEGAL_EMPRESA.numeroDocumento,
          ruc: REPRESENTANTE_LEGAL_EMPRESA.ruc,
        });

      it('sin RUC responde el 422 genérico, sin decir que el expediente lo exige', async () => {
        const { numero } = await empresaObservada();
        const { ruc: _sinRuc, ...sinRuc } = REPRESENTANTE_LEGAL_EMPRESA;

        esGenerico(await verificarParaSubsanar(app, numero, sinRuc));
        expect(await redis.keys('dev:otp:*')).toEqual([]);
      });

      it('con su RUC 20 y el DNI del representante legal responde 200', async () => {
        const { numero } = await empresaObservada();

        const respuesta = await verificarParaSubsanar(app, numero, REPRESENTANTE_LEGAL_EMPRESA);

        expect(respuesta.status).toBe(200);
      });
    });
  });
});
