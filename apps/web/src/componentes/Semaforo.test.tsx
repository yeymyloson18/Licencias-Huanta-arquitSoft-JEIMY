import { render, screen } from '@testing-library/react';
import { Semaforo } from './Semaforo';

// 018 (T049, FR-020): la insignia del semáforo, con ícono y texto además del color.

describe('Semaforo', () => {
  it('sin plazo no dibuja nada', () => {
    const { container } = render(<Semaforo diasHabilesRestantes={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    [-2, 'semaforo--rojo', 'Vencido hace 2 días'],
    [1, 'semaforo--ambar', 'Vence mañana'],
    [5, 'semaforo--verde', '5 días hábiles'],
  ])('%i: una insignia %s con el texto "%s" y su ícono decorativo', (dias, clase, texto) => {
    const { container } = render(<Semaforo diasHabilesRestantes={dias} />);

    const insignia = screen.getByText(texto).closest('.semaforo');
    expect(insignia).toHaveClass(clase);
    expect(container.querySelector('.semaforo__icono')).toHaveAttribute('aria-hidden', 'true');
  });
});
