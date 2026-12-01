import type { INestApplication, INestApplicationContext } from '@nestjs/common';
import type { App } from 'supertest/types';
import type { ProtectorDatos } from '../../src/compartido/dominio/protector-datos';
import { PrismaServicio } from '../../src/compartido/infraestructura/prisma.servicio';
import { PROTECTOR_DATOS } from '../../src/compartido/infraestructura/protector-datos-aes-gcm';
import { ejecutarCompletarTipoPersona } from '../../src/modulos/tramites/presentacion/cli/completar-tipo-persona';
import { crearAplicacionDePrueba } from '../apoyo/aplicacion-prueba';
import { limpiarTramites, sembrarExpediente } from '../apoyo/expedientes-prueba';

// Comando del despliegue de la 016 (T005): completa el tipo de persona de los expedientes que la
// migración 0014 dejó como NATURAL/TITULAR. Datos FICTICIOS.

describe('Comando completar-tipo-persona (016)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaServicio;
  let protector: ProtectorDatos;

  /** Corre el comando sobre la aplicación de prueba y captura lo que escribe. */
  const ejecutar = async () => {
    const salida: string[] = [];
    const errores: string[] = [];
    const codigo = await ejecutarCompletarTipoPersona({
      escribir: (texto) => salida.push(texto),
      escribirError: (texto) => errores.push(texto),
      // El contexto es la aplicación de prueba: el comando no debe cerrarla.
      crearContexto: () =>
        Promise.resolve({
          get: (token: unknown) => app.get(token as string),
          close: () => Promise.resolve(),
        } as unknown as INestApplicationContext),
    });
    return { codigo, salida: salida.join(''), errores: errores.join('') };
  };

  beforeAll(async () => {
    ({ app } = (await crearAplicacionDePrueba()) as { app: INestApplication<App> });
    prisma = app.get(PrismaServicio);
    protector = app.get<ProtectorDatos>(PROTECTOR_DATOS);
  });

  beforeEach(async () => {
    await limpiarTramites(prisma);
  });

  afterAll(async () => {
    await limpiarTramites(prisma);
    await app.close();
  });

  it('marca como persona jurídica los expedientes con RUC 20 y deja los demás; repetirlo no cambia nada', async () => {
    // Los dos quedan como la migración los deja: NATURAL/TITULAR.
    const empresa = await sembrarExpediente(prisma, protector, {
      documento: '40000004',
      ruc: '20600000001',
    });
    const persona = await sembrarExpediente(prisma, protector);
    const sinRuc = await sembrarExpediente(prisma, protector, {
      codigoReceta: 'LIC-09',
      documento: '40000003',
      ruc: null,
    });

    const primera = await ejecutar();

    expect(primera.codigo).toBe(0);
    expect(primera.salida).toBe('Expedientes revisados: 2. Marcados como persona jurídica: 1.\n');
    const tipos = await prisma.expediente.findMany({
      where: { id: { in: [empresa.id, persona.id, sinRuc.id] } },
      select: { id: true, tipo_persona: true, documento_de: true },
    });
    const porId = new Map(tipos.map((fila) => [fila.id, fila]));
    expect(porId.get(empresa.id)).toMatchObject({
      tipo_persona: 'JURIDICA',
      documento_de: 'REPRESENTANTE_LEGAL',
    });
    expect(porId.get(persona.id)).toMatchObject({
      tipo_persona: 'NATURAL',
      documento_de: 'TITULAR',
    });
    expect(porId.get(sinRuc.id)).toMatchObject({
      tipo_persona: 'NATURAL',
      documento_de: 'TITULAR',
    });

    const segunda = await ejecutar();

    expect(segunda.salida).toBe('Expedientes revisados: 1. Marcados como persona jurídica: 0.\n');
    // Nunca escribe el RUC ni el documento.
    for (const valor of ['20600000001', '10400000011', '40000004']) {
      expect(primera.salida + primera.errores + segunda.salida).not.toContain(valor);
    }
  });
});
