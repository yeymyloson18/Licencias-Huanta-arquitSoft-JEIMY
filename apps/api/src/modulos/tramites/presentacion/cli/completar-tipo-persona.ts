import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../../../app.module';
import { ErrorConfiguracion } from '../../../../compartido/infraestructura/configuracion';
import { CompletarTipoPersona } from '../../infraestructura/completar-tipo-persona';

// Paso del despliegue de la 016 (T005; docs/07-despliegue/guia-vps.md): se corre UNA vez, después de
// que desplegar.sh terminó de actualizar todas las réplicas.
//   npm run completar-tipo-persona
//   docker compose -f infra/docker-compose.yml exec api npm run completar-tipo-persona
// Solo informa cuántos expedientes revisó y cuántos cambió; nunca el RUC ni el documento.

export const CODIGO_OK = 0;
export const CODIGO_CONFIGURACION = 2;
export const CODIGO_SIN_BASE_DE_DATOS = 3;

export interface OpcionesCompletarTipoPersona {
  readonly escribir: (texto: string) => void;
  readonly escribirError: (texto: string) => void;
  readonly crearContexto?: () => Promise<INestApplicationContext>;
}

const crearContextoPorDefecto = () =>
  // Igual que crear-administrador: NestJS declara las opciones como clase no exportada.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  NestFactory.createApplicationContext(AppModule, { logger: false });

/** Ejecuta el comando y devuelve el código de salida (0, 2 o 3). */
export async function ejecutarCompletarTipoPersona(
  opciones: OpcionesCompletarTipoPersona,
): Promise<number> {
  let contexto: INestApplicationContext | undefined;
  try {
    contexto = await (opciones.crearContexto ?? crearContextoPorDefecto)();
    const { revisados, cambiados } = await contexto.get(CompletarTipoPersona).ejecutar();
    opciones.escribir(
      `Expedientes revisados: ${String(revisados)}. Marcados como persona jurídica: ${String(cambiados)}.\n`,
    );
    return CODIGO_OK;
  } catch (error) {
    if (error instanceof ErrorConfiguracion) {
      // Solo nombra las variables de configuración, nunca sus valores.
      opciones.escribirError(`${error.message}\n`);
      return CODIGO_CONFIGURACION;
    }
    opciones.escribirError('No se pudo conectar con la base de datos.\n');
    return CODIGO_SIN_BASE_DE_DATOS;
  } finally {
    await contexto?.close();
  }
}

if (require.main === module) {
  void ejecutarCompletarTipoPersona({
    escribir: (texto) => process.stdout.write(texto),
    escribirError: (texto) => process.stderr.write(texto),
  }).then((codigo) => {
    process.exitCode = codigo;
  });
}
