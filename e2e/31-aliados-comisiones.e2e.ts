import { abrir, asegurarTurno, dialogoNombrado, entrarAlPanel, expect, test } from './fixtures';

test('31) aliados: cobrar una comisión de $0.01 en efectivo y verla filtrada por cédula', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  await abrir(page, '/admin/aliados');
  await expect(page.getByRole('heading', { name: 'Profesionales aliados' })).toBeVisible({ timeout: 60_000 });

  await page.getByRole('button', { name: 'Cobrar comisión' }).click();
  const d = dialogoNombrado(page, 'Cobrar comisión de un periodo');
  await expect(d).toBeVisible({ timeout: 30_000 });
  const lista = d.locator('select#fd-cedula');
  const combo = d.getByRole('combobox', { name: /^Profesional aliado/ });
  const escrita = d.locator('input#fd-cedula');
  await expect(lista.or(combo).or(escrita).first()).toBeVisible();
  if (await escrita.isVisible()) {
    await d.getByRole('button', { name: 'Cancelar' }).click();
    test.skip(true, 'No hay profesionales aliados registrados');
  }
  if (await lista.isVisible()) await lista.selectOption({ index: 1 });
  else {
    await combo.click();
    await page.getByRole('listbox').getByRole('option').first().click();
  }

  // El servidor no acepta periodos que se crucen con uno ya cobrado: se prueba con días pasados al azar.
  await d.locator('#fd-monto').fill('0.01');
  await d.locator('#fd-metodoPago').selectOption('EF');
  const exito = page.getByText('Comisión cobrada.');
  const cruce = d.getByRole('alert').filter({ hasText: 'se cruza con uno ya cobrado' });
  let cedula = '';
  for (let intento = 0; intento < 5 && !(await exito.isVisible()); intento++) {
    const dia = new Date(Date.now() - (20 + Math.floor(Math.random() * 300)) * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
    await d.locator('#fd-fechaDesde').fill(dia);
    await d.locator('#fd-fechaHasta').fill(dia);
    const peticion = page.waitForRequest((r) => r.method() === 'POST' && /aliad/i.test(r.url()));
    await d.getByRole('button', { name: 'Registrar cobro' }).click();
    const req = await peticion;
    cedula = /\/(\d{10})(\/|\?|$)/.exec(req.url())?.[1] ?? String((req.postDataJSON() as Record<string, unknown> | null)?.['cedula'] ?? '');
    await expect(exito.or(cruce).first()).toBeVisible({ timeout: 30_000 });
  }
  await expect(exito).toBeVisible();
  expect(cedula).toMatch(/^\d{10}$/);

  const filtrado = page.waitForResponse((r) => new URL(r.url()).searchParams.toString().includes(cedula));
  await page.locator('#comisiones-cedula').fill(cedula);
  await filtrado;
  await expect(page.getByRole('table', { name: 'Comisiones de aliados' }).getByRole('row').filter({ hasText: '0.01' }).first()).toBeVisible({ timeout: 30_000 });
});
