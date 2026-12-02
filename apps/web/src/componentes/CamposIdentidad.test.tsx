import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  CamposIdentidad,
  IDENTIDAD_VACIA,
  type IdentidadEscrita,
  MENSAJES_RUC,
  revisarRuc,
} from './CamposIdentidad';

// Historia 2 de la 016 (T026): el tipo de persona decide qué RUC y qué documento se piden
// (specs/016-tipo-persona-ruc-bodega/contracts/portal-identidad.md). Datos FICTICIOS.

function Campos({ exigeRuc, inicial }: { exigeRuc: boolean; inicial?: Partial<IdentidadEscrita> }) {
  const [valor, setValor] = useState<IdentidadEscrita>({ ...IDENTIDAD_VACIA, ...inicial });
  return <CamposIdentidad valor={valor} errores={{}} alCambiar={setValor} exigeRuc={exigeRuc} />;
}

describe('CamposIdentidad: tipo de persona (016, historia 2)', () => {
  // 018 (T029, FR-013 y research R-11): dos opciones grandes, con los mismos radios de la 016.
  it('el tipo de persona son dos tarjetas seleccionables con sus radios, que se eligen con las flechas', async () => {
    render(<Campos exigeRuc />);
    const usuario = userEvent.setup();
    const grupo = screen.getByRole('group', { name: 'Tipo de persona' });
    const natural = screen.getByRole('radio', { name: 'Persona natural' });
    const juridica = screen.getByRole('radio', { name: 'Persona jurídica (empresa)' });

    expect(grupo).toHaveClass('tipo-persona');
    for (const radio of [natural, juridica]) {
      expect(radio.closest('label')).toHaveClass('tipo-persona__opcion');
      expect(radio.closest('label')?.querySelector('.tipo-persona__icono')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    }
    await usuario.click(natural);
    expect(natural).toBeChecked();
    expect(natural.closest('label')).toHaveClass('tipo-persona__opcion--elegida');
    expect(juridica.closest('label')).not.toHaveClass('tipo-persona__opcion--elegida');

    await usuario.keyboard('{ArrowDown}');
    expect(juridica).toBeChecked();
    expect(juridica).toHaveFocus();
    expect(juridica.closest('label')).toHaveClass('tipo-persona__opcion--elegida');
  });

  it('con persona jurídica el documento dice exactamente "DNI o carné de extranjería del representante legal"', async () => {
    render(<Campos exigeRuc={false} />);
    const usuario = userEvent.setup();

    expect(screen.getByRole('group', { name: 'Titular' })).toBeInTheDocument();
    await usuario.click(screen.getByLabelText('Persona jurídica (empresa)'));

    expect(
      screen.getByRole('group', { name: 'DNI o carné de extranjería del representante legal' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Titular' })).not.toBeInTheDocument();
  });

  it('con persona jurídica el RUC es obligatorio aunque la licencia no lo exija', async () => {
    render(<Campos exigeRuc={false} />);
    const usuario = userEvent.setup();

    await usuario.click(screen.getByLabelText('Persona jurídica (empresa)'));

    expect(screen.getByLabelText('RUC de la empresa')).toBeRequired();
  });

  it('con persona jurídica el apoderado sigue siendo opcional', async () => {
    render(<Campos exigeRuc />);
    const usuario = userEvent.setup();

    await usuario.click(screen.getByLabelText('Persona jurídica (empresa)'));
    const casilla = screen.getByLabelText('Actúa además un apoderado con carta poder');

    expect(casilla).not.toBeChecked();
    await usuario.click(casilla);
    expect(screen.getByRole('group', { name: 'Apoderado' })).toBeInTheDocument();
  });

  it('un error del RUC se anuncia en el campo con aria-invalid y aria-describedby', () => {
    render(
      <CamposIdentidad
        valor={{ ...IDENTIDAD_VACIA, tipoPersona: 'NATURAL', ruc: '20600000001' }}
        errores={{ ruc: MENSAJES_RUC.natural }}
        alCambiar={() => undefined}
        exigeRuc
      />,
    );

    const ruc = screen.getByLabelText('RUC');
    expect(ruc).toHaveAttribute('aria-invalid', 'true');
    expect(ruc).toHaveAccessibleDescription(
      'El RUC de una persona natural empieza con 10, 15 o 17',
    );
  });
});

describe('revisarRuc (016, FR-003, FR-004 y FR-006)', () => {
  it.each([
    ['JURIDICA', '10400000011', true, MENSAJES_RUC.juridica],
    ['NATURAL', '20600000001', true, MENSAJES_RUC.natural],
    ['NATURAL', '20600000001', false, MENSAJES_RUC.natural],
    ['NATURAL', '', true, MENSAJES_RUC.exigido],
    ['JURIDICA', '', true, MENSAJES_RUC.exigido],
    ['JURIDICA', '', false, MENSAJES_RUC.empresa],
    ['NATURAL', '1040000001', true, MENSAJES_RUC.largo],
  ] as const)('%s con "%s" (exige RUC: %s) → "%s"', (tipoPersona, ruc, exigeRuc, mensaje) => {
    expect(revisarRuc({ tipoPersona, ruc }, exigeRuc)).toEqual({ ruc: mensaje });
  });

  it.each([
    ['JURIDICA', '20600000001', false],
    ['NATURAL', '10400000011', true],
    ['NATURAL', ' 15000123456 ', true],
    ['NATURAL', '', false],
    // Sin tipo de persona elegido, el formato lo revisa el servidor (señala `tipoPersona`).
    ['', '20600000001', true],
  ] as const)('%s con "%s" (exige RUC: %s) es válido', (tipoPersona, ruc, exigeRuc) => {
    expect(revisarRuc({ tipoPersona, ruc }, exigeRuc)).toEqual({});
  });
});
