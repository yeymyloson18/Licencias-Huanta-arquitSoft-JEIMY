import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { celularNuevo, presentarSolicitud, TITULAR } from './apoyo/recorridos';
import { aislarLimitesDePrueba, ingresar, type Rol } from './apoyo/sistema';

// Capturas de antes y después del diseño con CoreUI (013, SC-008; tasks T001). Solo corre con
// CAPTURAS=antes o CAPTURAS=despues y nunca en CI. Las capturas "antes" son solo en modo claro
// (antes de la 013 no existe modo oscuro); las "después", en claro y oscuro. Datos FICTICIOS del
// sistema de demostración, en el compose aislado de medición.

const etapa = process.env.CAPTURAS;
const RAIZ = join(__dirname, '..', '..');
// 018 (T001): CAPTURAS_CARPETA elige la carpeta de evidencias (por omisión, la de la 013). La 018
// guarda en rediseno-018 y toma el "antes" en claro y oscuro, porque el modo oscuro ya existe.
const carpetaEvidencia = process.env.CAPTURAS_CARPETA ?? 'diseno-013';

// 015 (T005, research R-08): CAPTURAS=comparar no escribe capturas; compara cada pantalla con la
// "después" de la 013 (snapshotPathTemplate de playwright.config.ts) y pasa con menos del 1 % de
// píxeles distintos. Las que lo superan se revisan a ojo (aclaración de la 015, 2026-11-30).
test.skip(
  etapa !== 'antes' && etapa !== 'despues' && etapa !== 'comparar',
  'Solo con CAPTURAS=antes|despues|comparar',
);
test.skip(process.env.CI === 'true', 'Las capturas no corren en CI');
// Sin video ni traza: no hacen falta para las capturas (y el video necesita ffmpeg).
test.use({ video: 'off', trace: 'off' });

const modos =
  etapa === 'antes' && carpetaEvidencia === 'diseno-013'
    ? (['claro'] as const)
    : (['claro', 'oscuro'] as const);

interface Pantalla {
  readonly nombre: string;
  readonly rol?: Rol;
  readonly abrir: (pagina: Page) => Promise<void>;
}

const PANTALLAS: readonly Pantalla[] = [
  {
    nombre: 'portada',
    abrir: async (pagina) => {
      await pagina.goto('/');
      await pagina.getByRole('heading', { level: 1 }).waitFor();
    },
  },
  {
    nombre: 'chat',
    abrir: async (pagina) => {
      await pagina.goto('/');
      await pagina.getByRole('button', { name: 'Pregúntanos' }).click();
      await pagina.getByRole('dialog', { name: 'Pregúntanos sobre licencias' }).waitFor();
    },
  },
  {
    nombre: 'ingresar',
    abrir: async (pagina) => {
      await pagina.goto('/ingresar');
      await pagina.getByLabel('Correo').waitFor();
    },
  },
  // 018 (T001): detalle de la licencia, identidad, paso del código y resultado de la consulta.
  {
    nombre: 'licencia',
    abrir: async (pagina) => {
      await pagina.goto('/licencias/LIC-09');
      await pagina.getByRole('heading', { level: 1 }).waitFor();
      await pagina.waitForLoadState('networkidle');
    },
  },
  {
    nombre: 'identidad',
    abrir: async (pagina) => {
      await pagina.goto('/tramite/identidad?licencia=LIC-09');
      await pagina.getByRole('radio', { name: 'Persona natural' }).waitFor();
      await pagina.waitForLoadState('networkidle');
    },
  },
  {
    nombre: 'codigo',
    abrir: async (pagina) => {
      aislarLimitesDePrueba();
      await pagina.goto('/tramite/identidad?licencia=LIC-09');
      await pagina.getByRole('radio', { name: 'Persona natural' }).check();
      await pagina.getByLabel('Número de documento').fill('40000003');
      await pagina.locator('input[type=date]').fill('2021-03-20');
      await pagina.getByLabel('Celular').fill(celularNuevo());
      await pagina.getByRole('button', { name: 'Enviar código' }).click();
      await pagina.getByLabel(/^Código/).waitFor();
    },
  },
  {
    nombre: 'consulta-resultado',
    abrir: async (pagina) => {
      const numero = await presentarSolicitud(pagina, 'Medio', 'LIC-02');
      await pagina.goto('/consulta');
      await pagina.getByLabel('Número de expediente').fill(numero);
      await pagina
        .getByLabel('DNI, carné de extranjería o RUC del titular')
        .fill(TITULAR.documento);
      await pagina.getByRole('button', { name: 'Consultar' }).click();
      await pagina.getByText(numero).first().waitFor();
    },
  },
  {
    nombre: 'bandeja',
    rol: 'EVALUADOR',
    abrir: async (pagina) => {
      await pagina.goto('/personal/expedientes');
      await pagina.getByRole('heading', { level: 1 }).waitFor();
      await pagina.waitForLoadState('networkidle');
    },
  },
  {
    nombre: 'tablero',
    rol: 'JEFATURA',
    abrir: async (pagina) => {
      await pagina.goto('/personal/tablero');
      await pagina.getByRole('heading', { level: 1 }).waitFor();
      await pagina.waitForLoadState('networkidle');
    },
  },
  {
    nombre: 'panel',
    rol: 'ADMINISTRADOR',
    abrir: async (pagina) => {
      await pagina.goto('/admin');
      await pagina.getByRole('heading', { level: 1 }).waitFor();
      await pagina.waitForLoadState('networkidle');
    },
  },
];

for (const modo of modos) {
  for (const pantalla of PANTALLAS) {
    test(`captura ${String(etapa)} ${modo}: ${pantalla.nombre}`, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: modo === 'oscuro' ? 'dark' : 'light' });
      if (pantalla.rol !== undefined) {
        await ingresar(page, pantalla.rol);
      }
      await pantalla.abrir(page);
      if (etapa === 'comparar') {
        await expect(page).toHaveScreenshot([modo, `${info.project.name}-${pantalla.nombre}.png`], {
          fullPage: true,
          // Como las de referencia: a la escala del dispositivo (720 px de ancho en el celular).
          scale: 'device',
          maxDiffPixelRatio: 0.01,
        });
        return;
      }
      const carpeta = join(
        RAIZ,
        'docs',
        '08-sprint-2',
        'evidencias',
        carpetaEvidencia,
        String(etapa),
        modo,
      );
      mkdirSync(carpeta, { recursive: true });
      await page.screenshot({
        path: join(carpeta, `${info.project.name}-${pantalla.nombre}.png`),
        fullPage: true,
      });
    });
  }
}
