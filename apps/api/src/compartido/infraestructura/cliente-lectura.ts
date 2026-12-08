import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';

/** Token del cliente de lectura (021). */
export const CLIENTE_LECTURA = Symbol('CLIENTE_LECTURA');

/** Lo mínimo que el cliente de lectura necesita de un cliente Prisma. */
export type ClientePrisma = PrismaClient;

/** Registro de avisos; en la aplicación es un `Logger` de NestJS. */
export interface RegistroAvisos {
  warn(mensaje: string): void;
  log(mensaje: string): void;
}

// Códigos de Prisma que significan "no se pudo hablar con la base" (research R-03 de la 021).
const CODIGOS_CONEXION = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);

/**
 * `true` si el error indica que la réplica no responde o canceló la consulta por la recuperación;
 * en esos casos la consulta se repite en la principal. Cualquier otro error se propaga.
 */
export const esErrorDeConexion = (error: unknown): boolean => {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (CODIGOS_CONEXION.has(error.code)) {
      return true;
    }
    const meta = error.meta as { code?: unknown } | undefined;
    if (meta?.code === '40001') {
      return true;
    }
  }
  const mensaje = error instanceof Error ? error.message : '';
  return /conflict with recovery|can't reach database server|connection (refused|reset|closed)/i.test(
    mensaje,
  );
};

/**
 * Lecturas de reportes y tablero (021): usa la réplica si está configurada y cae a la principal si la
 * réplica no responde. Los avisos nunca incluyen el error original (puede traer la cadena de conexión).
 */
export class ClienteLectura implements OnModuleDestroy {
  private enRespaldo = false;

  constructor(
    private readonly principal: ClientePrisma,
    private readonly replica: ClientePrisma | null,
    private readonly registro: RegistroAvisos = new Logger(ClienteLectura.name),
  ) {}

  /** `true` si hay una réplica configurada. */
  get tieneReplica(): boolean {
    return this.replica !== null;
  }

  async leer<T>(consulta: (cliente: ClientePrisma) => Promise<T>): Promise<T> {
    if (this.replica === null) {
      return consulta(this.principal);
    }
    try {
      const resultado = await consulta(this.replica);
      if (this.enRespaldo) {
        this.enRespaldo = false;
        this.registro.log('La réplica de lectura volvió a responder; los reportes leen de ella');
      }
      return resultado;
    } catch (error) {
      if (!esErrorDeConexion(error)) {
        throw error;
      }
      if (!this.enRespaldo) {
        this.enRespaldo = true;
        this.registro.warn(
          'La réplica de lectura no responde; los reportes leen de la base principal',
        );
      }
      return consulta(this.principal);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.replica?.$disconnect();
  }
}
