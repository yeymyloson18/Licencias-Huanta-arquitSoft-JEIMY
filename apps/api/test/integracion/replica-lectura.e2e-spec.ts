import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type Redis from 'ioredis';
import type { App } from 'supertest/types';
import type { ProtectorDatos } from '../../src/compartido/dominio/protector-datos';
import {
  CLIENTE_LECTURA,
  ClienteLectura,
  type ClientePrisma,
  type RegistroAvisos,
} from '../../src/compartido/infraestructura/cliente-lectura';
import { PrismaServicio } from '../../src/compartido/infraestructura/prisma.servicio';
import { PROTECTOR_DATOS } from '../../src/compartido/infraestructura/protector-datos-aes-gcm';
import { REDIS_CLIENTE } from '../../src/compartido/infraestructura/redis.proveedor';
import { clienteConRoles } from '../apoyo/admin-prueba';
import { crearAplicacionDePrueba } from '../apoyo/aplicacion-prueba';
import { limpiarPagos } from '../apoyo/evaluacion-prueba';
import { limpiarTramites, sembrarExpediente } from '../apoyo/expedientes-prueba';
import { limpiar006 } from '../apoyo/itse-prueba';
import { limpiarSeguridad } from '../apoyo/limpiar-seguridad';
import { limpiarClavesSeguridad } from '../apoyo/redis-prueba';

// 021 (historias 1 y 2): el tablero lee de la réplica de lectura y, si la réplica no responde, de la
// principal sin error. En el CI hay una sola base: la "réplica sana" apunta a la misma base y la
// "réplica caída" a un puerto donde no escucha nadie. Datos FICTICIOS.

const lima = (fechaHora: string) => new Date(`${fechaHora}-05:00`);
const URL_CAIDA = 'postgresql://licencias:ficticia@127.0.0.1:1/licencias?connect_timeout=2';

class RegistroFalso implements RegistroAvisos {
  readonly avisos: string[] = [];
  warn(mensaje: string): void {
    this.avisos.push(mensaje);
  }
  log(): void {
    // Sin efecto en la prueba.
  }
}

/** Cliente de lectura que cuenta en qué base se ejecutó cada consulta. */
class ClienteContado extends ClienteLectura {
  readonly usos = { replica: 0, principal: 0 };

  constructor(
    principal: ClientePrisma,
    private readonly replicaPrueba: ClientePrisma,
    registro: RegistroAvisos,
  ) {
    super(principal, replicaPrueba, registro);
  }

  override leer<T>(consulta: (cliente: ClientePrisma) => Promise<T>): Promise<T> {
    return super.leer((cliente) => {
      if (cliente === this.replicaPrueba) {
        this.usos.replica += 1;
      } else {
        this.usos.principal += 1;
      }
      return consulta(cliente);
    });
  }
}

const levantar = async (urlReplica: string, registro: RegistroFalso) => {
  let contado: ClienteContado | undefined;
  const { app } = (await crearAplicacionDePrueba({
    ajustar: (constructor) =>
      constructor.overrideProvider(CLIENTE_LECTURA).useFactory({
        inject: [PrismaServicio],
        factory: (prisma: PrismaServicio) => {
          contado = new ClienteContado(
            prisma,
            new PrismaClient({ datasourceUrl: urlReplica }),
            registro,
          );
          return contado;
        },
      }),
  })) as { app: INestApplication<App> };
  if (contado === undefined) {
    throw new Error('No se creó el cliente de lectura de la prueba');
  }
  return { app, contado };
};

describe('Réplica de lectura para el tablero (021)', () => {
  const urlBase = process.env.DATABASE_URL ?? '';
  let app: INestApplication<App>;
  let prisma: PrismaServicio;
  let redis: Redis;

  const preparar = async (aplicacion: INestApplication<App>) => {
    prisma = aplicacion.get(PrismaServicio);
    redis = aplicacion.get<Redis>(REDIS_CLIENTE);
    const protector = aplicacion.get<ProtectorDatos>(PROTECTOR_DATOS);
    await limpiarClavesSeguridad(redis);
    await limpiar006(prisma);
    await limpiarPagos(prisma);
    await limpiarTramites(prisma);
    for (const clave of await redis.keys('rep:*')) {
      await redis.del(clave);
    }
    await sembrarExpediente(prisma, protector, {
      codigoReceta: 'LIC-02',
      presentadoEn: lima('2026-10-05T09:00:00'),
    });
    return clienteConRoles(aplicacion, prisma, redis, ['JEFATURA']);
  };

  const cerrar = async () => {
    for (const clave of await redis.keys('rep:*')) {
      await redis.del(clave);
    }
    await limpiar006(prisma);
    await limpiarPagos(prisma);
    await limpiarTramites(prisma);
    await limpiarSeguridad(prisma);
    await limpiarClavesSeguridad(redis);
    await app.close();
  };

  describe('con la réplica sana', () => {
    const registro = new RegistroFalso();
    let contado: ClienteContado;

    beforeAll(async () => {
      ({ app, contado } = await levantar(urlBase, registro));
    });

    afterAll(cerrar);

    it('el tablero lee de la réplica y no usa la principal para los reportes', async () => {
      const jefatura = await preparar(app);

      const respuesta = await jefatura.pedir(
        'get',
        '/reportes/tablero?desde=2026-10-01&hasta=2026-10-31',
      );

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toMatchObject({ expedientesPorEstado: { REGISTRADO: 1 } });
      expect(contado.usos.replica).toBeGreaterThan(0);
      expect(contado.usos.principal).toBe(0);
      expect(registro.avisos).toEqual([]);
    });
  });

  describe('con la réplica caída', () => {
    const registro = new RegistroFalso();
    let contado: ClienteContado;

    beforeAll(async () => {
      ({ app, contado } = await levantar(URL_CAIDA, registro));
    });

    afterAll(cerrar);

    it('el tablero responde 200 con datos de la principal y avisa una vez, sin la cadena', async () => {
      const jefatura = await preparar(app);

      const respuesta = await jefatura.pedir(
        'get',
        '/reportes/tablero?desde=2026-10-01&hasta=2026-10-31',
      );

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toMatchObject({ expedientesPorEstado: { REGISTRADO: 1 } });
      expect(contado.usos.principal).toBeGreaterThan(0);
      expect(registro.avisos).toHaveLength(1);
      expect(registro.avisos[0]).not.toContain('ficticia');
      expect(registro.avisos[0]).not.toContain('127.0.0.1');
    });
  });
});
