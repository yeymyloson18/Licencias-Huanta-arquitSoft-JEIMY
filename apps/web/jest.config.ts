import type { Config } from 'jest';

// Pruebas del portal con Jest + jsdom + Testing Library (constitución, principio V; research.md §R-11).
const config: Config = {
  testEnvironment: '<rootDir>/jest.entorno.cjs',
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // 018: con esperas de hasta 5 s (jest.setup.ts), cada prueba necesita más que los 5 s por omisión.
  testTimeout: 15_000,
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.jest.json' }],
  },
  // 008: reporte publicado por el job `cobertura` del CI (sin umbral para el portal).
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/main.tsx',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  moduleNameMapper: {
    // 013: también el Sass del tema (tema.scss y sus parciales).
    '\\.(css|scss)$': '<rootDir>/src/__mocks__/estilo.ts',
    // 018: las imágenes importadas (escudo y foto) son una URL de prueba.
    '\\.(webp|png|jpg|svg)$': '<rootDir>/src/__mocks__/imagen.ts',
  },
};

export default config;
