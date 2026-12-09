import { abrir, accionFila, asegurarTurno, crearCliente, dialogoNombrado, entrarAlPanel, esperarMinutoDesde, expect, omitirFactura, test } from './fixtures';

test('17) pase diario en efectivo para un cliente sin plan y su ingreso', async ({ page }) => {
  test.setTimeout(300_000);
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const c = await crearCliente(page);

  await abrir(page, '/admin/entradas');
  await page.getByRole('button', { name: 'Pase diario (cliente nuevo)' }).click();
  const d = dialogoNombrado(page, 'Cobrar pase diario');
  await expect(d).toBeVisible();
  await d.locator('#fd-clienteId').fill(c.cedula);
  await d.locator('#fd-metodoPago').selectOption('EF');
  await d.getByRole('button', { name: 'Cobrar pase' }).click();
  await omitirFactura(page);
  await expect(page.getByText('Pase diario cobrado y entrada registrada.')).toBeVisible({ timeout: 30_000 });
  const entrada = Date.now();

  const fila = page.getByRole('table', { name: 'Personas adentro' }).getByRole('row').filter({ hasText: c.clave });
  await expect(fila).toBeVisible({ timeout: 30_000 });
  // Se deja el aforo como estaba (la salida se acepta un minuto después de la entrada).
  await esperarMinutoDesde(page, entrada);
  await accionFila(fila, /^Registrar salida/);
  await expect(page.getByText('Salida registrada.')).toBeVisible({ timeout: 30_000 });
});
