import { semaforoDe } from './semaforo-plazo';

// 018 (T048, FR-020 y data-model "Semaforo"): el semáforo del plazo en la bandeja. "Por vencer" es
// el mismo umbral de las alertas de la 006: 2 días hábiles o menos.

describe('semaforoDe', () => {
  it('sin plazo no hay semáforo', () => {
    expect(semaforoDe(null)).toBeNull();
  });

  it.each([
    [-1, 'rojo', 'Vencido hace 1 día'],
    [-3, 'rojo', 'Vencido hace 3 días'],
    [0, 'ambar', 'Vence hoy'],
    [1, 'ambar', 'Vence mañana'],
    [2, 'ambar', 'Vence en 2 días hábiles'],
    [3, 'verde', '3 días hábiles'],
    [8, 'verde', '8 días hábiles'],
  ] as const)('%i días hábiles: %s, "%s"', (dias, color, texto) => {
    expect(semaforoDe(dias)).toMatchObject({ color, texto });
  });

  it('cada color lleva su ícono', () => {
    expect(semaforoDe(-1)?.icono).toBe('alerta');
    expect(semaforoDe(1)?.icono).toBe('reloj');
    expect(semaforoDe(5)?.icono).toBe('marca');
  });
});
