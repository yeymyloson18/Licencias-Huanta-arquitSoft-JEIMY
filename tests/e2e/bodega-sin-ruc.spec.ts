import { expect, test } from '@playwright/test';
import { celularNuevo, comoPersonal, otraPersona } from './apoyo/recorridos';
import { aislarLimitesDePrueba, ARCHIVOS, leerOtp } from './apoyo/sistema';

// 016 (T050): la bodega de una persona natural sin RUC, de punta a punta en el navegador. Se presenta
// con el DNI, un evaluador la observa, se subsana desde el enlace de la consulta sin RUC y se consulta
// con el DNI. Más el caso de la persona jurídica en el formulario de identidad. Datos FICTICIOS del
// servicio de identificación simulado (specs/016-tipo-persona-ruc-bodega/quickstart.md); requiere la
// API en el modo `tabla` (no en el de demostración).

const BODEGUERA = { documento: '40000003', fechaEmision: '2021-03-20' };

test('bodega sin RUC: se presenta, se observa, se subsana sin RUC y se consulta con el DNI', async ({
  page,
  browser,
}) => {
  aislarLimitesDePrueba();
  // SC-001: las mismas pantallas que la ruta A (identidad, código, solicitud y comprobante).
  const rutas: string[] = [];
  page.on('framenavigated', (marco) => {
    if (marco === page.mainFrame()) {
      const ruta = new URL(marco.url()).pathname;
      if (rutas.at(-1) !== ruta) {
        rutas.push(ruta);
      }
    }
  });
  const pasos: string[] = [];

  await page.goto('/tramite/identidad?licencia=LIC-09');
  await expect(page.getByText('Licencia provisional para bodegas', { exact: true })).toBeVisible();
  pasos.push((await page.locator('.tramite__paso').textContent()) ?? '');
  await page.getByRole('radio', { name: 'Persona natural' }).check();
  await expect(page.getByLabel('RUC (opcional)')).toBeVisible();
  await page.getByLabel('Número de documento').fill(BODEGUERA.documento);
  await page.locator('input[type=date]').fill(BODEGUERA.fechaEmision);
  await page.getByLabel('Celular').fill(celularNuevo());
  const verificacion = page.waitForResponse((r) => r.url().endsWith('/identidad/verificar'));
  await page.getByRole('button', { name: 'Enviar código' }).click();
  const { desafioId } = (await (await verificacion).json()) as { desafioId: string };
  pasos.push((await page.locator('.tramite__paso').textContent()) ?? '');
  await page.getByLabel('Código de verificación').fill(await leerOtp(desafioId));
  await page.getByRole('button', { name: 'Confirmar código' }).click();

  // 018 (R-10): datos y documentos son dos pasos de la misma pantalla (la dirección no cambia).
  await expect(page.getByRole('group', { name: 'Titular' })).toBeVisible();
  pasos.push((await page.getByRole('heading', { level: 1 }).textContent()) ?? '');
  await page.getByLabel('Nombre completo del titular').fill('Bodeguera de Prueba');
  await page.getByLabel('Giro', { exact: true }).fill('Bodega');
  await page.getByLabel('Dirección').fill('Jr. Ficticio 456, Huanta');
  await page.getByLabel('Zona').fill('Centro');
  await page.getByLabel('Área del local en m²').fill('30');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('group', { name: 'Documentos' })).toBeVisible();
  const obligatorios = page.locator('li.documento').filter({ hasText: 'Obligatorio' });
  const cantidad = await obligatorios.count();
  for (let i = 0; i < cantidad; i += 1) {
    await obligatorios.nth(i).locator('input[type=file]').setInputFiles(ARCHIVOS.pdf);
    await expect(page.locator('.documento__estado').filter({ hasText: /^Listo/ })).toHaveCount(
      i + 1,
    );
  }
  await page.getByRole('button', { name: 'Presentar solicitud' }).click();
  await expect(page.getByText('Solicitud presentada')).toBeVisible();
  pasos.push('Solicitud presentada');
  const numero = (await page.locator('.comprobante__numero').textContent())?.trim() ?? '';
  expect(numero).toMatch(/^EXP-\d{4}-\d{6}$/);

  expect(pasos).toEqual([
    // 018: los títulos de los 5 pasos de la maqueta.
    'Paso 1 de 5: Confirma tu identidad',
    'Paso 2 de 5: Escribe tu código',
    'Solicitud de licencia',
    'Solicitud presentada',
  ]);
  expect(rutas).toEqual([
    '/tramite/identidad',
    '/tramite/solicitud',
    `/tramite/comprobante/${numero}`,
  ]);

  // El evaluador la observa.
  const evaluador = await comoPersonal(browser, page, 'EVALUADOR');
  await evaluador.goto(`/personal/expedientes/${numero}`);
  await evaluador.getByRole('button', { name: 'Empezar revisión' }).click();
  await evaluador.getByRole('button', { name: 'Observar', exact: true }).click();
  await evaluador
    .getByLabel('Qué falta')
    .fill('Falta la declaración de condiciones de seguridad firmada');
  await evaluador.getByRole('button', { name: 'Observar expediente' }).click();
  await expect(
    evaluador.getByRole('status').filter({ hasText: 'Decisión guardada' }),
  ).toBeVisible();

  // La bodeguera consulta con su DNI y subsana desde el enlace, sin RUC ni tipo de persona.
  const vecina = await otraPersona(browser, page);
  aislarLimitesDePrueba();
  await vecina.goto('/consulta');
  await vecina.getByLabel('Número de expediente').fill(numero);
  await vecina.getByLabel('DNI, carné de extranjería o RUC del titular').fill(BODEGUERA.documento);
  await vecina.getByRole('button', { name: 'Consultar' }).click();
  await vecina.getByRole('link', { name: 'Subsanar' }).click();
  await expect(vecina.getByRole('heading', { name: 'Subsanar la observación' })).toBeVisible();
  await expect(vecina.getByRole('group', { name: 'Tipo de persona' })).toHaveCount(0);
  await expect(vecina.getByLabel('Licencia que solicitas')).toHaveCount(0);
  await vecina.getByLabel('Número de documento').fill(BODEGUERA.documento);
  await vecina.locator('input[type=date]').fill(BODEGUERA.fechaEmision);
  await vecina.getByLabel('Celular').fill(celularNuevo());
  const paraSubsanar = vecina.waitForResponse((r) => r.url().endsWith('/identidad/verificar'));
  await vecina.getByRole('button', { name: 'Enviar código' }).click();
  const respuesta = await paraSubsanar;
  expect(respuesta.request().postDataJSON()).toMatchObject({
    proposito: 'SUBSANAR',
    numeroExpediente: numero,
  });
  expect(respuesta.request().postDataJSON()).not.toHaveProperty('ruc');
  const { desafioId: desafioSubsanar } = (await respuesta.json()) as { desafioId: string };
  await vecina.getByLabel('Código de verificación').fill(await leerOtp(desafioSubsanar));
  await vecina.getByRole('button', { name: 'Confirmar código' }).click();

  await expect(vecina).toHaveURL(new RegExp(`/tramite/subsanar/${numero}$`));
  await vecina.locator('input[type=file]').first().setInputFiles(ARCHIVOS.pdf);
  await expect(vecina.getByText(/^Adjuntado:/)).toBeVisible();
  await vecina.getByRole('button', { name: 'Enviar subsanación' }).click();
  await expect(vecina.getByText('Listo: tu expediente volvió a evaluación.')).toBeVisible();

  // Se consulta con el DNI: volvió a evaluación.
  await vecina.goto('/consulta');
  await vecina.getByLabel('Número de expediente').fill(numero);
  await vecina.getByLabel('DNI, carné de extranjería o RUC del titular').fill(BODEGUERA.documento);
  await vecina.getByRole('button', { name: 'Consultar' }).click();
  await expect(vecina.getByRole('link', { name: 'Subsanar' })).toHaveCount(0);
  await expect(
    vecina.getByText('Licencia provisional para bodegas', { exact: true }),
  ).toBeVisible();
});

test('persona jurídica: pide el documento del representante legal, y quien no lo es recibe el error genérico', async ({
  page,
}) => {
  aislarLimitesDePrueba();
  await page.goto('/tramite/identidad?licencia=LIC-02');
  await page.getByRole('radio', { name: 'Persona jurídica (empresa)' }).check();

  await expect(
    page.getByRole('group', { name: 'DNI o carné de extranjería del representante legal' }),
  ).toBeVisible();
  // 40000001 existe, pero no es representante legal de la empresa ficticia 20600000001.
  await page.getByLabel('Número de documento').fill('40000001');
  await page.locator('input[type=date]').fill('2020-01-15');
  await page.getByLabel('RUC de la empresa').fill('20600000001');
  await page.getByLabel('Celular').fill(celularNuevo());
  await page.getByRole('button', { name: 'Enviar código' }).click();

  await expect(page.getByRole('alert')).toHaveText(
    'Los datos no coinciden con el servicio de identificación. Revísalos e inténtalo de nuevo.',
  );
  await expect(page.getByLabel('Código de verificación')).toHaveCount(0);
});
