// Cómo se muestra al titular de un expediente al personal (016, FR-003): en la persona jurídica, la
// empresa (su razón social) es la titular y el nombre guardado es el de su representante legal.

interface DatosTitular {
  readonly nombreTitular: string;
  readonly razonSocial?: string | null;
  readonly documentoDe?: 'TITULAR' | 'REPRESENTANTE_LEGAL';
}

export const esDeRepresentanteLegal = (datos: DatosTitular): boolean =>
  datos.documentoDe === 'REPRESENTANTE_LEGAL';

/** La titular que se muestra: la razón social en la persona jurídica; si no, el nombre. */
export const titularMostrado = (datos: DatosTitular): string => {
  const razonSocial = datos.razonSocial?.trim() ?? '';
  return esDeRepresentanteLegal(datos) && razonSocial !== '' ? razonSocial : datos.nombreTitular;
};

/** "Representante legal: <nombre>" en la persona jurídica; `null` en la natural. */
export const lineaRepresentanteLegal = (datos: DatosTitular): string | null =>
  esDeRepresentanteLegal(datos) ? `Representante legal: ${datos.nombreTitular}` : null;
