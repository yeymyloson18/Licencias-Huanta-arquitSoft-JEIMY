import { act, render, screen } from '@testing-library/react';
import { VenceCodigo } from './VenceCodigo';

// 018 (T028, FR-015 y research R-08): cuánto falta para que venza el código, cada segundo en pantalla;
// el lector de pantalla solo lo escucha al quedar 1 minuto y al vencer.

const AHORA = new Date('2026-12-01T15:00:00.000Z');

describe('VenceCodigo', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: AHORA });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const montar = (segundos: number, alVencer = jest.fn()) => {
    render(
      <VenceCodigo venceEn={new Date(AHORA.getTime() + segundos * 1000)} alVencer={alVencer} />,
    );
    return alVencer;
  };

  const avanzar = (segundos: number) => {
    act(() => {
      jest.advanceTimersByTime(segundos * 1000);
    });
  };

  const anuncio = () => document.querySelector('.vence-codigo__anuncio') as HTMLElement;

  it('muestra cuánto falta en m:ss y avanza cada segundo', () => {
    montar(4 * 60 + 32);

    expect(screen.getByText('El código vence en 4:32.')).toBeInTheDocument();
    avanzar(1);
    expect(screen.getByText('El código vence en 4:31.')).toBeInTheDocument();
    avanzar(30);
    expect(screen.getByText('El código vence en 4:01.')).toBeInTheDocument();
  });

  it('el anuncio para el lector solo cambia al quedar 1 minuto y al vencer', () => {
    montar(62);

    expect(anuncio()).toHaveAttribute('aria-live', 'polite');
    expect(anuncio()).toHaveTextContent('');
    avanzar(1);
    expect(anuncio()).toHaveTextContent('');
    avanzar(1);
    expect(anuncio()).toHaveTextContent('Queda 1 minuto para que venza el código.');
    avanzar(30);
    expect(anuncio()).toHaveTextContent('Queda 1 minuto para que venza el código.');
    avanzar(30);
    expect(anuncio()).toHaveTextContent('El código venció. Pide otro.');
  });

  it('al llegar a 0 lo dice y avisa una sola vez', () => {
    const alVencer = montar(2);

    avanzar(2);
    expect(screen.getAllByText('El código venció. Pide otro.').length).toBeGreaterThan(0);
    expect(alVencer).toHaveBeenCalledTimes(1);
    avanzar(5);
    expect(alVencer).toHaveBeenCalledTimes(1);
  });

  it('un código ya vencido avisa al montar', () => {
    const alVencer = montar(-10);

    expect(alVencer).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('El código venció. Pide otro.').length).toBeGreaterThan(0);
  });
});
