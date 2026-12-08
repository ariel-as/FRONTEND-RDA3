import { accionFila, asegurarTurno, crearCliente, entrarAlPanel, esperarMinutoDesde, expect, inscribir, abrir, test } from './fixtures';

test('16) entradas: ingreso con plan vigente, aforo, salida y aviso sin plan', async ({ page }) => {
  test.setTimeout(300_000);
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const conPlan = await crearCliente(page);
  await inscribir(page, conPlan.cedula, 'EF');
  const sinPlan = await crearCliente(page);

  await abrir(page, '/admin/entradas');
  await expect(page.getByRole('progressbar', { name: 'Ocupación del gimnasio' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/\d+ de \d+ personas/)).toBeVisible({ timeout: 30_000 });

  const cedula = page.locator('#cedula-entrada');
  await cedula.fill(conPlan.cedula);
  await page.getByRole('button', { name: 'Consultar' }).click();
  const entrar = page.getByRole('button', { name: 'Registrar entrada al gimnasio' }).first();
  await expect(entrar).toBeVisible({ timeout: 30_000 });
  await entrar.click();
  await expect(page.getByText(/^Entrada registrada:/)).toBeVisible({ timeout: 30_000 });
  const entrada = Date.now();

  const adentro = page.getByRole('table', { name: 'Personas adentro' });
  const fila = adentro.getByRole('row').filter({ hasText: conPlan.clave });
  await expect(fila).toBeVisible({ timeout: 30_000 });
  await esperarMinutoDesde(page, entrada);
  await accionFila(fila, /^Registrar salida/);
  await expect(page.getByText('Salida registrada.')).toBeVisible({ timeout: 30_000 });
  await expect(fila).toHaveCount(0);

  // Sin plan vigente: acceso denegado con las opciones de vender un plan.
  await cedula.fill(sinPlan.cedula);
  await page.getByRole('button', { name: 'Consultar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'no tiene inscripciones activas' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('link', { name: 'Vender un plan' })).toBeVisible();
});
