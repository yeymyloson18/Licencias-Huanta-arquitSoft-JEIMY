import type { ProtectorDatos } from '../../../compartido/dominio/protector-datos';
import type { PrismaServicio } from '../../../compartido/infraestructura/prisma.servicio';

// Completa el tipo de persona de los expedientes presentados antes de la 016 (data-model.md, T005).
// La migración 0014 los deja como NATURAL/TITULAR porque el RUC está cifrado y no se puede leer en
// SQL; este comando lo descifra en la aplicación y marca como persona jurídica (con el documento del
// representante legal) los que tienen un RUC 20. Se puede correr varias veces: solo revisa los que
// siguen como persona natural con RUC. Nunca devuelve ni registra el RUC.

const PAGINA = 500;
const RUC_PERSONA_JURIDICA = /^20[0-9]{9}$/;

export interface ResultadoCompletarTipoPersona {
  readonly revisados: number;
  readonly cambiados: number;
}

export class CompletarTipoPersona {
  constructor(
    private readonly prisma: PrismaServicio,
    private readonly protector: ProtectorDatos,
  ) {}

  async ejecutar(): Promise<ResultadoCompletarTipoPersona> {
    let revisados = 0;
    let cambiados = 0;
    let desde: string | undefined;
    for (;;) {
      const filas = await this.prisma.expediente.findMany({
        where: { tipo_persona: 'NATURAL', ruc_cifrado: { not: null } },
        select: { id: true, ruc_cifrado: true },
        orderBy: { id: 'asc' },
        take: PAGINA,
        ...(desde === undefined ? {} : { cursor: { id: desde }, skip: 1 }),
      });
      if (filas.length === 0) {
        break;
      }
      revisados += filas.length;
      const juridicos = filas
        .filter(
          (fila) =>
            fila.ruc_cifrado !== null &&
            RUC_PERSONA_JURIDICA.test(this.protector.descifrar(fila.ruc_cifrado)),
        )
        .map((fila) => fila.id);
      if (juridicos.length > 0) {
        const { count } = await this.prisma.expediente.updateMany({
          where: { id: { in: juridicos }, tipo_persona: 'NATURAL' },
          data: { tipo_persona: 'JURIDICA', documento_de: 'REPRESENTANTE_LEGAL' },
        });
        cambiados += count;
      }
      desde = filas[filas.length - 1]?.id;
    }
    return { revisados, cambiados };
  }
}
