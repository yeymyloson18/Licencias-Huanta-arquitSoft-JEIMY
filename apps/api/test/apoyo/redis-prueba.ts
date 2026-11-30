import type Redis from 'ioredis';

/**
 * Espera a que el cliente de Redis quede conectado ("ready"), como máximo `limiteMs`. El cliente de
 * la aplicación se conecta en segundo plano y sin cola fuera de línea (falla rápido a propósito), así
 * que las pruebas esperan aquí antes de usarlo. Si no llega a conectarse a tiempo no lanza error: las
 * pruebas que simulan Redis caído siguen funcionando y la propia prueba informa lo que falte.
 */
export const esperarRedisListo = async (redis: unknown, limiteMs = 10_000): Promise<void> => {
  const cliente = redis as Partial<Pick<Redis, 'status' | 'once' | 'off'>> | null | undefined;
  if (!cliente || typeof cliente.once !== 'function' || cliente.status === undefined) {
    return;
  }
  if (cliente.status === 'ready' || cliente.status === 'end') {
    return;
  }
  await new Promise<void>((resolver) => {
    const alTerminar = (): void => {
      clearTimeout(temporizador);
      cliente.off?.('ready', alTerminar);
      resolver();
    };
    const temporizador = setTimeout(alTerminar, limiteMs);
    cliente.once?.('ready', alTerminar);
  });
};

/** Lee el último código que envió el envío simulado al usuario (research.md §R-11). */
export const leerOtpSimulado = async (redis: Redis, usuarioId: string): Promise<string> => {
  const codigo = await redis.get(`dev:otp:${usuarioId}`);
  if (codigo === null) {
    throw new Error('No hay código simulado para el usuario de la prueba');
  }
  return codigo;
};

/** Borra los contadores de intentos, las versiones de seguridad y los códigos simulados. */
export const limpiarClavesSeguridad = async (redis: Redis): Promise<void> => {
  await esperarRedisListo(redis);
  for (const patron of ['lim:*', 'seg:*', 'dev:otp:*']) {
    const claves = await redis.keys(patron);
    if (claves.length > 0) {
      await redis.del(...claves);
    }
  }
};

/** 012: borra los contadores del límite de preguntas del chat de orientación (`lim:orientacion:*`). */
export const limpiarLimiteOrientacion = async (redis: Redis): Promise<void> => {
  await esperarRedisListo(redis);
  const claves = await redis.keys('lim:orientacion:*');
  if (claves.length > 0) {
    await redis.del(...claves);
  }
};
