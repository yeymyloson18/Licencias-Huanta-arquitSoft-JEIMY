import type {
  DatosIdentificacion,
  PersonaAIdentificar,
  ResultadoIdentificacion,
  ServicioIdentificacion,
} from '../dominio/puertos/servicio-identificacion';
import type { ModoIdentificacion } from '../../../compartido/infraestructura/configuracion';

// Servicio de identificación SIMULADO (research §R-02 de la 004): el servicio real de DNI/RUC no está
// contratado. Responde según la tabla fija de personas ficticias de
// specs/004-solicitud-consulta/quickstart.md y specs/016-tipo-persona-ruc-bodega/quickstart.md; nunca
// contiene datos reales. Con el modo `demostracion` (IDENTIFICACION_MODO, historia 7 de la 016) acepta
// cualquier identidad con formato válido, salvo los documentos reservados.

interface PersonaFicticia {
  readonly tipoDocumento: 'DNI' | 'CE';
  readonly numeroDocumento: string;
  readonly fechaEmision: string | null;
  /** RUC propio de persona natural con el que coincide; `null` si no tiene RUC. */
  readonly ruc: string | null;
}

const PERSONAS_FICTICIAS: readonly PersonaFicticia[] = [
  {
    tipoDocumento: 'DNI',
    numeroDocumento: '40000001',
    fechaEmision: '2020-01-15',
    ruc: '10400000011',
  },
  { tipoDocumento: 'DNI', numeroDocumento: '40000002', fechaEmision: '2019-05-10', ruc: null },
  { tipoDocumento: 'CE', numeroDocumento: '000123456', fechaEmision: null, ruc: '15000123456' },
  // 016: personas sin RUC (la bodega) y el representante legal de la empresa ficticia.
  { tipoDocumento: 'DNI', numeroDocumento: '40000003', fechaEmision: '2021-03-20', ruc: null },
  { tipoDocumento: 'CE', numeroDocumento: '000654321', fechaEmision: null, ruc: null },
  { tipoDocumento: 'DNI', numeroDocumento: '40000004', fechaEmision: '2018-07-01', ruc: null },
];

/**
 * Empresas ficticias (016): RUC 20 y el documento de sus representantes legales inscritos. El DNI
 * `40000001` existe, pero **no** es representante legal de `20600000001`: con ese RUC se rechaza.
 */
const EMPRESAS_FICTICIAS: ReadonlyMap<string, readonly string[]> = new Map([
  ['20600000001', ['DNI:40000004']],
]);

/** Documento reservado para probar que el servicio no responde (503). */
export const DOCUMENTO_SERVICIO_CAIDO = '49999999';

/** Documento reservado del modo de demostración para mostrar "los datos no coinciden" (016). */
export const DOCUMENTO_NO_COINCIDE = '40000099';

const TIEMPO_ESPERA_MS = 3000;

const RUC_PERSONA_NATURAL = /^(10|15|17)\d{9}$/;
const RUC_PERSONA_JURIDICA = /^20\d{9}$/;

const coincidePersona = (persona: PersonaAIdentificar, ficticia: PersonaFicticia): boolean =>
  persona.tipoDocumento === ficticia.tipoDocumento &&
  persona.numeroDocumento === ficticia.numeroDocumento &&
  (ficticia.fechaEmision === null || persona.fechaEmision === ficticia.fechaEmision);

/**
 * Modo de demostración (016, historia 7, research R-11): cualquier documento con el formato que ya
 * validó el dominio coincide. Aquí solo se repiten, como defensa, las comprobaciones mínimas: el DNI
 * trae fecha de emisión y el RUC tiene el prefijo del tipo de persona.
 */
const documentoValidoEnDemostracion = (persona: PersonaAIdentificar): boolean =>
  persona.numeroDocumento !== DOCUMENTO_NO_COINCIDE &&
  (persona.tipoDocumento === 'CE' || persona.fechaEmision !== null);

export class ServicioIdentificacionSimulado implements ServicioIdentificacion {
  constructor(
    private readonly tiempoEsperaMs: number = TIEMPO_ESPERA_MS,
    private readonly modo: ModoIdentificacion = 'tabla',
  ) {}

  async verificar(datos: DatosIdentificacion): Promise<ResultadoIdentificacion> {
    try {
      return await Promise.race([
        Promise.resolve(this.comparar(datos)),
        new Promise<ResultadoIdentificacion>((resolver) => {
          setTimeout(() => {
            resolver('NO_DISPONIBLE');
          }, this.tiempoEsperaMs).unref();
        }),
      ]);
    } catch {
      return 'NO_DISPONIBLE';
    }
  }

  private comparar(datos: DatosIdentificacion): ResultadoIdentificacion {
    const documentos = [datos.titular, datos.representante].filter(
      (persona): persona is PersonaAIdentificar => persona !== null,
    );
    if (documentos.some((persona) => persona.numeroDocumento === DOCUMENTO_SERVICIO_CAIDO)) {
      return 'NO_DISPONIBLE';
    }

    if (this.modo === 'demostracion') {
      return this.compararEnDemostracion(datos, documentos);
    }

    const titularValido = this.titularValido(datos);
    const representante = datos.representante;
    const representanteValido =
      representante === null ||
      PERSONAS_FICTICIAS.some((ficticia) => coincidePersona(representante, ficticia));

    return titularValido && representanteValido ? 'COINCIDE' : 'NO_COINCIDE';
  }

  private compararEnDemostracion(
    { tipoPersona, titular }: DatosIdentificacion,
    documentos: readonly PersonaAIdentificar[],
  ): ResultadoIdentificacion {
    const rucValido =
      tipoPersona === 'JURIDICA'
        ? titular.ruc !== null && RUC_PERSONA_JURIDICA.test(titular.ruc)
        : titular.ruc === null || RUC_PERSONA_NATURAL.test(titular.ruc);
    return rucValido && documentos.every(documentoValidoEnDemostracion)
      ? 'COINCIDE'
      : 'NO_COINCIDE';
  }

  private titularValido({ tipoPersona, titular }: DatosIdentificacion): boolean {
    const persona = PERSONAS_FICTICIAS.find((ficticia) => coincidePersona(titular, ficticia));
    if (persona === undefined) {
      return false;
    }
    if (tipoPersona === 'JURIDICA') {
      // El RUC debe ser de una empresa y el documento, de uno de sus representantes legales.
      const representantes = titular.ruc === null ? undefined : EMPRESAS_FICTICIAS.get(titular.ruc);
      return (
        representantes?.includes(`${titular.tipoDocumento}:${titular.numeroDocumento}`) ?? false
      );
    }
    // Persona natural: sin RUC basta el documento; con RUC, debe ser el suyo.
    return titular.ruc === null || persona.ruc === titular.ruc;
  }
}
