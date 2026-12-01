import type { TipoPersona } from '../identidad-administrado';

// Servicio externo de validación de DNI/RUC (RF06, research §R-02 de la 004). Aún no está
// contratado: hoy se usa un adaptador simulado, y cambiarlo por el real no toca los casos de uso
// (FR-004). Desde la 016 (research R-10) compara según el tipo de persona:
// - persona natural con RUC: el documento, la fecha de emisión y que el RUC sea de esa persona;
// - persona natural sin RUC: solo el documento y la fecha de emisión;
// - persona jurídica: que el RUC 20 esté activo y que el documento sea de un representante legal
//   inscrito de ese RUC;
// - el apoderado, si actúa: su documento.

export type ResultadoIdentificacion = 'COINCIDE' | 'NO_COINCIDE' | 'NO_DISPONIBLE';

export interface PersonaAIdentificar {
  readonly tipoDocumento: 'DNI' | 'CE';
  readonly numeroDocumento: string;
  /** Fecha de emisión (AAAA-MM-DD); solo para DNI. */
  readonly fechaEmision: string | null;
}

export interface DatosIdentificacion {
  readonly tipoPersona: TipoPersona;
  /** En la persona jurídica, el documento es el de su representante legal. */
  readonly titular: PersonaAIdentificar & { readonly ruc: string | null };
  /** Si actúa un apoderado, también se comprueba su documento (research §R-01 de la 004). */
  readonly representante: PersonaAIdentificar | null;
}

export interface ServicioIdentificacion {
  /** Nunca lanza: cualquier falla o demora del proveedor responde `NO_DISPONIBLE`. */
  verificar(datos: DatosIdentificacion): Promise<ResultadoIdentificacion>;
}
