import { Prisma } from '@prisma/client';
import {
  ClienteLectura,
  type ClientePrisma,
  esErrorDeConexion,
  type RegistroAvisos,
} from '../../../src/compartido/infraestructura/cliente-lectura';

// 021 (research R-03): lecturas de reportes en la réplica con respaldo en la principal.

const VERSION = '6.19.3';
const CADENA = 'postgresql://licencias:clave_muy_secreta@postgres-replica:5432/licencias';

const errorConocido = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError(`fallo ${CADENA}`, {
    code,
    clientVersion: VERSION,
    ...(meta === undefined ? {} : { meta }),
  });

const cliente = (nombre: string): ClientePrisma => ({ nombre }) as unknown as ClientePrisma;

class RegistroFalso implements RegistroAvisos {
  readonly avisos: string[] = [];
  readonly mensajes: string[] = [];
  warn(mensaje: string): void {
    this.avisos.push(mensaje);
  }
  log(mensaje: string): void {
    this.mensajes.push(mensaje);
  }
}

const nombreDe = (c: ClientePrisma): string => (c as unknown as { nombre: string }).nombre;

describe('esErrorDeConexion', () => {
  it.each(['P1001', 'P1002', 'P1008', 'P1017', 'P2024'])('reconoce el código %s', (code) => {
    expect(esErrorDeConexion(errorConocido(code))).toBe(true);
  });

  it('reconoce el error de inicialización de Prisma', () => {
    expect(
      esErrorDeConexion(new Prisma.PrismaClientInitializationError('no responde', VERSION)),
    ).toBe(true);
  });

  it('reconoce el conflicto con la recuperación de la réplica', () => {
    expect(esErrorDeConexion(errorConocido('P2010', { code: '40001' }))).toBe(true);
    expect(esErrorDeConexion(new Error('canceling statement due to conflict with recovery'))).toBe(
      true,
    );
  });

  it('no confunde otros errores con una caída', () => {
    expect(esErrorDeConexion(errorConocido('P2002'))).toBe(false);
    expect(esErrorDeConexion(new Error('columna inexistente'))).toBe(false);
    expect(esErrorDeConexion('texto')).toBe(false);
  });
});

describe('ClienteLectura', () => {
  const principal = cliente('principal');
  const replica = cliente('replica');

  it('sin réplica, lee de la principal', async () => {
    const lectura = new ClienteLectura(principal, null, new RegistroFalso());

    expect(lectura.tieneReplica).toBe(false);
    await expect(lectura.leer(async (c) => Promise.resolve(nombreDe(c)))).resolves.toBe(
      'principal',
    );
  });

  it('con réplica sana, lee de la réplica', async () => {
    const registro = new RegistroFalso();
    const lectura = new ClienteLectura(principal, replica, registro);

    expect(lectura.tieneReplica).toBe(true);
    await expect(lectura.leer(async (c) => Promise.resolve(nombreDe(c)))).resolves.toBe('replica');
    expect(registro.avisos).toEqual([]);
  });

  it('si la réplica no responde, repite en la principal y avisa una sola vez sin la cadena', async () => {
    const registro = new RegistroFalso();
    const lectura = new ClienteLectura(principal, replica, registro);
    const consulta = async (c: ClientePrisma): Promise<string> => {
      if (c === replica) {
        throw errorConocido('P1001');
      }
      return Promise.resolve(nombreDe(c));
    };

    await expect(lectura.leer(consulta)).resolves.toBe('principal');
    await expect(lectura.leer(consulta)).resolves.toBe('principal');

    expect(registro.avisos).toHaveLength(1);
    expect(registro.avisos.join(' ')).not.toContain('clave_muy_secreta');
    expect(registro.avisos.join(' ')).not.toContain('postgres-replica');
  });

  it('avisa cuando la réplica vuelve y de nuevo si vuelve a caer', async () => {
    const registro = new RegistroFalso();
    const lectura = new ClienteLectura(principal, replica, registro);
    let caida = true;
    const consulta = async (c: ClientePrisma): Promise<string> => {
      if (c === replica && caida) {
        throw new Prisma.PrismaClientInitializationError('no responde', VERSION);
      }
      return Promise.resolve(nombreDe(c));
    };

    await lectura.leer(consulta);
    caida = false;
    await expect(lectura.leer(consulta)).resolves.toBe('replica');
    caida = true;
    await lectura.leer(consulta);

    expect(registro.avisos).toHaveLength(2);
    expect(registro.mensajes).toHaveLength(1);
  });

  it('un error que no es de conexión se propaga y no se repite en la principal', async () => {
    const lectura = new ClienteLectura(principal, replica, new RegistroFalso());
    const usados: string[] = [];
    const consulta = async (c: ClientePrisma): Promise<string> => {
      usados.push(nombreDe(c));
      return Promise.reject(errorConocido('P2002'));
    };

    await expect(lectura.leer(consulta)).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
    expect(usados).toEqual(['replica']);
  });

  it('al cerrar desconecta solo la réplica', async () => {
    const desconectar = jest.fn().mockResolvedValue(undefined);
    const conDesconexion = { $disconnect: desconectar } as unknown as ClientePrisma;
    await new ClienteLectura(principal, conDesconexion, new RegistroFalso()).onModuleDestroy();
    await new ClienteLectura(principal, null, new RegistroFalso()).onModuleDestroy();

    expect(desconectar).toHaveBeenCalledTimes(1);
  });
});
