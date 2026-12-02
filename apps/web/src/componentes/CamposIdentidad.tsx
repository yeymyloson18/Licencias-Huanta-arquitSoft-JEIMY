import { CIcon } from '@coreui/icons-react';
import { useId } from 'react';
import type { DatosIdentidad, IdentidadSolicitud, TipoPersona } from '../servicios/clienteApi';
import { CampoFormulario } from './CampoFormulario';
import { iconoEdificio, iconoPersona } from './diseno/iconos';

// Campos de identidad del titular (y del representante) de la 004. Los usan la identidad en línea y
// el registro de mesa de partes, con los mismos nombres y errores por campo. Desde la 016 piden el
// tipo de persona, y el RUC es obligatorio u opcional según el tipo y la licencia
// (specs/016-tipo-persona-ruc-bodega/contracts/portal-identidad.md).

type TipoDocumento = 'DNI' | 'CE';

export interface DatosPersona {
  readonly tipoDocumento: TipoDocumento;
  readonly numeroDocumento: string;
  readonly fechaEmision: string;
}

export interface IdentidadEscrita {
  /** Vacío hasta que la persona lo elige: no hay valor por omisión (016). */
  readonly tipoPersona: TipoPersona | '';
  readonly titular: DatosPersona;
  readonly ruc: string;
  readonly celular: string;
  readonly conRepresentante: boolean;
  readonly representante: DatosPersona;
}

const PERSONA_VACIA: DatosPersona = { tipoDocumento: 'DNI', numeroDocumento: '', fechaEmision: '' };

export const IDENTIDAD_VACIA: IdentidadEscrita = {
  tipoPersona: '',
  titular: PERSONA_VACIA,
  ruc: '',
  celular: '',
  conRepresentante: false,
  representante: PERSONA_VACIA,
};

const aPersona = (datos: DatosPersona) => ({
  tipoDocumento: datos.tipoDocumento,
  numeroDocumento: datos.numeroDocumento.trim().toUpperCase(),
  ...(datos.tipoDocumento === 'DNI' ? { fechaEmision: datos.fechaEmision } : {}),
});

const dePersona = (persona: {
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  fechaEmision?: string | null;
}): DatosPersona => ({
  tipoDocumento: persona.tipoDocumento,
  numeroDocumento: persona.numeroDocumento,
  fechaEmision: persona.fechaEmision ?? '',
});

/** Lo escrito → esquema `DatosIdentidad` del contrato: sin tipo de persona y sin RUC vacío (016). */
export const aDatosIdentidad = (escrita: IdentidadEscrita): DatosIdentidad => {
  const ruc = escrita.ruc.trim();
  return {
    ...aPersona(escrita.titular),
    ...(ruc === '' ? {} : { ruc }),
    celular: escrita.celular.trim(),
    ...(escrita.conRepresentante ? { representante: aPersona(escrita.representante) } : {}),
  };
};

/**
 * Lo escrito → esquema `IdentidadSolicitud` del contrato (al presentar). Sin tipo de persona elegido
 * se manda vacío y el servidor lo rechaza en `tipoPersona`, con su mensaje en el campo.
 */
export const aIdentidadSolicitud = (escrita: IdentidadEscrita): IdentidadSolicitud => ({
  ...aDatosIdentidad(escrita),
  tipoPersona: escrita.tipoPersona as TipoPersona,
});

/** Cuerpo del contrato → lo escrito (para volver a mostrar lo que ya se ingresó). */
export const deIdentidadSolicitud = (
  identidad: DatosIdentidad & { readonly tipoPersona?: TipoPersona },
): IdentidadEscrita => ({
  tipoPersona: identidad.tipoPersona ?? '',
  titular: dePersona(identidad),
  ruc: identidad.ruc ?? '',
  celular: identidad.celular,
  conRepresentante: identidad.representante !== undefined,
  representante: identidad.representante ? dePersona(identidad.representante) : PERSONA_VACIA,
});

/** Mensajes del RUC en el campo (specs/016-tipo-persona-ruc-bodega/contracts/portal-identidad.md). */
export const MENSAJES_RUC = {
  juridica: 'El RUC de una persona jurídica empieza con 20',
  natural: 'El RUC de una persona natural empieza con 10, 15 o 17',
  exigido: 'Ingresa tu RUC: esta licencia lo exige',
  empresa: 'Ingresa el RUC de la empresa: la persona jurídica siempre lo da',
  largo: 'El RUC tiene 11 dígitos',
} as const;

/** Etiqueta exacta del documento de la persona jurídica (016, FR-015). */
export const ETIQUETA_DOCUMENTO_REPRESENTANTE_LEGAL =
  'DNI o carné de extranjería del representante legal';

/**
 * Revisión previa del RUC al presentar, con las reglas del servidor (016, FR-003, FR-004 y FR-006):
 * la persona jurídica siempre da un RUC 20; la natural, un RUC 10, 15 o 17, obligatorio solo si la
 * licencia lo exige. Sin tipo de persona elegido no revisa el formato: el servidor lo señala. El
 * servidor vuelve a revisar todo.
 */
export const revisarRuc = (
  escrita: Pick<IdentidadEscrita, 'tipoPersona' | 'ruc'>,
  exigeRuc: boolean,
): Record<string, string> => {
  const ruc = escrita.ruc.trim();
  const { tipoPersona } = escrita;
  if (ruc === '') {
    if (tipoPersona === 'JURIDICA') {
      return { ruc: exigeRuc ? MENSAJES_RUC.exigido : MENSAJES_RUC.empresa };
    }
    return exigeRuc ? { ruc: MENSAJES_RUC.exigido } : {};
  }
  if (tipoPersona === '') {
    return {};
  }
  const prefijoValido = tipoPersona === 'JURIDICA' ? ruc.startsWith('20') : /^(10|15|17)/.test(ruc);
  if (!prefijoValido) {
    return { ruc: tipoPersona === 'JURIDICA' ? MENSAJES_RUC.juridica : MENSAJES_RUC.natural };
  }
  return /^[0-9]{11}$/.test(ruc) ? {} : { ruc: MENSAJES_RUC.largo };
};

interface PropiedadesPersona {
  readonly prefijo: string;
  readonly titulo: string;
  readonly datos: DatosPersona;
  readonly errores: Readonly<Record<string, string>>;
  readonly alCambiar: (datos: DatosPersona) => void;
}

/** Tipo, número y fecha de emisión (solo DNI) del titular o del representante. */
function DatosDocumento({ prefijo, titulo, datos, errores, alCambiar }: PropiedadesPersona) {
  const idTipo = useId();
  return (
    <fieldset className="formulario__seccion">
      <legend>{titulo}</legend>
      <div className="campo">
        <label className="campo__etiqueta" htmlFor={idTipo}>
          Tipo de documento
        </label>
        <select
          id={idTipo}
          className="campo__entrada"
          value={datos.tipoDocumento}
          onChange={(evento) => {
            alCambiar({ ...datos, tipoDocumento: evento.target.value as TipoDocumento });
          }}
        >
          <option value="DNI">DNI</option>
          <option value="CE">Carné de extranjería</option>
        </select>
      </div>
      <CampoFormulario
        etiqueta="Número de documento"
        inputMode={datos.tipoDocumento === 'DNI' ? 'numeric' : 'text'}
        autoComplete="off"
        required
        value={datos.numeroDocumento}
        error={errores[`${prefijo}numeroDocumento`]}
        onChange={(evento) => {
          alCambiar({ ...datos, numeroDocumento: evento.target.value });
        }}
      />
      {datos.tipoDocumento === 'DNI' && (
        <CampoFormulario
          etiqueta="Fecha de emisión del DNI"
          type="date"
          required
          value={datos.fechaEmision}
          error={errores[`${prefijo}fechaEmision`]}
          onChange={(evento) => {
            alCambiar({ ...datos, fechaEmision: evento.target.value });
          }}
        />
      )}
    </fieldset>
  );
}

interface Propiedades {
  readonly valor: IdentidadEscrita;
  /** Errores por campo, con los nombres del contrato (`ruc`, `representante.numeroDocumento`…). */
  readonly errores: Readonly<Record<string, string>>;
  readonly alCambiar: (valor: IdentidadEscrita) => void;
  /** Ayuda bajo el celular (en línea: "Te enviaremos aquí el código"). */
  readonly ayudaCelular?: string;
  /** Texto de la casilla del representante (en línea habla la propia persona). */
  readonly etiquetaRepresentante?: string;
  /** Si se pide el tipo de persona; al subsanar no, porque sale del expediente (016). */
  readonly conTipoPersona?: boolean;
  /**
   * Si la licencia elegida exige RUC a la persona natural (016). `undefined`: no se sabe (al
   * subsanar), y el RUC se muestra como opcional.
   */
  readonly exigeRuc?: boolean;
  /** Ayuda bajo el RUC cuando es opcional. */
  readonly ayudaRucOpcional?: string;
}

/** Natural o jurídica, sin valor por omisión (016, FR-001). */
function TipoDePersona({
  valor,
  error,
  alCambiar,
}: {
  readonly valor: TipoPersona | '';
  readonly error: string | undefined;
  readonly alCambiar: (tipo: TipoPersona) => void;
}) {
  const nombre = useId();
  const idError = `${nombre}-error`;
  return (
    <fieldset
      className="formulario__seccion tipo-persona"
      // aria-invalid no se admite en un grupo (ARIA 1.2): el error se anuncia por aria-describedby.
      aria-describedby={error ? idError : undefined}
    >
      <legend>Tipo de persona</legend>
      {/* 018 (FR-013, R-11): dos tarjetas grandes; los radios nativos dan las flechas, el anuncio
          "1 de 2" y la validación. */}
      <div className="tipo-persona__opciones">
        {(
          [
            ['NATURAL', 'Persona natural', iconoPersona],
            ['JURIDICA', 'Persona jurídica (empresa)', iconoEdificio],
          ] as const
        ).map(([tipo, texto, icono]) => (
          <label
            key={tipo}
            className={`tipo-persona__opcion${valor === tipo ? ' tipo-persona__opcion--elegida' : ''}`}
          >
            <input
              type="radio"
              className="tipo-persona__radio"
              name={nombre}
              value={tipo}
              checked={valor === tipo}
              onChange={() => {
                alCambiar(tipo);
              }}
            />
            <CIcon icon={icono} className="tipo-persona__icono" aria-hidden="true" />
            <span className="tipo-persona__texto">{texto}</span>
          </label>
        ))}
      </div>
      {error && (
        <p className="campo__error" id={idError}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function CamposIdentidad({
  valor,
  errores,
  alCambiar,
  ayudaCelular,
  etiquetaRepresentante = 'Actúo como representante legal o apoderado',
  conTipoPersona = true,
  exigeRuc,
  ayudaRucOpcional = 'La licencia provisional para bodegas no exige RUC (TUPA 2024, pág. 388).',
}: Propiedades) {
  // La persona natural da RUC solo si la licencia lo exige; la jurídica siempre, y su documento es
  // el de su representante legal (016, FR-003). El apoderado sigue siendo opcional para las dos.
  const juridica = valor.tipoPersona === 'JURIDICA';
  const rucObligatorio = juridica || exigeRuc === true;
  return (
    <>
      {conTipoPersona && (
        <TipoDePersona
          valor={valor.tipoPersona}
          error={errores.tipoPersona}
          alCambiar={(tipoPersona) => {
            alCambiar({ ...valor, tipoPersona });
          }}
        />
      )}
      <DatosDocumento
        prefijo=""
        titulo={juridica ? ETIQUETA_DOCUMENTO_REPRESENTANTE_LEGAL : 'Titular'}
        datos={valor.titular}
        errores={errores}
        alCambiar={(titular) => {
          alCambiar({ ...valor, titular });
        }}
      />
      <CampoFormulario
        etiqueta={juridica ? 'RUC de la empresa' : rucObligatorio ? 'RUC' : 'RUC (opcional)'}
        inputMode="numeric"
        autoComplete="off"
        required={rucObligatorio}
        ayuda={rucObligatorio ? undefined : ayudaRucOpcional}
        value={valor.ruc}
        error={errores.ruc}
        onChange={(evento) => {
          alCambiar({ ...valor, ruc: evento.target.value });
        }}
      />
      <CampoFormulario
        etiqueta="Celular"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        required
        ayuda={ayudaCelular}
        value={valor.celular}
        error={errores.celular}
        onChange={(evento) => {
          alCambiar({ ...valor, celular: evento.target.value });
        }}
      />
      <label className="casilla">
        <input
          type="checkbox"
          checked={valor.conRepresentante}
          onChange={(evento) => {
            alCambiar({ ...valor, conRepresentante: evento.target.checked });
          }}
        />
        {juridica ? 'Actúa además un apoderado con carta poder' : etiquetaRepresentante}
      </label>
      {valor.conRepresentante && (
        <DatosDocumento
          prefijo="representante."
          titulo={juridica ? 'Apoderado' : 'Representante'}
          datos={valor.representante}
          errores={errores}
          alCambiar={(representante) => {
            alCambiar({ ...valor, representante });
          }}
        />
      )}
    </>
  );
}
