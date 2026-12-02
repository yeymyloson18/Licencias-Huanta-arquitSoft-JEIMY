import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { CampoCodigo } from './CampoCodigo';

// 018 (T027, FR-014 y research R-07): un solo campo dibujado como 6 casillas. El lector de pantalla
// anuncia un solo campo; pegar y la sugerencia del celular funcionan como en cualquier campo.

function Envoltura({
  inicial = '',
  error,
  alCambiar,
}: {
  readonly inicial?: string;
  readonly error?: string;
  readonly alCambiar?: (valor: string) => void;
}) {
  const [valor, setValor] = useState(inicial);
  return (
    <CampoCodigo
      etiqueta="Código de verificación"
      valor={valor}
      {...(error === undefined ? {} : { error })}
      alCambiar={(nuevo) => {
        alCambiar?.(nuevo);
        setValor(nuevo);
      }}
    />
  );
}

const casillas = (contenedor: HTMLElement) =>
  [...contenedor.querySelectorAll('.campo-codigo__casilla')] as HTMLElement[];

describe('CampoCodigo', () => {
  it('es un solo campo con la etiqueta, para el teclado numérico y la sugerencia del celular', () => {
    render(<Envoltura />);

    const campo = screen.getByLabelText('Código de verificación');
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(campo).toHaveAttribute('inputmode', 'numeric');
    expect(campo).toHaveAttribute('autocomplete', 'one-time-code');
    expect(campo).toHaveAttribute('maxlength', '6');
    expect(campo).toHaveAttribute('pattern', '[0-9]{6}');
    expect(campo).toHaveAccessibleDescription(/6 dígitos/);
  });

  it('las 6 casillas son decorativas y muestran los dígitos escritos', () => {
    const { container } = render(<Envoltura inicial="48" />);

    const dibujo = container.querySelector('.campo-codigo__casillas');
    expect(dibujo).toHaveAttribute('aria-hidden', 'true');
    expect(casillas(container).map((c) => c.textContent)).toEqual(['4', '8', '', '', '', '']);
  });

  it('al escribir solo quedan los dígitos', async () => {
    const usuario = userEvent.setup();
    const alCambiar = jest.fn();
    render(<Envoltura alCambiar={alCambiar} />);

    await usuario.type(screen.getByLabelText('Código de verificación'), '12a3');

    expect(screen.getByLabelText('Código de verificación')).toHaveValue('123');
    expect(alCambiar).toHaveBeenLastCalledWith('123');
  });

  it.each(['123 456', '123-456', ' 123456 '])(
    'al pegar %j llena las 6 casillas con 123456',
    async (pegado) => {
      const usuario = userEvent.setup();
      const alCambiar = jest.fn();
      const { container } = render(<Envoltura alCambiar={alCambiar} />);

      await usuario.click(screen.getByLabelText('Código de verificación'));
      await usuario.paste(pegado);

      expect(alCambiar).toHaveBeenLastCalledWith('123456');
      expect(casillas(container).map((c) => c.textContent)).toEqual(['1', '2', '3', '4', '5', '6']);
    },
  );

  it('al pegar menos de 6 dígitos muestra lo que entró y avisa cuántos faltan', async () => {
    const usuario = userEvent.setup();
    const { container } = render(<Envoltura />);

    await usuario.click(screen.getByLabelText('Código de verificación'));
    await usuario.paste('12 34');

    expect(screen.getByLabelText('Código de verificación')).toHaveValue('1234');
    expect(casillas(container).map((c) => c.textContent)).toEqual(['1', '2', '3', '4', '', '']);
    expect(screen.getByText('Faltan 2 dígitos.')).toBeInTheDocument();
    expect(screen.getByLabelText('Código de verificación')).toHaveAccessibleDescription(
      /Faltan 2 dígitos/,
    );
  });

  it('resalta la casilla donde va el próximo dígito mientras tiene el foco', async () => {
    const usuario = userEvent.setup();
    const { container } = render(<Envoltura />);

    await usuario.type(screen.getByLabelText('Código de verificación'), '12');

    expect(casillas(container)[2]).toHaveClass('campo-codigo__casilla--activa');
    expect(container.querySelectorAll('.campo-codigo__casilla--activa')).toHaveLength(1);
    await usuario.keyboard('{Backspace}');
    expect(casillas(container)[1]).toHaveClass('campo-codigo__casilla--activa');
  });

  it('el error se asocia al campo', () => {
    render(<Envoltura error="El código es incorrecto o ya venció." />);

    const campo = screen.getByLabelText('Código de verificación');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(campo).toHaveAccessibleDescription(/El código es incorrecto o ya venció\./);
  });
});
