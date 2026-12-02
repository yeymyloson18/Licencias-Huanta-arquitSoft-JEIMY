import { type ClipboardEvent, useId, useState } from 'react';

const DIGITOS = 6;

/** Solo los dígitos, como máximo 6 ("123 456" o "123-456" quedan en "123456"). */
const limpiar = (texto: string): string => texto.replace(/\D/g, '').slice(0, DIGITOS);

interface Propiedades {
  readonly etiqueta: string;
  readonly valor: string;
  /** Recibe siempre solo dígitos, como máximo 6. */
  readonly alCambiar: (valor: string) => void;
  readonly error?: string;
  readonly deshabilitado?: boolean;
}

/**
 * Código de 6 dígitos (018, FR-014, research R-07 y contracts/portal-018.md): UN SOLO campo
 * (inputmode numérico, autocomplete one-time-code) dibujado como 6 casillas decorativas. Así el lector
 * de pantalla anuncia un solo campo, y pegar el código completo y la sugerencia del celular funcionan
 * como en cualquier campo. La casilla del próximo dígito se resalta mientras el campo tiene el foco.
 * Lo usan el administrado (identidad) y el personal (doble factor).
 */
export function CampoCodigo({ etiqueta, valor, alCambiar, error, deshabilitado }: Propiedades) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const idAviso = `${id}-aviso`;
  const idError = `${id}-error`;
  const [enfocado, setEnfocado] = useState(false);
  // Aviso tras pegar un código incompleto: no se llena a medias sin decirlo.
  const [faltanAlPegar, setFaltanAlPegar] = useState(0);

  const cambiar = (texto: string) => {
    const limpio = limpiar(texto);
    if (limpio.length === DIGITOS) {
      setFaltanAlPegar(0);
    }
    alCambiar(limpio);
  };

  const alPegar = (evento: ClipboardEvent<HTMLInputElement>) => {
    evento.preventDefault();
    const limpio = limpiar(evento.clipboardData.getData('text'));
    setFaltanAlPegar(limpio.length < DIGITOS ? DIGITOS - limpio.length : 0);
    alCambiar(limpio);
  };

  const activa = Math.min(valor.length, DIGITOS - 1);
  const descripcion = [idAyuda, faltanAlPegar > 0 ? idAviso : null, error ? idError : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="campo campo-codigo">
      <label className="form-label campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <p className="campo__ayuda" id={idAyuda}>
        Escribe o pega los 6 dígitos.
      </p>
      <div className="campo-codigo__marco">
        <div className="campo-codigo__casillas" aria-hidden="true">
          {Array.from({ length: DIGITOS }, (_, indice) => (
            <span
              key={indice}
              className={`campo-codigo__casilla${
                enfocado && indice === activa ? ' campo-codigo__casilla--activa' : ''
              }${error ? ' campo-codigo__casilla--error' : ''}`}
            >
              {valor[indice] ?? ''}
            </span>
          ))}
        </div>
        <input
          id={id}
          className="campo-codigo__entrada"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={DIGITOS}
          pattern="[0-9]{6}"
          required
          disabled={deshabilitado}
          value={valor}
          aria-invalid={error ? true : undefined}
          aria-describedby={descripcion}
          onChange={(evento) => {
            cambiar(evento.target.value);
          }}
          onPaste={alPegar}
          onFocus={() => {
            setEnfocado(true);
          }}
          onBlur={() => {
            setEnfocado(false);
          }}
        />
      </div>
      {faltanAlPegar > 0 && (
        <p className="campo__ayuda campo-codigo__aviso" id={idAviso}>
          {faltanAlPegar === 1 ? 'Falta 1 dígito.' : `Faltan ${String(faltanAlPegar)} dígitos.`}
        </p>
      )}
      {error && (
        <p className="campo__error" id={idError}>
          {error}
        </p>
      )}
    </div>
  );
}
